import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Transcripting Test (SNUTS.js / TestSmellDetectorJs): no-console-in-test.grit.
const rulesDir = resolve(import.meta.dirname, "../rules");
const biomePath = createRequire(import.meta.url).resolve("@biomejs/biome/bin/biome");
let tempDir: string;

beforeAll(() => {
  tempDir = mkdtempSync(join(tmpdir(), "biome-plugin-no-console-in-test-"));

  cpSync(rulesDir, join(tempDir, "rules"), { recursive: true });

  writeFileSync(
    join(tempDir, "biome.json"),
    JSON.stringify({
      $schema: "https://biomejs.dev/schemas/2.5.15/schema.json",
      plugins: ["./rules/no-console-in-test.grit"],
      linter: {
        rules: {
          recommended: false,
        },
      },
    }),
  );

  writeFileSync(
    join(tempDir, "console.test.ts"),
    `import { describe, expect, it } from "vitest";

describe("checkout", () => {
  it("prints", () => {
    console.log("debug", value);
    console.info("info");
    console.debug("debug");
    console.warn("warn");
    console.error("boom");
    console.trace();
    console.table(rows);
    console.dir(obj, { depth: null });
    console.dirxml(node);
    console.group("group");
    console.groupCollapsed("collapsed");
    console.count("calls");
    console.timeLog("t");
    console.timeEnd("t");
    console.assert(total > 0, "total");
    globalThis.console.log("global");
    window.console.warn("window");
    console["log"]("computed");
    console?.log("optional");
    expect(calc()).toBe(4);
  });
});
`,
  );

  writeFileSync(
    join(tempDir, "console-ok.test.ts"),
    `import { afterEach, beforeEach, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.spyOn(console, "error");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  console.error = vi.fn();
  globalThis.console.info = vi.fn();
  console.time("t");
  console.groupEnd();
  console.countReset("calls");
});
afterEach(() => {
  vi.restoreAllMocks();
});
it("asserts on console spies", () => {
  run();
  expect(console.error).toHaveBeenCalled();
  expect(console.warn).not.toHaveBeenCalledWith("x");
  expect(vi.mocked(console.info)).toHaveBeenCalledTimes(1);
  const spy = vi.mocked(console.log);
  [1, 2].forEach(console.log);
  emitter.on("data", console.log);
  const log = console.log.bind(console);
  const { error } = console;
  expect(spy).not.toHaveBeenCalled();
  logger.log("not console");
  myConsole.log("other object");
  page.on("console", (msg) => messages.push(msg.text()));
  expect(log).toBeDefined();
  expect(error).toBeDefined();
});
`,
  );

  writeFileSync(
    join(tempDir, "logger.test.ts"),
    `// biome-ignore-all lint/plugin/no-console-in-test: this file tests the logger
import { expect, it } from "vitest";
it("logger prints", () => {
  console.log("x");
  expect(1 + calc()).toBe(2);
});
`,
  );
});

afterAll(() => {
  if (tempDir) {
    rmSync(tempDir, { recursive: true, force: true });
  }
});

function runBiomeLint(file: string): string {
  const result = spawnSync(process.execPath, [biomePath, "lint", "--max-diagnostics=200", file], {
    cwd: tempDir,
    encoding: "utf-8",
  });
  return `${result.stdout || ""}${result.stderr || ""}`;
}

const MESSAGE = /Test smell: console output left in a test asserts nothing/g;

describe("no-console-in-test", () => {
  it("reports every printing console call, including globalThis, computed and optional forms (19 diagnostics)", () => {
    const output = runBiomeLint("console.test.ts");
    expect(output.match(MESSAGE)).toHaveLength(19);
  });

  it("allows console spies, mocks, assignments, references, callbacks and other loggers", () => {
    const output = runBiomeLint("console-ok.test.ts");
    expect(output).not.toContain("console output left in a test");
  });

  it("is turned off for a whole file by a biome-ignore-all comment", () => {
    const output = runBiomeLint("logger.test.ts");
    expect(output).not.toContain("console output left in a test");
  });
});
