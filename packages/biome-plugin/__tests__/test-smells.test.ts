import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const rulesDir = resolve(import.meta.dirname, "../rules");
const biomePath = createRequire(import.meta.url).resolve("@biomejs/biome/bin/biome");
let tempDir: string;

beforeAll(() => {
  tempDir = mkdtempSync(join(tmpdir(), "biome-plugin-test-smells-"));

  cpSync(rulesDir, join(tempDir, "rules"), { recursive: true });

  writeFileSync(
    join(tempDir, "biome.json"),
    JSON.stringify({
      $schema: "https://biomejs.dev/schemas/2.5.15/schema.json",
      plugins: [
        "./rules/no-focused-tests.grit",
        "./rules/no-empty-test.grit",
        "./rules/no-assertion.grit",
        "./rules/tautological-expect.grit",
        "./rules/self-compare-expect.grit",
      ],
      linter: {
        rules: {
          correctness: {
            noUnusedImports: "off",
            noUnusedVariables: "off",
          },
        },
      },
    }),
  );

  writeFileSync(
    join(tempDir, "focused.ts"),
    `it.only("focused it", () => { expect(calc()).toBe(4); });
test.only("focused test", () => { expect(calc()).toBe(4); });
describe.only("focused describe", () => { it("inner", () => { expect(calc()).toBe(4); }); });
fit("focused fit", () => { expect(calc()).toBe(4); });
fdescribe("focused fdescribe", () => { it("inner", () => { expect(calc()).toBe(4); }); });
`,
  );

  writeFileSync(
    join(tempDir, "not-focused.ts"),
    `it("plain it", () => { expect(calc()).toBe(4); });
test("plain test", () => { expect(calc()).toBe(4); });
describe("plain describe", () => { it("inner", () => { expect(calc()).toBe(4); }); });
test.skip("skipped is not focused", () => { expect(calc()).toBe(4); });
const obj = { only: () => 1 };
it("member only is not a focused test", () => { expect(obj.only()).toBe(1); });
`,
  );

  writeFileSync(
    join(tempDir, "empty-tests.ts"),
    `it("empty body", () => {});
test("empty body 2", () => {});
it.concurrent("empty concurrent", async () => {});
it.each([[1], [2]])("each empty %d", (_n) => {});
it("comment-only body", () => {
  // TODO: write this test
});
it.todo("unimplemented");
`,
  );

  writeFileSync(
    join(tempDir, "non-empty-tests.ts"),
    `it("has statements", () => { const value = calc(); expect(value).toBe(4); });
test("async has statements", async () => { const value = await load(); expect(value).toBeTruthy(); });
it.each([[1], [2]])("each with assertion %d", (n) => { expect(double(n)).toBe(n * 2); });
`,
  );

  writeFileSync(
    join(tempDir, "no-assertion-tests.ts"),
    `it("asserts nothing", () => { doSomething(); });
test("asserts nothing 2", async () => { await run(); });
it.each([[1]])("each asserts nothing %d", (n) => { visit(n); });
describe("group", () => { test("nested asserts nothing", () => { noop(); }); });
it("smoke check", () => { boot(); });
it("does not throw", () => { risky(); });
it("never throws on bad input", () => { parseBad(); });
it("has expect", () => { expect(calc()).toBe(4); });
it("has expect helper", () => { expectField(result, "a"); });
it("has assert helper", () => { assertEqual(calc(), 4); });
it("has assert.hasAssertions", () => { expect.hasAssertions(); fire(); });
it("has expectTypeOf", () => { expectTypeOf(result).toMatchTypeOf<Shape>(); });
`,
  );

  writeFileSync(
    join(tempDir, "tautology-tests.ts"),
    `it("tautology", () => { expect(true).toBe(true); });
it("literal truthy", () => { expect(1).toBeTruthy(); });
it("string tautology", () => { expect("a").toBe("a"); });
it("null tautology", () => { expect(null).toBeNull(); });
it("negated tautology", () => { expect(false).not.toBe(true); });
it("same variable", () => { const x = calc(); expect(x).toBe(x); });
`,
  );

  writeFileSync(
    join(tempDir, "valid-assertions.ts"),
    `it("real assertion", () => { expect(calc()).toBe(4); });
it("determinism check is allowed", () => { expect(f(1)).toEqual(f(1)); });
it("literal actual vs computed expected", () => { expect(4).toBe(calc()); });
it("computed actual vs literal expected", () => { expect(calc()).toBe(4); });
`,
  );
});

afterAll(() => {
  if (tempDir) {
    rmSync(tempDir, { recursive: true, force: true });
  }
});

function runBiomeLint(file: string): string {
  try {
    const result = execFileSync(process.execPath, [biomePath, "lint", file], {
      cwd: tempDir,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    return result;
  } catch (error) {
    const err = error as { stdout: string; stderr: string };
    return `${err.stdout || ""}${err.stderr || ""}`;
  }
}

describe("test-smells", () => {
  describe("no-focused-tests", () => {
    it("detects it.only", () => {
      const output = runBiomeLint("focused.ts");
      expect(output).toContain("Test smell: focused test");
    });

    it("detects test.only", () => {
      const output = runBiomeLint("focused.ts");
      expect(output).toContain("Test smell: focused test");
    });

    it("detects describe.only", () => {
      const output = runBiomeLint("focused.ts");
      expect(output).toContain("Test smell: focused test");
    });

    it("detects fit", () => {
      const output = runBiomeLint("focused.ts");
      expect(output).toContain("Test smell: focused test");
    });

    it("detects fdescribe", () => {
      const output = runBiomeLint("focused.ts");
      expect(output).toContain("Test smell: focused test");
    });

    it("reports every focused form (5 diagnostics)", () => {
      const output = runBiomeLint("focused.ts");
      expect(output.match(/Test smell: focused test/g)).toHaveLength(5);
    });

    it("does not report plain tests, skipped tests, or member .only calls", () => {
      const output = runBiomeLint("not-focused.ts");
      expect(output).not.toContain("Test smell");
    });
  });

  describe("no-empty-test", () => {
    it("detects empty test bodies", () => {
      const output = runBiomeLint("empty-tests.ts");
      expect(output).toContain("Test smell: this test body is empty");
    });

    it("detects comment-only test bodies", () => {
      const output = runBiomeLint("empty-tests.ts");
      expect(output.match(/Test smell: this test body is empty/g)).toHaveLength(5);
    });

    it("does not report it.todo placeholders", () => {
      const output = runBiomeLint("empty-tests.ts");
      expect(output).not.toContain("unimplemented");
    });

    it("does not report tests with statements", () => {
      const output = runBiomeLint("non-empty-tests.ts");
      expect(output).not.toContain("Test smell: this test body is empty");
    });
  });

  describe("no-assertion", () => {
    it("detects tests without assertions", () => {
      const output = runBiomeLint("no-assertion-tests.ts");
      expect(output).toContain("Test smell: this test asserts nothing");
    });

    it("reports every assertion-free form (4 diagnostics)", () => {
      const output = runBiomeLint("no-assertion-tests.ts");
      expect(output.match(/Test smell: this test asserts nothing/g)).toHaveLength(4);
    });

    it("allows smoke / does-not-throw titles and assertion helpers", () => {
      const output = runBiomeLint("no-assertion-tests.ts");
      expect(output).not.toContain("smoke check");
      expect(output).not.toContain("does not throw");
      expect(output).not.toContain("never throws");
      expect(output).not.toContain("has expect");
      expect(output).not.toContain("has assert");
    });
  });

  describe("tautological-expect", () => {
    it("detects expect(true).toBe(true)", () => {
      const output = runBiomeLint("tautology-tests.ts");
      expect(output).toContain("checks a literal, not a value the code under test produced");
    });

    it("detects expect(1).toBeTruthy()", () => {
      const output = runBiomeLint("tautology-tests.ts");
      expect(output).toContain("checks a literal, not a value the code under test produced");
    });

    it("detects negated literal tautologies", () => {
      const output = runBiomeLint("tautology-tests.ts");
      expect(output).toContain("checks a literal, not a value the code under test produced");
    });

    it("reports literal tautologies (5 diagnostics)", () => {
      const output = runBiomeLint("tautology-tests.ts");
      expect(
        output.match(/checks a literal, not a value the code under test produced/g),
      ).toHaveLength(5);
    });
  });

  describe("self-compare-expect", () => {
    it("detects expect(x).toBe(x)", () => {
      const output = runBiomeLint("tautology-tests.ts");
      expect(output).toContain("compares a value with itself");
    });

    it("allows determinism checks and real assertions", () => {
      const output = runBiomeLint("valid-assertions.ts");
      expect(output).not.toContain("Test smell");
    });
  });
});
