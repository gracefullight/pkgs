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
  "no-test-retries",
  "vitest-mock-at-module-scope",
  "sensitive-equality",
  "no-console-in-test",
  "synchronous-exception-assertions",
  "test-check-exception",
  "exception-handling",
  "inverted-assertion-arguments",
  "composite-assertions",
  "prefer-specific-assertions",
  "no-empty-parameterized-test-dataset",
  "no-duplicate-parameterized-test-case",
  "explicit-test-skip",
  "no-empty-test-file",
];

// no-empty-test-file runs only on *.test.* / *.spec.* files: setup files, fixtures and
// helpers under tests/, e2e/ or __tests__/ declare no test case on purpose.
const TEST_FILE_INCLUDES = ["**/*.test.*", "**/*.spec.*"];
const TEST_FILE_ONLY_RULES = ["no-empty-test-file"];

// Playwright built-ins turned on for SonarJS S8959 (page.pause), S8783 (force: true),
// S2925 (waitForTimeout) and as plain bug-catchers.
const PLAYWRIGHT_BUILTINS: Record<string, string[]> = {
  suspicious: [
    "noPlaywrightPagePause",
    "noPlaywrightForceOption",
    "noPlaywrightWaitForTimeout",
    "noPlaywrightNetworkidle",
    "noPlaywrightWaitForNavigation",
  ],
  nursery: ["noPlaywrightUnsafeReferences"],
  correctness: ["noPlaywrightMissingAwait"],
};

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

const PLAYWRIGHT_SPEC = `import { expect, test } from "@playwright/test";

test.describe.configure({ retries: 2 });
test("pays", async ({ page }) => {
  await page.pause();
  await page.getByRole("button", { name: "Pay" }).click({ force: true });
  await page.waitForTimeout(500);
  await expect(page.getByText("Paid")).toBeVisible();
});
`;

const VITEST_STABILITY_TEST = `import { describe, expect, it, vi } from "vitest";

describe("api", () => {
  it("mocks inside a test", { retry: 3 }, () => {
    vi.mock("./api");
    expect(load()).toBe(4);
  });
});
`;

const ASSERTION_RULES_TEST = `import { expect, it } from "vitest";

it("checks the result", async () => {
  expect(async () => load()).toThrow("boom");
  expect(4).toBe(calc());
  expect(a > 0 && b > 0).toBe(true);
  expect(value).toBe(null);
  expect(a === b).toBe(true);
  it.each([])("never runs %s", () => {});
});
`;

const SENSITIVE_EQUALITY_TEST = `import { expect, it } from "vitest";

it("formats the order", () => {
  expect(order.toString()).toBe("Order(1)");
});
`;

const CONSOLE_TEST = `import { expect, it, vi } from "vitest";

it("prints instead of asserting", () => {
  vi.spyOn(console, "error");
  console.log(calc());
  expect(console.error).not.toHaveBeenCalled();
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
  mkdirSync(join(tempDir, "e2e"), { recursive: true });
  writeFileSync(join(tempDir, "src/math.test.ts"), SMELLY_TEST);
  writeFileSync(join(tempDir, "src/not-a-test.ts"), 'it("empty", () => {});\n');
  writeFileSync(join(tempDir, "e2e/checkout.spec.ts"), PLAYWRIGHT_SPEC);
  writeFileSync(join(tempDir, "src/mocks.test.ts"), VITEST_STABILITY_TEST);
  writeFileSync(join(tempDir, "src/format.test.ts"), SENSITIVE_EQUALITY_TEST);
  writeFileSync(join(tempDir, "src/console.test.ts"), CONSOLE_TEST);
  writeFileSync(join(tempDir, "src/assertions.test.ts"), ASSERTION_RULES_TEST);
  writeFileSync(join(tempDir, "src/no-cases.test.ts"), 'describe("todo", () => {});\n');
  mkdirSync(join(tempDir, "tests"), { recursive: true });
  writeFileSync(join(tempDir, "tests/setup.ts"), "export const ready = true;\n");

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
      const name = plugin.path.replace(/^\.\.\/rules\/(.+)\.grit$/, "$1");
      expect(plugin.includes).toEqual(
        TEST_FILE_ONLY_RULES.includes(name) ? TEST_FILE_INCLUDES : TEST_INCLUDES,
      );
    }
    expect(preset.overrides).toHaveLength(1);
    expect(preset.overrides[0]?.includes).toEqual(TEST_INCLUDES);
  });

  it("turns on the Playwright built-ins as errors", () => {
    const rules = preset.overrides[0]?.linter.rules ?? {};
    for (const [group, names] of Object.entries(PLAYWRIGHT_BUILTINS)) {
      for (const name of names) {
        expect(rules[group]?.[name]).toBe("error");
      }
    }
  });

  it("leaves out usePlaywrightValidDescribeCallback, which flags Vitest async describe", () => {
    const rules = preset.overrides[0]?.linter.rules ?? {};
    expect(rules.correctness?.usePlaywrightValidDescribeCallback).toBeUndefined();
  });

  it("leaves out noConsole, which also reports console spies such as expect(console.error)", () => {
    const rules = preset.overrides[0]?.linter.rules ?? {};
    expect(rules.suspicious?.noConsole).toBeUndefined();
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

  it("reports Playwright debug, forced and fixed-wait calls, and Playwright retries", () => {
    const output = runBiomeLint(tempDir, "e2e/checkout.spec.ts");
    expect(output).toContain("lint/suspicious/noPlaywrightPagePause");
    expect(output).toContain("lint/suspicious/noPlaywrightForceOption");
    expect(output).toContain("lint/suspicious/noPlaywrightWaitForTimeout");
    expect(output).toContain("Flaky-test crutch: retrying a test");
  });

  it("reports Vitest retries and vi.mock() outside module scope", () => {
    const output = runBiomeLint(tempDir, "src/mocks.test.ts");
    expect(output).toContain("Flaky-test crutch: retrying a test");
    expect(output).toContain("vi.mock() is hoisted to the top of the file");
  });

  it("warns on assertions that compare a toString() result", () => {
    const output = runBiomeLint(tempDir, "src/format.test.ts");
    expect(output).toContain("Test smell (sensitive equality)");
  });

  it("reports console calls but not console spies", () => {
    const output = runBiomeLint(tempDir, "src/console.test.ts");
    expect(output.match(/Test smell: console output left in a test/g)).toHaveLength(1);
  });

  it("reports the assertion, structure and parameterized-test rules", () => {
    const output = runBiomeLint(tempDir, "src/assertions.test.ts");
    expect(output).toContain("toThrow() only sees synchronous throws");
    expect(output).toContain("the literal is in the actual position");
    expect(output).toContain("this assertion checks several conditions at once");
    expect(output).toContain("use toBeNull() instead of comparing with null");
    expect(output).toContain("lint/nursery/useExpectEqualityMatcher");
    expect(output).toContain("this parameterized test has an empty dataset");
  });

  it("reports test files without a test case, but not setup files under tests/", () => {
    expect(runBiomeLint(tempDir, "src/no-cases.test.ts")).toContain(
      "this test file declares no test case",
    );
    expect(runBiomeLint(tempDir, "tests/setup.ts")).not.toContain("Test smell");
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
