import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Rules that map SonarQube (SonarJS) test rules on assertions, test structure and
// parameterized tests, the SNUTS.js SubOptimalAssert / ExceptionHandling smells,
// plus the S2970 / S5863 extensions of expect-without-matcher and self-compare-expect.
// empty-catch and conditional-only-expect are loaded to check that exception-handling
// does not report what they already report.
const rulesDir = resolve(import.meta.dirname, "../rules");
const biomePath = createRequire(import.meta.url).resolve("@biomejs/biome/bin/biome");
let tempDir: string;

const RULES = [
  "synchronous-exception-assertions",
  "test-check-exception",
  "inverted-assertion-arguments",
  "composite-assertions",
  "prefer-specific-assertions",
  "no-empty-parameterized-test-dataset",
  "no-duplicate-parameterized-test-case",
  "explicit-test-skip",
  "exception-handling",
  "empty-catch",
  "conditional-only-expect",
  "expect-without-matcher",
  "self-compare-expect",
];

const MESSAGES = {
  asyncThrow: "toThrow() only sees synchronous throws",
  anyError: "this exception assertion passes for any error",
  inverted: "the literal is in the actual position",
  composite: "this assertion checks several conditions at once",
  toBeNull: "use toBeNull() instead of comparing with null",
  toBeUndefined: "use toBeUndefined() or toBeDefined() instead of comparing with undefined",
  toBeNaN: "use toBeNaN() instead of comparing with NaN",
  toBeInstanceOf: "use toBeInstanceOf() instead of asserting on an instanceof expression",
  webFirst: "use a web-first assertion",
  negation: "assert on the value itself",
  truthyComparison: "use toBe() / not.toBe() (or toEqual()) on the two values",
  truthyIncludes:
    "use toContain() / not.toContain() instead of asserting that includes() is truthy",
  swallowedError: "this catch handles the error without asserting on it",
  silentTry: "if this try block does not throw, the test passes without checking the error",
  emptyCatch: "an empty catch block lets the test pass",
  conditionalOnly: "every expect() in this test is conditional",
  emptyDataset: "this parameterized test has an empty dataset",
  duplicateRow: "this dataset lists the same row more than once",
  earlyReturn: "this early return skips the test but reports it as passed",
  emptyFile: "this test file declares no test case",
  noMatcher: "expect() without a called matcher asserts nothing",
  selfCompare: "compares a value with itself",
};

beforeAll(() => {
  tempDir = mkdtempSync(join(tmpdir(), "biome-plugin-sonar-assertions-"));

  cpSync(rulesDir, join(tempDir, "rules"), { recursive: true });

  writeFileSync(
    join(tempDir, "biome.json"),
    JSON.stringify({
      $schema: "https://biomejs.dev/schemas/2.5.15/schema.json",
      plugins: [
        ...RULES.map((rule) => `./rules/${rule}.grit`),
        {
          path: "./rules/no-empty-test-file.grit",
          includes: ["**/*.test.*", "**/*.spec.*"],
        },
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
    join(tempDir, "async-throw.ts"),
    `it("async arrow", async () => { expect(async () => { await load(); }).toThrow("boom"); });
it("async concise arrow", async () => { expect(async () => load()).toThrow(/boom/); });
it("async function", async () => { expect(async function () { await load(); }).toThrowError(TypeError); });
it("negated async", async () => { expect(async () => load()).not.toThrow(); });
`,
  );

  writeFileSync(
    join(tempDir, "sync-throw.ts"),
    `it("sync arrow", () => { expect(() => parse("x")).toThrow("bad"); });
it("sync function", () => { expect(function () { parse("x"); }).not.toThrow(); });
it("rejects with async callback", async () => { await expect(async () => load()).rejects.toThrow("boom"); });
it("rejects with promise", async () => { await expect(load()).rejects.toThrow("boom"); });
it("async callback, other matcher", () => { expect(async () => load()).toBeTypeOf("function"); });
`,
  );

  writeFileSync(
    join(tempDir, "any-error.ts"),
    `it("bare toThrow", () => { expect(() => parse("x")).toThrow(); });
it("bare toThrowError", () => { expect(() => parse("x")).toThrowError(); });
it("base Error", () => { expect(() => parse("x")).toThrow(Error); });
it("bare rejects", async () => { await expect(load()).rejects.toThrow(); });
it("rejects base Error", async () => { await expect(load()).rejects.toThrowError(Error); });
`,
  );

  writeFileSync(
    join(tempDir, "specific-error.ts"),
    `it("message", () => { expect(() => parse("x")).toThrow("bad input"); });
it("regexp", () => { expect(() => parse("x")).toThrow(/bad/); });
it("subclass", () => { expect(() => parse("x")).toThrow(ParseError); });
it("matcher", () => { expect(() => parse("x")).toThrowError(expect.objectContaining({ code: "E1" })); });
it("does not throw", () => { expect(() => parse("ok")).not.toThrow(); });
it("rejects message", async () => { await expect(load()).rejects.toThrow("boom"); });
it("snapshot", () => { expect(() => parse("x")).toThrowErrorMatchingInlineSnapshot(); });
`,
  );

  writeFileSync(
    join(tempDir, "inverted.ts"),
    `it("number", () => { expect(4).toBe(calc()); });
it("string", () => { expect("ready").toEqual(state.status); });
it("boolean", () => { expect(true).toBe(isValid(input)); });
it("null", () => { expect(null).toBe(result); });
it("negative number", () => { expect(-1).toBe(indexOf(list, 9)); });
it("negated", () => { expect(0).not.toBe(count); });
it("plain template", () => { expect(\`plain\`).toBe(render()); });
it("assert.equal", () => { assert.equal(3, sum(1, 2)); });
it("assert.strictEqual with message", () => { assert.strictEqual("a", value, "should be a"); });
`,
  );

  writeFileSync(
    join(tempDir, "ordered.ts"),
    `it("actual first", () => { expect(calc()).toBe(4); });
it("member actual", () => { expect(state.status).toEqual("ready"); });
it("asymmetric matcher", () => { expect("x").toEqual(expect.any(String)); });
it("template with substitution", () => { expect(\`id-\${n}\`).toBe(makeId(n)); });
it("ordering matcher", () => { expect(4).toBeLessThan(calc()); });
it("assert actual first", () => { assert.equal(sum(1, 2), 3); });
`,
  );

  writeFileSync(
    join(tempDir, "composite.ts"),
    `it("and toBe(true)", () => { expect(a > 0 && b > 0).toBe(true); });
it("and toBeTruthy", () => { expect(user.active && user.admin).toBeTruthy(); });
it("negated or", () => { expect(!(a || b)).toBe(true); });
it("or toBe(false)", () => { expect(a || b).toBe(false); });
it("or toBeFalsy", () => { expect(a.includes("x") || b.includes("y")).toBeFalsy(); });
it("three operands", () => { expect(a === 1 && b === 2 && c === 3).not.toBeFalsy(); });
it("assert", () => { assert(x > 1 && y > 1); });
it("assert.ok", () => { assert.ok(list.length === 2 && list[0] === "a"); });
it("member then unrelated member", () => { expect(result.ok && result.value === 3).toBe(true); });
`,
  );

  writeFileSync(
    join(tempDir, "guarded.ts"),
    `it("null guard", () => { expect(x != null && x.id === 1).toBe(true); });
it("Array.isArray guard", () => { expect(Array.isArray(v) && v.length > 0).toBe(true); });
it("predicate guard", () => { expect(isUser(v) && v.active).toBeTruthy(); });
it("typeof guard", () => { expect(typeof v === "string" && v.length > 2).toBe(true); });
it("truthiness guard", () => { expect(user && user.active).toBe(true); });
it("negated guard", () => { expect(!(x != null && x.ok)).toBe(false); });
it("or toBe(true) is one condition passing", () => { expect(a || b).toBe(true); });
it("and toBe(false) is one condition failing", () => { expect(a && b).toBe(false); });
it("plain boolean", () => { expect(value).toBe(true); });
`,
  );

  writeFileSync(
    join(tempDir, "generic-matchers.ts"),
    `it("toBe(null)", () => { expect(value).toBe(null); });
it("toEqual(null)", () => { expect(value).toEqual(null); });
it("not.toBe(null)", () => { expect(value).not.toBe(null); });
it("toBe(undefined)", () => { expect(value).toBe(undefined); });
it("not.toStrictEqual(undefined)", () => { expect(value).not.toStrictEqual(undefined); });
it("toBe(NaN)", () => { expect(ratio).toBe(NaN); });
it("toEqual(Number.NaN)", () => { expect(ratio).toEqual(Number.NaN); });
it("instanceof toBe(true)", () => { expect(err instanceof TypeError).toBe(true); });
it("instanceof toBeFalsy", () => { expect(err instanceof TypeError).toBeFalsy(); });
it("instanceof not.toBe(false)", () => { expect(err instanceof TypeError).not.toBe(false); });
`,
  );

  writeFileSync(
    join(tempDir, "specific-matchers.ts"),
    `it("toBeNull", () => { expect(value).toBeNull(); });
it("toBeUndefined", () => { expect(value).toBeUndefined(); });
it("toBeDefined", () => { expect(value).toBeDefined(); });
it("toBeNaN", () => { expect(ratio).toBeNaN(); });
it("toBeInstanceOf", () => { expect(err).toBeInstanceOf(TypeError); });
it("null inside an object", () => { expect(value).toEqual({ a: null }); });
it("null argument", () => { expect(fn).toHaveBeenCalledWith(null); });
it("feature flag read", async () => { expect(await flags.isEnabled("beta")).toBe(true); });
it("Testing Library", () => { expect(screen.queryByRole("dialog")).not.toBeInTheDocument(); });
`,
  );

  writeFileSync(
    join(tempDir, "playwright-state.ts"),
    `import { expect, test } from "@playwright/test";
test("isVisible", async ({ page }) => { expect(await page.getByRole("button").isVisible()).toBe(true); });
test("isChecked", async ({ page }) => { expect(await page.getByRole("checkbox").isChecked()).toBeFalsy(); });
test("isEditable", async ({ page }) => { const input = page.getByLabel("Name"); expect(await input.isEditable()).not.toBe(true); });
test("web-first", async ({ page }) => { await expect(page.getByRole("button")).toBeVisible(); });
test("waitFor", async ({ page }) => { await page.getByRole("button").waitFor(); expect(await page.title()).toBe("Home"); });
`,
  );

  writeFileSync(
    join(tempDir, "playwright-fixture-import.ts"),
    `import { expect, test } from "./fixtures";
test("not detected without a @playwright/test import", async ({ page }) => { expect(await page.getByRole("button").isVisible()).toBe(true); });
`,
  );

  writeFileSync(
    join(tempDir, "sub-optimal.ts"),
    `it("negation toBe(true)", () => { expect(!x).toBe(true); });
it("negation toEqual(false)", () => { expect(!isValid(x)).toEqual(false); });
it("negated includes toBeTruthy", () => { expect(!arr.includes(x)).toBeTruthy(); });
it("negation not.toBeFalsy", () => { expect(!x).not.toBeFalsy(); });
it("strict equality toBeTruthy", () => { expect(a === b).toBeTruthy(); });
it("strict inequality toBeFalsy", () => { expect(a !== b).toBeFalsy(); });
it("length equality not.toBeTruthy", () => { expect(arr.length === 3).not.toBeTruthy(); });
it("includes toBeTruthy", () => { expect(arr.includes(x)).toBeTruthy(); });
it("includes toBeFalsy", () => { expect(arr.includes(x)).toBeFalsy(); });
`,
  );

  writeFileSync(
    join(tempDir, "left-to-built-ins.ts"),
    `it("equality toBe(true) is useExpectEqualityMatcher", () => { expect(a === b).toBe(true); });
it("inequality toEqual(false) is useExpectEqualityMatcher", () => { expect(a !== b).toEqual(false); });
it("includes toBe(true) is useExpectToContain", () => { expect(arr.includes(x)).toBe(true); });
it("negated disjunction is composite-assertions", () => { expect(!(a || b)).toBe(true); });
it("negated conjunction", () => { expect(!(a && b)).toBe(true); });
it("loose equality", () => { expect(a == null).toBeTruthy(); });
it("Set.has", () => { expect(set.has(x)).toBeTruthy(); });
it("plain truthiness", () => { expect(value).toBeTruthy(); });
`,
  );

  writeFileSync(
    join(tempDir, "exception-handling.ts"),
    `it("catch logs only", () => { try { parse("x"); } catch (err) { console.error(err); } expect(calc()).toBe(1); });
it("catch cleans up", async () => { try { await save(); } catch { await cleanup(); } expect(spy).toHaveBeenCalled(); });
it("catch ignores the error", () => { try { parse("x"); } catch (e) { other = 1; } expect(calc()).toBe(1); });
it("try can pass silently", () => { try { parse("x"); } catch (err) { expect(err).toBeInstanceOf(ParseError); } expect(log).toHaveLength(1); });
it("try/finally can pass silently", () => { try { parse("x"); } catch (err) { expect(err.message).toBe("bad"); } finally { reset(); } expect(log).toHaveLength(1); });
`,
  );

  writeFileSync(
    join(tempDir, "exception-handled.ts"),
    `it("rethrows", () => { try { run(); } catch (err) { report(err); throw err; } expect(calc()).toBe(1); });
it("collects errors", async () => { const errors = []; await Promise.all(items.map(async (i) => { try { await f(i); } catch (e) { errors.push(e); } })); expect(errors).toHaveLength(0); });
it("stores the error", () => { let caught; try { parse("x"); } catch (e) { caught = e; } expect(caught).toBeInstanceOf(ParseError); });
it("expect.unreachable", () => { try { parse("x"); expect.unreachable(); } catch (err) { expect(err).toBeInstanceOf(ParseError); } expect(log).toHaveLength(1); });
it("assert.fail", () => { try { parse("x"); assert.fail("should throw"); } catch (err) { expect(err).toBeInstanceOf(ParseError); } expect(log).toHaveLength(1); });
it("throw after the call", () => { try { parse("x"); throw new Error("no throw"); } catch (err) { expect(err.message).toBe("bad"); } expect(log).toHaveLength(1); });
it("expect.assertions", () => { expect.assertions(2); try { parse("x"); } catch (err) { expect(err).toBeInstanceOf(ParseError); } expect(log).toHaveLength(1); });
it("expect.hasAssertions", () => { expect.hasAssertions(); try { parse("x"); } catch (err) { expect(err).toBeDefined(); } });
it("asserts in both blocks", () => { try { expect(parse("1")).toBe(1); } catch (err) { expect(err).toBeUndefined(); } });
it("toThrow", () => { expect(() => parse("x")).toThrow(ParseError); });
beforeEach(() => { try { setup(); } catch (e) { console.log(e); } });
function helper() { try { a(); } catch { b(); } }
`,
  );

  writeFileSync(
    join(tempDir, "exception-other-rules.ts"),
    `it("only the catch asserts", () => { try { parse("x"); } catch (err) { expect(err).toBeDefined(); } });
it("empty catch", () => { try { parse("x"); } catch {} expect(calc()).toBe(1); });
`,
  );

  writeFileSync(
    join(tempDir, "empty-datasets.ts"),
    `it.each([])("case %s", (n) => { expect(n).toBe(1); });
test.each([] as const)("case %s", (n) => { expect(n).toBe(1); });
describe.each([])("suite %s", (n) => { it("x", () => { expect(n).toBe(1); }); });
test.for([])("for %s", (n) => { expect(n).toBe(1); });
it.concurrent.each([])("concurrent %s", (n) => { expect(n).toBe(1); });
describe.skip.each([])("skipped %s", () => { it("x", () => { expect(1).toBe(1); }); });
`,
  );

  writeFileSync(
    join(tempDir, "filled-datasets.ts"),
    `test.each([1, 2])("ok %s", (n) => { expect(double(n)).toBe(n * 2); });
it.each(cases)("variable %s", (n) => { expect(n).toBeDefined(); });
test.for([[1, 2]])("for %s", ([a, b]) => { expect(a + b).toBe(3); });
const values = [].concat(other);
foo.each([])("not a test API", () => { expect(1).toBe(1); });
`,
  );

  writeFileSync(
    join(tempDir, "duplicate-rows.ts"),
    `it.each([1, 2, 1])("num %s", (n) => { expect(n).toBeGreaterThan(0); });
test.each([[1, 2, 3], [2, 2, 4], [1, 2, 3]])("add %i + %i", (a, b, sum) => { expect(a + b).toBe(sum); });
test.each([{ a: 1, b: "x" }, { a: 2, b: "y" }, { a: 1, b: "x" }])("obj %o", ({ a }) => { expect(a).toBeDefined(); });
describe.each(["a", "b", "a", "a"])("suite %s", (s) => { it("x", () => { expect(s).toBeTruthy(); }); });
test.for([["x", 1], ["x", 1]])("for %s", ([s, n]) => { expect(s.length).toBe(n); });
`,
  );

  writeFileSync(
    join(tempDir, "unique-rows.ts"),
    `it.each([1, 2, 3])("unique %s", (n) => { expect(n).toBeGreaterThan(0); });
it.each([[1, 2], [2, 1]])("order matters %s", (a, b) => { expect(a + b).toBe(3); });
it.each([makeUser(), makeUser()])("fresh %o", (u) => { expect(u.id).toBeDefined(); });
it.each([{ id: uid() }, { id: uid() }])("fresh object %o", (u) => { expect(u.id).toBeDefined(); });
const rows = [1, 1];
`,
  );

  writeFileSync(
    join(tempDir, "early-return.ts"),
    `it("early return", () => { if (!process.env.CI) return; expect(calc()).toBe(1); });
it("early return block", async () => { if (!hasDb()) { return; } expect(await query()).toBe(1); });
test.each([1, 2])("each %s", (n) => { if (n > 1) return; expect(n).toBe(1); });
test("function form", function () { if (skip) return; expect(calc()).toBe(1); });
test("Playwright", async ({ page, browserName }) => { if (browserName === "webkit") return; await expect(page).toHaveTitle("x"); });
`,
  );

  writeFileSync(
    join(tempDir, "explicit-skip.ts"),
    `it("ctx.skip", (ctx) => { if (!process.env.CI) ctx.skip(); expect(calc()).toBe(1); });
it.skipIf(!process.env.CI)("skipIf", () => { expect(calc()).toBe(1); });
it("returns a value", () => { if (cached) return expect(cached).toBe(1); expect(calc()).toBe(1); });
it("if with else", () => { if (a) return; else run(); expect(calc()).toBe(1); });
it("return after setup", () => { setup(); if (done) return; expect(calc()).toBe(1); });
it("guard throws", () => { if (!ok) throw new Error("x"); expect(calc()).toBe(1); });
test("Playwright test.skip", async ({ page, browserName }) => { test.skip(browserName === "webkit", "no webkit"); await expect(page).toHaveTitle("x"); });
test.beforeEach(async ({ page }) => { if (!page) return; await page.goto("/"); });
`,
  );

  mkdirSync(join(tempDir, "files"), { recursive: true });
  writeFileSync(
    join(tempDir, "files/empty-describe.test.ts"),
    `import { describe } from "vitest";
describe("nothing yet", () => {
  // it("works", () => { expect(1).toBe(1); });
});
`,
  );
  writeFileSync(
    join(tempDir, "files/helpers-only.spec.ts"),
    `export const value = helper();
`,
  );
  writeFileSync(join(tempDir, "files/blank.test.ts"), "");
  writeFileSync(
    join(tempDir, "files/has-test.test.ts"),
    `it("works", () => { expect(calc()).toBe(1); });
`,
  );
  writeFileSync(
    join(tempDir, "files/tagged-each.test.ts"),
    `test.each\`
  a    | b
  \${1} | \${2}
\`("tagged $a", ({ a, b }) => { expect(a + 1).toBe(b); });
`,
  );
  writeFileSync(join(tempDir, "files/todo.test.ts"), 'it.todo("later");\n');
  writeFileSync(
    join(tempDir, "files/custom-fixture.spec.ts"),
    `authedTest("dashboard", async ({ page }) => { await expect(page).toHaveTitle("x"); });
`,
  );
  writeFileSync(
    join(tempDir, "files/aliased-it.test.ts"),
    `import { it as myIt } from "./setup";
myIt("custom it", () => { expect(calc()).toBe(1); });
`,
  );
  writeFileSync(
    join(tempDir, "files/playwright-describe.spec.ts"),
    `test.describe("group", () => { test("a", async ({ page }) => { await expect(page.getByRole("button")).toBeVisible(); }); });
`,
  );
  writeFileSync(
    join(tempDir, "files/bench.test.ts"),
    `bench("sort", () => { [3, 1].sort(); });
`,
  );
  writeFileSync(
    join(tempDir, "files/shared-suite.test.ts"),
    `// biome-ignore-all lint/plugin/no-empty-test-file: the tests come from runAdapterSuite
runAdapterSuite(new MemoryAdapter());
`,
  );
  writeFileSync(join(tempDir, "files/not-a-test-file.ts"), "export const value = 1;\n");

  writeFileSync(
    join(tempDir, "incomplete-assertions.ts"),
    `it("incomplete", async () => {
  expect(value).not;
  expect(load()).resolves;
  await expect(load()).rejects;
  expect(value).not.toBe;
  await expect(load()).resolves.toBe;
  expect.soft(value);
  expect.poll(() => value);
});
`,
  );

  writeFileSync(
    join(tempDir, "complete-assertions.ts"),
    `it("complete", async () => {
  expect(value).not.toBe(1);
  await expect(load()).resolves.toBe(1);
  await expect(load()).rejects.toThrow("x");
  expect.soft(value).toBe(1);
  await expect.poll(() => value).toBe(1);
  expect.extend({ toBeFoo });
  expect.hasAssertions();
  expect.assertions(2);
  expect.addSnapshotSerializer(serializer);
  const pending = expect(load()).resolves;
  await pending.toBe(1);
});
`,
  );

  writeFileSync(
    join(tempDir, "assert-self-compare.ts"),
    `it("same", () => {
  const x = calc();
  assert.equal(x, x);
  assert.strictEqual(x, x);
  assert.deepEqual(obj.a, obj.a);
  assert.deepStrictEqual(x, x, "msg");
});
`,
  );

  writeFileSync(
    join(tempDir, "assert-distinct.ts"),
    `it("distinct", () => {
  assert.equal(calc(), 4);
  assert.deepEqual(f(1), f(1));
  assert.equal(x, y);
  assert.notEqual(x, x);
});
`,
  );

  writeFileSync(
    join(tempDir, "playwright-lookalike.ts"),
    `import { expect, test } from "@playwright/test";
test.describe("checkout", () => {
  test.beforeEach(async ({ page }) => { await page.goto("/checkout"); });
  test("pays", async ({ page }) => {
    await page.getByRole("button", { name: "Pay" }).click();
    await page.getByRole("alert").waitFor();
    const locator = page.locator(".total");
    await locator.waitFor({ state: "visible" });
    await expect(locator).toHaveText("$10");
    await expect(page.getByRole("heading")).toBeVisible();
    await expect.soft(page.getByText("Thanks")).toBeVisible();
    await expect.poll(async () => (await page.request.get("/api")).status()).toBe(200);
    expect(await page.title()).toBe("Checkout");
    expect(await locator.count()).toBe(1);
    await expect(async () => { expect(await getState()).toBe("paid"); }).toPass();
  });
  test("skips on webkit", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "flaky on webkit");
    await expect(page).toHaveURL(/checkout/);
  });
});
`,
  );

  writeFileSync(
    join(tempDir, "vitest-lookalike.tsx"),
    `import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, test, vi } from "vitest";
describe("Form", () => {
  it("submits", async () => {
    const onSubmit = vi.fn();
    render(<Form onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole("button", { name: /submit/i }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await screen.findByText("Done")).toBeVisible();
  });
  it("throws on bad input", () => {
    expect(() => parse("")).toThrow(/empty/);
    expect(() => parse("x")).toThrowError(ParseError);
  });
  it("rejects", async () => {
    await expect(load("bad")).rejects.toThrow("not found");
    await expect(async () => load("bad")).rejects.toThrow("not found");
  });
  test.each([
    { input: "a", output: "A" },
    { input: "b", output: "B" },
  ])("upper $input", ({ input, output }) => {
    expect(upper(input)).toBe(output);
  });
  it.for([[1, 1], [2, 4]])("square %i", ([n, sq]) => { expect(n * n).toBe(sq); });
  test("context skip", (ctx) => { if (!process.env.DB) ctx.skip(); expect(query()).toBeDefined(); });
  it("guards and objects", () => {
    const user = getUser();
    expect(user != null && user.name === "a").toBe(true);
    expect(result).toEqual({ value: null, error: undefined });
    expect(fn).toHaveBeenCalledWith(null, undefined);
  });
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

function count(output: string, message: string): number {
  return output.split(message).length - 1;
}

describe("sonar assertion and structure rules", () => {
  it("loads every rule without plugin errors", () => {
    const output = runBiomeLint("ordered.ts");
    expect(output).not.toContain("Error(s) during loading of plugins");
  });

  describe("synchronous-exception-assertions (S9072)", () => {
    it("reports async callbacks passed to toThrow / toThrowError / not.toThrow", () => {
      const output = runBiomeLint("async-throw.ts");
      expect(count(output, MESSAGES.asyncThrow)).toBe(4);
    });

    it("allows sync callbacks, rejects.toThrow and other matchers", () => {
      const output = runBiomeLint("sync-throw.ts");
      expect(count(output, MESSAGES.asyncThrow)).toBe(0);
    });
  });

  describe("test-check-exception (S5958)", () => {
    it("warns on toThrow() without an argument or with the base Error class", () => {
      const output = runBiomeLint("any-error.ts");
      expect(count(output, MESSAGES.anyError)).toBe(5);
    });

    it("allows messages, RegExps, subclasses, matchers, not.toThrow and snapshots", () => {
      const output = runBiomeLint("specific-error.ts");
      expect(count(output, MESSAGES.anyError)).toBe(0);
    });
  });

  describe("inverted-assertion-arguments (S3415)", () => {
    it("reports a literal actual with a computed expected", () => {
      const output = runBiomeLint("inverted.ts");
      expect(count(output, MESSAGES.inverted)).toBe(9);
    });

    it("allows the right order, asymmetric matchers, substituted templates and ordering matchers", () => {
      const output = runBiomeLint("ordered.ts");
      expect(count(output, MESSAGES.inverted)).toBe(0);
    });
  });

  describe("composite-assertions (S9073)", () => {
    it("reports conjunctions asserted true and disjunctions asserted false", () => {
      const output = runBiomeLint("composite.ts");
      expect(count(output, MESSAGES.composite)).toBe(9);
    });

    it("allows guard chains and single conditions", () => {
      const output = runBiomeLint("guarded.ts");
      expect(count(output, MESSAGES.composite)).toBe(0);
    });
  });

  describe("prefer-specific-assertions (S5906)", () => {
    it("reports null, undefined, NaN and instanceof compared through generic matchers", () => {
      const output = runBiomeLint("generic-matchers.ts");
      expect(count(output, MESSAGES.toBeNull)).toBe(3);
      expect(count(output, MESSAGES.toBeUndefined)).toBe(2);
      expect(count(output, MESSAGES.toBeNaN)).toBe(2);
      expect(count(output, MESSAGES.toBeInstanceOf)).toBe(3);
    });

    it("allows dedicated matchers, nested null values and non-Playwright state reads", () => {
      const output = runBiomeLint("specific-matchers.ts");
      expect(output).not.toContain("Test smell");
    });

    it("reports negations, truthy comparisons and truthy includes() the built-ins miss", () => {
      const output = runBiomeLint("sub-optimal.ts");
      expect(count(output, MESSAGES.negation)).toBe(4);
      expect(count(output, MESSAGES.truthyComparison)).toBe(3);
      expect(count(output, MESSAGES.truthyIncludes)).toBe(2);
    });

    it("leaves built-in, composite, loose and plain forms alone", () => {
      const output = runBiomeLint("left-to-built-ins.ts");
      expect(count(output, MESSAGES.negation)).toBe(0);
      expect(count(output, MESSAGES.truthyComparison)).toBe(0);
      expect(count(output, MESSAGES.truthyIncludes)).toBe(0);
      expect(count(output, MESSAGES.composite)).toBe(1);
      expect(count(output, "Test smell")).toBe(1);
    });

    it("reports Playwright locator state reads in files that import @playwright/test", () => {
      expect(count(runBiomeLint("playwright-state.ts"), MESSAGES.webFirst)).toBe(3);
      expect(count(runBiomeLint("playwright-fixture-import.ts"), MESSAGES.webFirst)).toBe(0);
    });
  });

  describe("exception-handling (SNUTS.js ExceptionHandling)", () => {
    it("reports catches that swallow the error and try blocks that can pass silently", () => {
      const output = runBiomeLint("exception-handling.ts");
      expect(count(output, MESSAGES.swallowedError)).toBe(3);
      expect(count(output, MESSAGES.silentTry)).toBe(2);
    });

    it("allows rethrows, stored errors, fail guards and assertion counts", () => {
      const output = runBiomeLint("exception-handled.ts");
      expect(output).not.toContain("Test smell");
    });

    it("leaves catch-only assertions and empty catches to the existing rules", () => {
      const output = runBiomeLint("exception-other-rules.ts");
      expect(count(output, MESSAGES.conditionalOnly)).toBe(1);
      expect(count(output, MESSAGES.emptyCatch)).toBe(1);
      expect(count(output, MESSAGES.swallowedError)).toBe(0);
      expect(count(output, MESSAGES.silentTry)).toBe(0);
    });
  });

  describe("no-empty-parameterized-test-dataset (S8998)", () => {
    it("reports each / for over an empty array", () => {
      const output = runBiomeLint("empty-datasets.ts");
      expect(count(output, MESSAGES.emptyDataset)).toBe(6);
    });

    it("allows filled, variable and non-test datasets", () => {
      const output = runBiomeLint("filled-datasets.ts");
      expect(count(output, MESSAGES.emptyDataset)).toBe(0);
    });
  });

  describe("no-duplicate-parameterized-test-case (S9078)", () => {
    it("reports datasets that repeat a literal row", () => {
      const output = runBiomeLint("duplicate-rows.ts");
      expect(count(output, MESSAGES.duplicateRow)).toBe(5);
    });

    it("allows unique rows and rows built by calls", () => {
      const output = runBiomeLint("unique-rows.ts");
      expect(count(output, MESSAGES.duplicateRow)).toBe(0);
    });
  });

  describe("explicit-test-skip (S8968)", () => {
    it("reports a leading if (...) return; in Vitest and Playwright tests", () => {
      const output = runBiomeLint("early-return.ts");
      expect(count(output, MESSAGES.earlyReturn)).toBe(5);
    });

    it("allows ctx.skip, skipIf, test.skip, returned values, else branches and hooks", () => {
      const output = runBiomeLint("explicit-skip.ts");
      expect(count(output, MESSAGES.earlyReturn)).toBe(0);
    });
  });

  describe("no-empty-test-file (S2187)", () => {
    it("reports test files without any test case", () => {
      expect(count(runBiomeLint("files/empty-describe.test.ts"), MESSAGES.emptyFile)).toBe(1);
      expect(count(runBiomeLint("files/helpers-only.spec.ts"), MESSAGES.emptyFile)).toBe(1);
      expect(count(runBiomeLint("files/blank.test.ts"), MESSAGES.emptyFile)).toBe(1);
    });

    it("counts it/test/bench, modifiers, tagged each, fixtures and aliases as test cases", () => {
      for (const file of [
        "has-test.test.ts",
        "tagged-each.test.ts",
        "todo.test.ts",
        "custom-fixture.spec.ts",
        "aliased-it.test.ts",
        "playwright-describe.spec.ts",
        "bench.test.ts",
      ]) {
        expect(count(runBiomeLint(`files/${file}`), MESSAGES.emptyFile)).toBe(0);
      }
    });

    it("honours biome-ignore-all and skips files outside the test globs", () => {
      expect(count(runBiomeLint("files/shared-suite.test.ts"), MESSAGES.emptyFile)).toBe(0);
      expect(count(runBiomeLint("files/not-a-test-file.ts"), MESSAGES.emptyFile)).toBe(0);
    });
  });

  describe("expect-without-matcher (S2970 extension)", () => {
    it("reports chains that stop at a modifier, uncalled matchers after it and bare soft/poll", () => {
      const output = runBiomeLint("incomplete-assertions.ts");
      expect(count(output, MESSAGES.noMatcher)).toBe(7);
    });

    it("allows completed chains, expect.* utilities and stored async expects", () => {
      const output = runBiomeLint("complete-assertions.ts");
      expect(count(output, MESSAGES.noMatcher)).toBe(0);
    });
  });

  describe("self-compare-expect (S5863 extension)", () => {
    it("reports assert.equal / strictEqual / deepEqual / deepStrictEqual on the same value", () => {
      const output = runBiomeLint("assert-self-compare.ts");
      expect(count(output, MESSAGES.selfCompare)).toBe(4);
    });

    it("allows distinct values, determinism checks and not* forms", () => {
      const output = runBiomeLint("assert-distinct.ts");
      expect(count(output, MESSAGES.selfCompare)).toBe(0);
    });
  });

  describe("look-alike framework code", () => {
    it("reports nothing on ordinary Playwright code", () => {
      expect(runBiomeLint("playwright-lookalike.ts")).not.toContain("Test smell");
    });

    it("reports nothing on ordinary Vitest + Testing Library code", () => {
      expect(runBiomeLint("vitest-lookalike.tsx")).not.toContain("Test smell");
    });
  });
});
