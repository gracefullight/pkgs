import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const packageDir = resolve(import.meta.dirname, "..");
const presetPath = join(packageDir, "presets/test-rules.json");
const require = createRequire(import.meta.url);
const biomePath = require.resolve("@biomejs/biome/bin/biome");
const biomeVersion = (require("@biomejs/biome/package.json") as { version: string }).version;

// The preset needs `resolutionKind` and the nursery test rules, first available together in 2.6.9.
const MIN_BIOME = [2, 6, 9];
const presetSupported = (() => {
  const parts = biomeVersion.split(".").map((n) => Number.parseInt(n, 10));
  for (let i = 0; i < MIN_BIOME.length; i++) {
    const a = parts[i] ?? 0;
    const b = MIN_BIOME[i] ?? 0;
    if (a !== b) return a > b;
  }
  return true;
})();

const TEST_INCLUDES = ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"];
const PRESET_RULES = [
  "no-empty-test",
  "no-assertion",
  "tautological-expect",
  "self-compare-expect",
  "conditional-only-expect",
  "empty-catch",
  "expect-without-matcher",
  "sleepy-test",
  "standalone-expect",
  "unawaited-async-expect",
];

interface PluginEntry {
  path: string;
  resolutionKind?: string;
  includes?: string[];
}

interface Preset {
  plugins: PluginEntry[];
  overrides: { includes: string[]; linter: { rules: Record<string, Record<string, string>> } }[];
}

const preset = JSON.parse(readFileSync(presetPath, "utf-8")) as Preset;
let tempDir: string;

const SMELLY_TEST = `import { describe, expect, it } from "vitest";

describe("math", () => {
  it("is empty", () => {});
  it("tautology", () => {
    expect(true).toBe(true);
  });
  it.only("focused", () => {
    expect(1 + 1).toBe(2);
  });
});
`;

beforeAll(() => {
  tempDir = mkdtempSync(join(tmpdir(), "biome-plugin-preset-"));

  // Simulate an installed copy of the package (only the published `files`).
  const installed = join(tempDir, "node_modules/@gracefullight/biome-plugin");
  mkdirSync(installed, { recursive: true });
  cpSync(join(packageDir, "package.json"), join(installed, "package.json"));
  cpSync(join(packageDir, "presets"), join(installed, "presets"), { recursive: true });
  cpSync(join(packageDir, "rules"), join(installed, "rules"), { recursive: true });

  writeFileSync(
    join(tempDir, "biome.json"),
    JSON.stringify({ extends: ["@gracefullight/biome-plugin/test-rules"] }),
  );

  mkdirSync(join(tempDir, "src"), { recursive: true });
  writeFileSync(join(tempDir, "src/math.test.ts"), SMELLY_TEST);
  writeFileSync(join(tempDir, "src/not-a-test.ts"), 'it("empty", () => {});\n');

  // Nested workspace package with its own config and no node_modules of its own.
  mkdirSync(join(tempDir, "packages/web/tests"), { recursive: true });
  writeFileSync(
    join(tempDir, "packages/web/biome.json"),
    JSON.stringify({ root: false, extends: ["@gracefullight/biome-plugin/test-rules"] }),
  );
  writeFileSync(join(tempDir, "packages/web/tests/unit.ts"), 'it("empty", () => {});\n');
});

afterAll(() => {
  if (tempDir) {
    rmSync(tempDir, { recursive: true, force: true });
  }
});

function runBiomeLint(cwd: string, file: string): string {
  const result = spawnSync(process.execPath, [biomePath, "lint", file], {
    cwd,
    encoding: "utf-8",
  });
  return `${result.stdout || ""}${result.stderr || ""}`;
}

describe("presets/test-rules.json", () => {
  it("registers exactly the test-smell rules, without no-focused-tests or no-relative-imports", () => {
    const names = preset.plugins.map((p) => p.path.replace(/^\.\.\/rules\/(.+)\.grit$/, "$1"));
    expect(names).toEqual(PRESET_RULES);
  });

  it("points every plugin at an existing rule file, resolved from the preset", () => {
    for (const plugin of preset.plugins) {
      expect(plugin.resolutionKind).toBe("config");
      expect(existsSync(resolve(packageDir, "presets", plugin.path))).toBe(true);
    }
  });

  it("scopes every plugin and the built-in override to test files", () => {
    for (const plugin of preset.plugins) {
      expect(plugin.includes).toEqual(TEST_INCLUDES);
    }
    expect(preset.overrides).toHaveLength(1);
    expect(preset.overrides[0]?.includes).toEqual(TEST_INCLUDES);
  });

  it("is published and exported from package.json", () => {
    const pkg = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf-8")) as {
      files: string[];
      exports: Record<string, string>;
    };
    expect(pkg.files).toEqual(expect.arrayContaining(["presets", "rules"]));
    expect(pkg.exports["./test-rules"]).toBe("./presets/test-rules.json");
    expect(pkg.exports["./rules/*"]).toBe("./rules/*");
  });
});

describe.skipIf(!presetSupported)(`presets/test-rules.json with Biome ${biomeVersion}`, () => {
  it("reports plugin and built-in test rules when extended by package name", () => {
    const output = runBiomeLint(tempDir, "src/math.test.ts");
    expect(output).not.toContain("deserialize");
    expect(output).toContain("Test smell: this test body is empty");
    expect(output).toContain("Test smell: this test asserts nothing");
    expect(output).toContain("Test smell: this expect() checks a literal");
    expect(output).toContain("lint/suspicious/noFocusedTests");
    expect(output).toContain("lint/suspicious/useExpect");
  });

  it("leaves files outside the test globs alone", () => {
    const output = runBiomeLint(tempDir, "src/not-a-test.ts");
    expect(output).not.toContain("Test smell");
    expect(output).not.toContain("lint/suspicious/useExpect");
  });

  it("works from a nested package config that has no node_modules of its own", () => {
    const output = runBiomeLint(join(tempDir, "packages/web"), "tests/unit.ts");
    expect(output).toContain("Test smell: this test body is empty");
    expect(output).toContain("lint/suspicious/useExpect");
  });
});
