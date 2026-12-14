import { spawnSync } from "node:child_process";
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
        "./rules/conditional-only-expect.grit",
        "./rules/empty-catch.grit",
        "./rules/expect-without-matcher.grit",
        "./rules/sleepy-test.grit",
        "./rules/standalone-expect.grit",
        "./rules/unawaited-async-expect.grit",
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
`,
  );

  writeFileSync(
    join(tempDir, "todo-and-statements.ts"),
    `it.todo("unimplemented");
it("has statements", () => { const value = calc(); expect(value).toBe(4); });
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
`,
  );

  writeFileSync(
    join(tempDir, "no-assertion-allowed.ts"),
    `it("smoke check", () => { boot(); });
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

  writeFileSync(
    join(tempDir, "conditional-expect-tests.ts"),
    `it("if without else", () => { const x = calc(); if (x > 0) { expect(x).toBe(1); } });
it("if with non-asserting else", () => { const x = calc(); if (x > 0) { expect(x).toBe(1); } else { log(x); } });
it("for-of over dynamic array", () => { const items = getItems(); for (const item of items) { expect(item).toBeDefined(); } });
it("try without assert in try body", () => { try { risky(); } catch (err) { expect(err).toBeDefined(); } });
it("while loop", () => { let i = next(); while (i) { expect(i).toBeGreaterThan(0); i = next(); } });
`,
  );

  writeFileSync(
    join(tempDir, "unconditional-expect-tests.ts"),
    `it("unconditional plus loop", () => { const items = getItems(); expect(items.length).toBeGreaterThan(0); for (const item of items) { expect(item).toBeDefined(); } });
it("expect.hasAssertions guard", () => { expect.hasAssertions(); if (cond()) { expect(calc()).toBe(1); } });
it("expect.assertions guard", () => { expect.assertions(1); if (cond()) { expect(calc()).toBe(1); } });
it("both if and else assert", () => { if (cond()) { expect(calc()).toBe(1); } else { expect(calc()).toBe(2); } });
it("for-of over array literal", () => { for (const n of [1, 2]) { expect(double(n)).toBe(n * 2); } });
it("expect inside try body", () => { try { expect(calc()).toBe(4); } catch (err) { fail(err); } });
`,
  );

  writeFileSync(
    join(tempDir, "empty-catch-tests.ts"),
    `it("empty catch with binding", () => { expect(calc()).toBe(4); try { risky(); } catch (_err) {} });
it("empty catch without binding", () => { expect(calc()).toBe(4); try { risky(); } catch {} });
it("comment-only catch", () => { expect(calc()).toBe(4); try { risky(); } catch (_err) { /* ignored */ } });
`,
  );

  writeFileSync(
    join(tempDir, "handled-catch-tests.ts"),
    `it("catch asserts on error", () => { expect.hasAssertions(); try { risky(); } catch (err) { expect(err).toBeInstanceOf(Error); } });
it("catch logs and rethrows", () => { expect(() => { try { risky(); } catch (err) { report(err); throw err; } }).toThrow(); });
`,
  );

  writeFileSync(
    join(tempDir, "expect-without-matcher-tests.ts"),
    `it("bare expect", () => { expect(calc()); });
it("uncalled matcher property", () => { expect(calc()).toBeTruthy; });
it("uncalled toBeDefined", () => { expect(calc()).toBeDefined; });
`,
  );

  writeFileSync(
    join(tempDir, "expect-with-matcher-tests.ts"),
    `it("called matcher", () => { expect(calc()).toBe(4); });
it("negated matcher", () => { expect(calc()).not.toBe(0); });
it("awaited resolves matcher", async () => { await expect(load()).resolves.toBe(4); });
`,
  );

  writeFileSync(
    join(tempDir, "sleepy-tests.ts"),
    `it("setTimeout wait", () => { expect(calc()).toBe(4); setTimeout(done, 100); });
it("promise setTimeout wait", async () => { await new Promise((resolve) => { setTimeout(resolve, 50); }); expect(calc()).toBe(4); });
`,
  );

  writeFileSync(
    join(tempDir, "non-sleepy-tests.ts"),
    `it("zero delay microtask yield", async () => { await new Promise((resolve) => { setTimeout(resolve, 0); }); expect(calc()).toBe(4); });
it("variable delay", () => { const ms = getDelay(); setTimeout(cb, ms); expect(calc()).toBe(4); });
it("fake timers", () => { vi.useFakeTimers(); vi.advanceTimersByTime(100); expect(calc()).toBe(4); });
`,
  );

  writeFileSync(
    join(tempDir, "standalone-expect-tests.ts"),
    `expect(calc()).toBe(4);
expect(calc());
describe("suite", () => {
  expect(calc()).toBe(4);
  it("inner", () => { expect(calc()).toBe(4); });
});
describe("fn suite", function () {
  expect(calc()).not.toBe(0);
  it("inner", () => { expect(calc()).toBe(4); });
});
`,
  );

  writeFileSync(
    join(tempDir, "scoped-expect-tests.ts"),
    `const assertHelper = (v: number) => { expect(v).toBe(4); };
describe("suite", () => {
  beforeEach(() => { expect(ready()).toBe(true); });
  it("runs inside it", () => { assertHelper(calc()); });
});
`,
  );

  writeFileSync(
    join(tempDir, "unawaited-async-expect-tests.ts"),
    `it("unawaited resolves", async () => { expect(load()).resolves.toBe(4); });
it("unawaited rejects", async () => { expect(failAsync()).rejects.toThrow("boom"); });
it("unawaited zero-arg resolves", async () => { expect(load()).resolves.toBeDefined(); });
it("unawaited negated resolves", async () => { expect(load()).resolves.not.toBe(0); });
`,
  );

  writeFileSync(
    join(tempDir, "awaited-async-expect-tests.ts"),
    `it("awaited resolves", async () => { await expect(load()).resolves.toBe(4); });
it("returned rejects", () => { return expect(failAsync()).rejects.toThrow("boom"); });
it("concise arrow return", () => expect(load()).resolves.toBe(4));
it("saved in variable for fake timers", async () => {
  const pending = expect(load()).resolves.toBe(4);
  await runTimers();
  await pending;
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
  const result = spawnSync(process.execPath, [biomePath, "lint", file], {
    cwd: tempDir,
    encoding: "utf-8",
  });
  return `${result.stdout || ""}${result.stderr || ""}`;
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

    it("does not report tests with statements or it.todo placeholders", () => {
      const output = runBiomeLint("todo-and-statements.ts");
      expect(output).not.toContain("Test smell");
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
      const output = runBiomeLint("no-assertion-allowed.ts");
      expect(output).not.toContain("Test smell");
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

  describe("conditional-only-expect", () => {
    it("detects tests where every expect() is inside a branch or loop", () => {
      const output = runBiomeLint("conditional-expect-tests.ts");
      expect(output).toContain("every expect() in this test is conditional");
    });

    it("reports all conditional-only expect forms (5 diagnostics)", () => {
      const output = runBiomeLint("conditional-expect-tests.ts");
      expect(output.match(/every expect\(\) in this test is conditional/g)).toHaveLength(5);
    });

    it("allows unconditional assertions, count guards, both branches, and array literals", () => {
      const output = runBiomeLint("unconditional-expect-tests.ts");
      expect(output).not.toContain("Test smell");
    });
  });

  describe("empty-catch", () => {
    it("detects empty and comment-only catch blocks", () => {
      const output = runBiomeLint("empty-catch-tests.ts");
      expect(output).toContain("an empty catch block lets the test pass");
      expect(output.match(/an empty catch block lets the test pass/g)).toHaveLength(3);
    });

    it("allows catch blocks that assert or rethrow", () => {
      const output = runBiomeLint("handled-catch-tests.ts");
      expect(output).not.toContain("Test smell");
    });
  });

  describe("expect-without-matcher", () => {
    it("detects bare expect() and uncalled matcher properties", () => {
      const output = runBiomeLint("expect-without-matcher-tests.ts");
      expect(output).toContain("expect() without a called matcher asserts nothing");
      expect(output.match(/expect\(\) without a called matcher asserts nothing/g)).toHaveLength(3);
    });

    it("allows called matchers including .not and .resolves", () => {
      const output = runBiomeLint("expect-with-matcher-tests.ts");
      expect(output).not.toContain("Test smell");
    });
  });

  describe("sleepy-test", () => {
    it("warns on non-zero literal setTimeout delays", () => {
      const output = runBiomeLint("sleepy-tests.ts");
      expect(output).toContain("Sleepy test: waiting on a real timer");
      expect(output.match(/Sleepy test: waiting on a real timer/g)).toHaveLength(2);
    });

    it("allows zero-delay yields, dynamic delays, and fake timers", () => {
      const output = runBiomeLint("non-sleepy-tests.ts");
      expect(output).not.toContain("Sleepy test");
      expect(output).not.toContain("Test smell");
    });
  });

  describe("standalone-expect", () => {
    it("detects expect() at module top level and directly in describe()", () => {
      const output = runBiomeLint("standalone-expect-tests.ts");
      expect(output).toContain("expect() outside a test body runs at collection time");
      expect(output.match(/expect\(\) outside a test body runs at collection time/g)).toHaveLength(
        4,
      );
    });

    it("allows expect() inside tests, hooks, and helper functions", () => {
      const output = runBiomeLint("scoped-expect-tests.ts");
      expect(output).not.toContain("Test smell");
    });
  });

  describe("unawaited-async-expect", () => {
    it("detects unawaited and unreturned .resolves / .rejects assertions", () => {
      const output = runBiomeLint("unawaited-async-expect-tests.ts");
      expect(output).toContain("an async expect() that is not awaited or returned");
      expect(output.match(/an async expect\(\) that is not awaited or returned/g)).toHaveLength(4);
    });

    it("allows awaited, returned, concise-arrow, and variable-bound async expects", () => {
      const output = runBiomeLint("awaited-async-expect-tests.ts");
      expect(output).not.toContain("Test smell");
    });
  });
});
