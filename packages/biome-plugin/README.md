# @gracefullight/biome-plugin

Biome GritQL plugins for code quality.

## Installation

```bash
bun add -D @gracefullight/biome-plugin
```

## Usage

Add to your `biome.json`:

```json
{
  "plugins": [
    "node_modules/@gracefullight/biome-plugin/rules/no-relative-imports.grit"
  ]
}
```

### Test rules preset (Biome 2.6.9+)

The package ships a ready-made test config at `presets/test-rules.json`. Extend it by package name:

```json
{
  "extends": ["@gracefullight/biome-plugin/test-rules"]
}
```

The longer forms `"@gracefullight/biome-plugin/presets/test-rules.json"` and `"./node_modules/@gracefullight/biome-plugin/presets/test-rules.json"` load the same file. In a monorepo, a nested `biome.json` (`"root": false`) can use the same `extends` line; Biome finds the package in the nearest `node_modules` up the tree.

The preset:

- registers ten test-smell plugins (`no-empty-test`, `no-assertion`, `tautological-expect`, `self-compare-expect`, `conditional-only-expect`, `empty-catch`, `expect-without-matcher`, `sleepy-test`, `standalone-expect`, `unawaited-async-expect`), each scoped to `**/*.test.*`, `**/*.spec.*`, `**/__tests__/**`, `tests/**`, `e2e/**`;
- turns on Biome's built-in test rules for the same files in an `overrides` block: `suspicious` `noFocusedTests`, `noSkippedTests`, `noIdenticalTestTitle`, `noDuplicateTestHooks`, `noMisplacedAssertion`, `noConditionalExpect`, `useExpect`; `style` `useTestHooksOnTop`, `useTestHooksInOrder`; `nursery` `noFloatingPromises`, `noReturnInTest`, `useExpectToHaveLength`, `useExpectToContain`, `useExpectToHaveBeenCalled`, `useExpectToHaveBeenCalledTimes` (all `error`) and `useValidTestTitle` (`warn`).
- registers the flaky-test and Vitest plugins `no-test-retries` and `vitest-mock-at-module-scope` with the same scope, and turns on Biome's Playwright rules for the same files: `suspicious` `noPlaywrightPagePause`, `noPlaywrightForceOption`, `noPlaywrightWaitForTimeout`, `noPlaywrightNetworkidle`, `noPlaywrightWaitForNavigation`; `nursery` `noPlaywrightUnsafeReferences`; `correctness` `noPlaywrightMissingAwait` (all `error`). The Playwright rules only look at Playwright calls (`page.*`, locators, web-first `expect`), so Vitest and Testing Library code is not affected. One exception: in Vitest browser mode, `noPlaywrightMissingAwait` also reports `expect(page.getByText(...)).toBeVisible()` without `await`; write `await expect.element(...)` there.
- registers the `sensitive-equality` plugin (`warn`) with the same scope.
- registers the `no-console-in-test` plugin (`error`) with the same scope.
- registers the assertion, structure and parameterized-test plugins `synchronous-exception-assertions`, `test-check-exception` (`warn`), `exception-handling`, `inverted-assertion-arguments`, `composite-assertions`, `prefer-specific-assertions`, `no-empty-parameterized-test-dataset`, `no-duplicate-parameterized-test-case` and `explicit-test-skip` with the same scope, and `no-empty-test-file` for `**/*.test.*` and `**/*.spec.*` only (setup files, fixtures and helpers under `tests/`, `e2e/` or `__tests__/` have no test case on purpose); turns on `nursery` `useExpectEqualityMatcher` (`error`) for the same files.

The other Playwright rules stay off: `usePlaywrightValidDescribeCallback` also reports Vitest's `describe("...", async () => {})`, which Vitest supports, and `noPlaywrightElementHandle`, `noPlaywrightEval`, `noPlaywrightWaitForSelector`, `noPlaywrightNthMethods` and `noPlaywrightUselessAwait` are style preferences. Turn them on in your own `overrides` if you want them.

Assertions in `beforeEach` / `beforeAll` / `afterEach` / `afterAll` (Verify In Setup) are already reported by `noMisplacedAssertion`; it does not report `expect.extend()`, `expect.addSnapshotSerializer()` or `expect.addEqualityTesters()`, but it does report `vi.waitFor(() => expect(...))`, `expect.poll()` and `expect.hasAssertions()` in a hook, and it does not look inside Playwright `test.beforeEach()` hooks, where `await expect(locator).toBeVisible()` is a normal readiness wait. Console output left in tests (Transcripting Test) is reported by the `no-console-in-test` plugin instead of Biome's `noConsole`, because `noConsole` also reports console spies such as `expect(console.error).toHaveBeenCalled()` and `vi.mocked(console.info)`, and its `allow` option can only exempt whole methods.

It leaves out `no-focused-tests`, because the built-in `noFocusedTests` already reports `.only`, `fit` and `fdescribe` (with an autofix), and `no-relative-imports`, which is not a test rule and depends on your path aliases. Add either one to your own `plugins` if you want it.

Requirements:

- **Biome 2.6.9 or later.** Each plugin entry uses `"resolutionKind": "config"` (added in Biome 2.6) so its `../rules/*.grit` path resolves from the preset file inside `node_modules`, not from your project. `noReturnInTest` and `useExpectToHaveLength` first appear in 2.6.9. Older versions stop with `Found an unknown key` configuration errors (2.5.x rejects `resolutionKind`).
- The `includes` globs resolve from the `biome.json` that extends the preset, the same as globs you write yourself.
- The nursery rules can be renamed or promoted in a later Biome release; if Biome reports an unknown rule after an upgrade, update this package.

You can still change any setting after extending, for example turning a rule off for one project:

```json
{
  "extends": ["@gracefullight/biome-plugin/test-rules"],
  "overrides": [
    {
      "includes": ["e2e/**"],
      "linter": { "rules": { "nursery": { "useValidTestTitle": "off" } } }
    }
  ]
}
```

### Single rules

On Biome versions before 2.6.9, or to pick individual rules, list the plugins yourself. File-scoped entries (`{ "path", "includes" }`) need Biome 2.5.15 or later.

Test-smell plugins should be scoped to test files, and are meant to be enforced from your **git push hook** (e.g. [hk](https://github.com/jdx/hk)), not CI:

```json
{
  "plugins": [
    "node_modules/@gracefullight/biome-plugin/rules/no-relative-imports.grit",
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/no-focused-tests.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/no-empty-test.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/no-assertion.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/tautological-expect.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/self-compare-expect.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/conditional-only-expect.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/empty-catch.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/expect-without-matcher.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/sleepy-test.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/standalone-expect.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/unawaited-async-expect.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/no-test-retries.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/vitest-mock-at-module-scope.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/sensitive-equality.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/no-console-in-test.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/synchronous-exception-assertions.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/test-check-exception.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/exception-handling.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/inverted-assertion-arguments.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/composite-assertions.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/prefer-specific-assertions.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/no-empty-parameterized-test-dataset.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/no-duplicate-parameterized-test-case.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/explicit-test-skip.grit",
      "includes": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "tests/**", "e2e/**"]
    },
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/no-empty-test-file.grit",
      "includes": ["**/*.test.*", "**/*.spec.*"]
    }
  ]
}
```

## Enforcement with hk (push hook)

Example `hk.pkl` step that lints with Biome (and therefore these plugins) on every push — new checks belong in push hooks, not GitHub CI:

```pkl
amends "package://github.com/jdx/hk/releases/download/v2.7.0/hk@2.7.0#/Config.pkl"

local linters = new Mapping<String, Step> {
  ["biome"] {
    glob = List("*.ts", "*.tsx", "*.js", "*.jsx", "*.mjs", "*.cjs", "*.json", "*.jsonc", "*.css")
    workspace_indicator = "biome.json"
    dir = "{{workspace}}"
    check = "bunx biome check --no-errors-on-unmatched {{workspace_files}}"
    fix = "bunx biome check --write --no-errors-on-unmatched {{workspace_files}}"
  }
}

hooks {
  ["pre-push"] {
    fix = false
    steps = linters
  }
}
```

The same `["biome"]` step works as a `pre-commit` step (`hooks { ["pre-commit"] { fix = false; steps = linters } }`) if you want earlier feedback; the plugin only reports when Biome runs.

## Rules

### no-relative-imports

Disallows relative imports (`./`, `../`). Use path aliases from `tsconfig.json` instead.

Supports:

- Static imports: `import { foo } from "./utils"`
- Type imports: `import type { Foo } from "./types"`
- Dynamic imports: `import("./lazy")`
- Re-exports: `export { foo } from "./utils"`
- Type re-exports: `export type { Foo } from "./types"`
- Barrel exports: `export * from "./all"`
- Namespace exports: `export * as ns from "./namespace"`

```typescript
// ❌ Error
import { foo } from "./utils";
import type { Foo } from "../types";
const lazy = await import("./lazy");
export { bar } from "./components";
export type { Baz } from "../models";
export * from "./all";

// ✅ OK
import { foo } from "@/utils";
import type { Foo } from "@/types";
const lazy = await import("@/lazy");
export { bar } from "@/components";
export type { Baz } from "@/models";
export * from "@/all";
```

## Test smells

Scope these plugins to test files (`**/*.test.*`, `**/*.spec.*`, `**/__tests__/**`, `tests/**`, `e2e/**` — see the Usage snippet above). All report as errors except `sleepy-test` and `sensitive-equality`, which report as warnings.

### no-focused-tests

Flags `it.only`, `test.only`, `describe.only`, `fit`, and `fdescribe`. A focused run silently skips every other test, so a green suite may have run almost nothing.

```typescript
// ❌ Error
it.only("math", () => { ... });
fit("jest focus", () => { ... });

// ✅ OK
it("math", () => { ... });
```

### no-empty-test

Flags test bodies with no statements (`it("todo", () => {})`, comment-only bodies) for `it` / `test` / `.concurrent` / `.each`. Use `it.todo("...")` for intentional placeholders.

```typescript
// ❌ Error
it("works", () => {});

// ✅ OK
it.todo("works");
it("works", () => { expect(double(2)).toBe(4); });
```

### no-assertion

Flags tests with no `expect()`, `assert()`, `expectTypeOf()`, `expect.*`, `assert.*`, or helpers named `expect*` / `assert*` / `verify*` in the body. A test that only checks "this does not throw" should say so in its title: titles containing `smoke`, `does not throw`, `doesn't throw`, `without throwing`, or `never throws` are allowed.

```typescript
// ❌ Error
it("calls the api", () => { client.ping(); });

// ✅ OK
it("calls the api", () => { expect(client.ping()).toBe("pong"); });
it("smoke", () => { client.ping(); });
```

### tautological-expect

Flags assertions that compare values no code under test produced: a literal actual (`expect(true).toBe(true)`, `expect(1).toBeTruthy()`, `expect(null).toBeNull()`) or a literal expected against a literal actual, including the `.not` form.

```typescript
// ❌ Error
expect(true).toBe(true);
expect(1).toBeTruthy();
expect("a").toBe("a");

// ✅ OK
expect(result).toBe(true);
expect(calc()).toBe(4);
```

### self-compare-expect

Flags `expect(x).toBe(x)` (also `toEqual`, `toStrictEqual`, `toMatchObject`) and `assert.equal(x, x)` (also `strictEqual`, `deepEqual`, `deepStrictEqual`) — a value compared with itself always passes (SonarJS S5863). Two separate calls like `expect(f(a)).toEqual(f(a))` are a determinism check and stay allowed.

```typescript
// ❌ Error
const x = calc();
expect(x).toBe(x);

// ✅ OK
expect(calc()).toBe(4);
expect(f(a)).toEqual(f(a)); // determinism check
```

### conditional-only-expect

Flags tests where every `expect()` lives inside a conditional branch, loop, or `catch` block, so a falsy branch or empty collection lets the test pass having asserted nothing. Tests that also assert unconditionally, assert in both `if` and `else`, iterate over a literal array (`for (const x of [1, 2])`), or call `expect.hasAssertions()` / `expect.assertions(n)` are allowed.

```typescript
// ❌ Error
it("checks items", () => {
  for (const item of getItems()) {
    expect(item).toBeDefined();
  }
});

// ✅ OK
it("checks items", () => {
  const items = getItems();
  expect(items.length).toBeGreaterThan(0);
  for (const item of items) {
    expect(item).toBeDefined();
  }
});
```

### empty-catch

Flags empty `catch` blocks (`catch (err) {}`, `catch {}`, or comment-only `catch` bodies) that swallow failures a test should report. Use `expect(...).toThrow()` / `.rejects` or assert on the caught error.

```typescript
// ❌ Error
try { risky(); } catch (err) {}

// ✅ OK
expect(() => risky()).toThrow();
```

### expect-without-matcher

Flags `expect(x);` and uncalled matcher properties (`expect(x).toBeTruthy;`) that never assert anything. Also flags chains that stop at a modifier or leave the matcher uncalled after it (`expect(x).not;`, `await expect(p).rejects;`, `expect(x).not.toBe;`) and a bare `expect.soft(x);` / `expect.poll(fn);` (SonarJS S2970). `expect.extend()`, `expect.hasAssertions()` and other `expect.*` utilities, and an async expect stored in a variable to await later, are not reported.

```typescript
// ❌ Error
expect(calc());
expect(calc()).toBeTruthy;
expect(calc()).not;
expect.poll(() => status());

// ✅ OK
expect(calc()).toBeTruthy();
```

### sleepy-test

Warns (`severity="warn"`) on `setTimeout(cb, delay)` calls with a non-zero numeric literal delay. Prefer fake timers (`vi.useFakeTimers()`) or awaiting the event itself; `setTimeout(cb, 0)` microtask yields stay allowed.

```typescript
// ⚠️ Warning
await new Promise((resolve) => setTimeout(resolve, 100));

// ✅ OK
vi.useFakeTimers();
vi.advanceTimersByTime(100);
```

### standalone-expect

Flags `expect()` statements directly inside a `describe()` body or at module top level. They execute during collection rather than inside a test, so no test reports them.

```typescript
// ❌ Error
describe("suite", () => {
  expect(calc()).toBe(4);
  it("works", () => { expect(calc()).toBe(4); });
});

// ✅ OK
describe("suite", () => {
  it("works", () => { expect(calc()).toBe(4); });
});
```

### unawaited-async-expect

Flags `expect(...).resolves.*` and `expect(...).rejects.*` assertions that are neither `await`ed, `return`ed, nor stored in a variable (for example, to await after advancing fake timers).

```typescript
// ❌ Error
it("loads", async () => {
  expect(load()).resolves.toBe(4);
});

// ✅ OK
it("loads", async () => {
  await expect(load()).resolves.toBe(4);
});
```

### sensitive-equality

Warns (`severity="warn"`) when an assertion compares the result of a zero-argument `.toString()`, on either side of `toBe`, `toEqual`, `toStrictEqual`, `toContain` or `toMatch` (also with `.not`) (Sensitive Equality, from SNUTS.js / TestSmellDetectorJs). The default string form changes when a field, locale or time zone changes, so the test breaks although the behaviour did not. Compare the value or its fields, or use an explicit format: `toISOString()`, `url.href`, `buf.toString("utf8")`, `n.toString(16)`. The smell is defined by `toString()`, so `String(x)` and template literals are not reported, nor are `toString()` calls with arguments, `toString()` used to build an input (`expect(parse(id.toString()))`), or tests and suites whose title mentions `toString` (they test it on purpose).

```typescript
// ⚠️ Warning
expect(order.toString()).toBe("Order(1)");
expect(label).toBe(order.toString());

// ✅ OK
expect(order).toEqual({ id: 1 });
expect(date.toISOString()).toBe("2026-01-01T00:00:00.000Z");
```

### no-console-in-test

Reports calls of the console printing methods in tests (Transcripting Test, from SNUTS.js / TestSmellDetectorJs): `log`, `info`, `debug`, `warn`, `error`, `trace`, `table`, `dir`, `dirxml`, `group`, `groupCollapsed`, `count`, `timeLog`, `timeEnd` and `assert`, on `console`, `globalThis.console` or `window.console`, including `console["log"](...)` and `console?.log(...)`. Output left in a test asserts nothing and buries real failures in the run log. Only real calls are reported. A reference without a call is not: `vi.spyOn(console, "error")`, `expect(console.error).toHaveBeenCalled()`, `vi.mocked(console.info)`, `console.error = vi.fn()`, `console.log` passed as a callback, `console.log.bind(console)`, or destructuring `const { error } = console`. Methods that print nothing (`time`, `groupEnd`, `countReset`) and other objects (`logger.log(...)`) are not reported either.

```typescript
// ❌ Error
console.log(result);

// ✅ OK
const spy = vi.spyOn(console, "error").mockImplementation(() => {});
run();
expect(spy).toHaveBeenCalledWith("boom");
```

For a file that tests a logger and prints on purpose, turn the rule off for that file with a comment on its first line (one line works the same with `// biome-ignore lint/plugin/no-console-in-test: <reason>`):

```typescript
// biome-ignore-all lint/plugin/no-console-in-test: this file tests the console logger
```

## Flaky-test and Vitest rules

Both are in the test rules preset and report as errors. Scope them to test files like the test-smell plugins.

### no-test-retries

Reports retries written in a test file (SonarJS S5973, `stable-tests`): Vitest `{ retry: n }` options on `it` / `test` / `describe` / `suite` (with `.only`, `.skip`, `.concurrent`, `.sequential`, `.each`, `.for`, `.skipIf`, `.runIf` and the old third-argument form), Playwright `test.describe.configure({ retries: n })`, and `jest.retryTimes(n)`. A test that passes on the second try still has the race. `retry: 0` / `retries: 0`, reading `testInfo.retry`, and retries in `vitest.config.*` / `playwright.config.*` are not reported.

```typescript
// ❌ Error
it("loads", { retry: 3 }, async () => { expect(await load()).toBe(4); });
test.describe.configure({ retries: 2 });

// ✅ OK
it("loads", async () => { expect(await load()).toBe(4); });
test.describe.configure({ mode: "serial" });
```

### vitest-mock-at-module-scope

Reports `vi.mock()` / `vitest.mock()` anywhere but as a top-level statement: inside `describe`, `it`, a hook, a function, a branch or a loop, or used as an expression (`await vi.mock(...)`) (SonarJS S9169). Vitest hoists `vi.mock()` above every import, so a nested call still runs once before all tests and cannot mock per test or use runtime values. Use `vi.doMock()` for a mock that must run where it is written; `vi.doMock()`, `vi.hoisted()` and other `.mock()` calls are not reported.

```typescript
// ❌ Error
beforeEach(() => { vi.mock("./api"); });

// ✅ OK
vi.mock("./api");
beforeEach(() => { vi.doMock("./api", () => ({ load: vi.fn() })); });
```

### SonarJS rules covered by Biome built-ins

The preset turns these on instead of shipping a plugin:

- S8959 (`no-debug-commands-in-ui-tests`): `noPlaywrightPagePause` reports `page.pause()`. A `debugger` statement is reported by Biome's recommended `noDebugger`.
- S8783 (`no-forced-browser-interaction`): `noPlaywrightForceOption` reports `{ force: true }` on Playwright actions such as `click`, `check`, `fill` and `hover`.
- S2925 (`no-fixed-wait-in-tests`): `noPlaywrightWaitForTimeout` reports `page.waitForTimeout(n)`. `sleepy-test` already warns on `setTimeout` waits.

## Assertion, structure and parameterized-test rules

All are in the test rules preset and report as errors except `test-check-exception`, which reports as a warning. Each one maps a SonarQube (SonarJS) rule or a SNUTS.js / TestSmellDetectorJs smell and is written to stay quiet on ordinary Vitest, Testing Library and Playwright code. They work on Biome 2.5.15 and later when registered one by one.

### synchronous-exception-assertions

Reports an `async` function passed to `toThrow()` / `toThrowError()` (also `.not` and the snapshot variants) without `.rejects` (SonarJS S9072). `toThrow()` only sees synchronous throws; an async callback returns a rejected promise instead, so the assertion fails although the code rejects, and `.not.toThrow()` passes whatever happens.

```typescript
// ❌ Error
expect(async () => { await load(); }).toThrow("boom");

// ✅ OK
await expect(load()).rejects.toThrow("boom");
```

### test-check-exception

Warns (`severity="warn"`) on `toThrow()` / `toThrowError()` with no argument or with the base `Error` class, also after `.rejects` (SonarJS S5958). It passes for any error, including a `TypeError` from a typo in the test. `.not.toThrow()` and the snapshot matchers are not reported.

```typescript
// ⚠️ Warning
expect(() => parse("x")).toThrow();

// ✅ OK
expect(() => parse("x")).toThrow(ParseError);
expect(() => parse("x")).toThrow(/unexpected token/);
```

### exception-handling

Reports a test that handles an exception itself with `try` / `catch` (ExceptionHandling, SNUTS.js / TestSmellDetectorJs; SonarJS S5958):

- a non-empty `catch` inside `it` / `test` that neither asserts, rethrows nor keeps the error for a later assertion (`errors.push(e)`, `caught = e`); only logging it does not count;
- a `catch` that asserts while its `try` block can finish without throwing and nothing fails the test: no assertion, `throw`, `expect.unreachable()`, `expect.fail()` or `assert.fail()` in the `try` block and no `expect.assertions(n)` / `expect.hasAssertions()` in the test.

An empty `catch` is left to `empty-catch`, and a test whose only `expect()` calls are in the `catch` is left to `conditional-only-expect`. Hooks and helper functions are not checked.

```typescript
// ❌ Error
it("rejects bad input", () => {
  try { parse("x"); } catch (err) { expect(err).toBeInstanceOf(ParseError); }
  expect(log).toHaveLength(1);
});

// ✅ OK
it("rejects bad input", () => {
  expect(() => parse("x")).toThrow(ParseError);
  expect(log).toHaveLength(1);
});
```

### inverted-assertion-arguments

Reports a literal in the actual position with a computed value in the expected position: `expect(literal).toBe|toEqual|toStrictEqual|toBeCloseTo(value)` (also `.not`) and `assert.equal|strictEqual|deepEqual|...(literal, value)` (SonarJS S3415). The failure message then reports expected and actual the wrong way round. Two literals are `tautological-expect`'s case; asymmetric matchers (`expect.any(String)`) and template literals with substitutions are not reported.

```typescript
// ❌ Error
expect(4).toBe(calc());

// ✅ OK
expect(calc()).toBe(4);
```

### composite-assertions

Reports several conditions checked in one boolean assertion: `a && b` asserted true or `a || b` asserted false, through `toBe(true|false)`, `toBeTruthy()`, `toBeFalsy()`, their `.not` forms, `assert()`, `assert.ok()`, `assert.isTrue()` / `assert.isFalse()` and `assert.notOk()`, and the negated `!(a || b)` / `!(a && b)` forms (SonarJS S9073). A failure only says "expected false to be true". Guard chains, where the first operand checks a value the next operand uses (`x != null && x.id === 1`, `Array.isArray(v) && v.length > 0`, `isUser(v) && v.active`, `user && user.name`), are not reported.

```typescript
// ❌ Error
expect(user.active && user.admin).toBe(true);

// ✅ OK
expect(user.active).toBe(true);
expect(user.admin).toBe(true);
```

### prefer-specific-assertions

Reports a generic matcher where a dedicated one exists (SonarJS S5906, SNUTS.js SubOptimalAssert). It covers only what the preset's built-ins (`useExpectToHaveLength`, `useExpectToContain`, `useExpectToHaveBeenCalled`, `useExpectToHaveBeenCalledTimes`, `useExpectEqualityMatcher`) leave out, so no form is reported twice:

- `toBe` / `toEqual` / `toStrictEqual` with `null`, `undefined` or `NaN` → `toBeNull()`, `toBeUndefined()` / `toBeDefined()`, `toBeNaN()`;
- `x instanceof Y` asserted as a boolean → `toBeInstanceOf(Y)`;
- `!x` asserted as a boolean (`expect(!x).toBe(true)`, `expect(!arr.includes(v)).toBeTruthy()`) → assert on `x` itself; `!(a || b)` and `!(a && b)` are `composite-assertions`' case;
- `a === b` / `a !== b` and `arr.includes(x)` with `toBeTruthy()` / `toBeFalsy()` → `toBe()` / `toContain()`; the `toBe(true|false)` / `toEqual(true|false)` forms are already reported by `useExpectEqualityMatcher` and `useExpectToContain`;
- in files that import `@playwright/test`, a one-off locator state read (`expect(await locator.isVisible()).toBe(true)`, also `isHidden`, `isEnabled`, `isDisabled`, `isChecked`, `isEditable`) → a retrying web-first assertion such as `await expect(locator).toBeVisible()`.

Loose equality (`a == b`), comparisons such as `a > b` (dates and strings are not numbers) and `Set.has()` are not reported.

```typescript
// ❌ Error
expect(value).toBe(null);
expect(err instanceof TypeError).toBe(true);
expect(a === b).toBeTruthy();

// ✅ OK
expect(value).toBeNull();
expect(err).toBeInstanceOf(TypeError);
expect(a).toBe(b);
```

### no-empty-parameterized-test-dataset

Reports `it.each([])`, `test.each([])`, `describe.each([])`, `suite.each([])` and the Vitest `.for([])` forms, with modifiers (`.concurrent`, `.skip`, ...) and `[] as const` (SonarJS S8998). An empty dataset declares no case, so the body never runs and nothing reports it.

```typescript
// ❌ Error
it.each([])("parses %s", (input) => { expect(parse(input)).toBeDefined(); });

// ✅ OK
it.each(["a", "b"])("parses %s", (input) => { expect(parse(input)).toBeDefined(); });
```

### no-duplicate-parameterized-test-case

Reports an `each` / `for` array dataset that lists the same row twice (SonarJS S9078). The duplicate runs the same case again and the case that was meant is missing. Rows that call a function or construct an object (`[makeUser(), makeUser()]`) are not reported. The diagnostic points at the dataset.

```typescript
// ❌ Error
test.each([[1, 2, 3], [2, 2, 4], [1, 2, 3]])("adds %i + %i", (a, b, sum) => { expect(a + b).toBe(sum); });

// ✅ OK
test.each([[1, 2, 3], [2, 2, 4]])("adds %i + %i", (a, b, sum) => { expect(a + b).toBe(sum); });
```

### explicit-test-skip

Reports a test whose first statement is `if (condition) return;` with more code after it (SonarJS S8968). The test is reported as passed although it never ran. Skip it so the report says so. `return` with a value, `if` with `else`, a return later in the body and hooks are not reported.

```typescript
// ❌ Error
it("queries the database", async () => { if (!process.env.DB) return; expect(await query()).toBe(1); });

// ✅ OK
it.skipIf(!process.env.DB)("queries the database", async () => { expect(await query()).toBe(1); });
test("pays", async ({ page, browserName }) => { test.skip(browserName === "webkit", "flaky on webkit"); /* ... */ });
```

### no-empty-test-file

Reports a test file with no test case (SonarJS S2187): an empty file, an empty `describe`, commented-out tests or helpers under a `*.test.*` name. A test case is any call whose callee starts with `it`, `test`, `specify` or `bench` (with modifiers such as `.each`, `.for`, `.skip`, `.todo`, `test.describe`, tagged `test.each`), or ends in `test` / `Test` / `It` (`test.extend()` fixtures such as `authedTest`, `it as myIt`). The preset scopes it to `**/*.test.*` and `**/*.spec.*` only. A file whose tests come from a shared helper (`runAdapterSuite(adapter)`) needs a suppression comment:

```typescript
// biome-ignore-all lint/plugin/no-empty-test-file: the tests come from runAdapterSuite
runAdapterSuite(new MemoryAdapter());
```

```typescript
// ❌ Error (math.test.ts)
describe("math", () => {
  // it("adds", () => { expect(add(1, 2)).toBe(3); });
});

// ✅ OK
describe("math", () => {
  it("adds", () => { expect(add(1, 2)).toBe(3); });
});
```

### SonarJS rules covered elsewhere or left out

- S5914 (`no-trivial-assertions`): `tautological-expect` reports constant actual values. Fresh objects compared with `toBe` (`expect(x).toBe([])`) fail at run time, so no rule is added.
- S5863 (`no-same-argument-assert`): `self-compare-expect`, now also for `assert.*`.
- S2970 (`no-incomplete-assertions`): `expect-without-matcher`, now also for modifier chains, `expect.soft()` and `expect.poll()`.
- S8781 (`no-empty-test-title`): Biome's `useValidTestTitle` (in the preset, `warn`) already reports empty and whitespace-only titles for `describe`, `it`, `test` and Playwright `test` / `test.describe`.
- S8782 (`hooks-before-test-cases`): Biome's `useTestHooksOnTop` (in the preset) reports every hook after the first test, which is stricter than Sonar (Sonar allows after-hooks at the end).
- S1607 (`no-skipped-tests`): Biome's `noSkippedTests` (in the preset) reports every skip. Sonar allows a skip with a reason; Biome does not, so nothing is left to add.
- S8780 (`async-test-assertions`): `unawaited-async-expect` reports `.resolves` / `.rejects`, and the preset's `noPlaywrightMissingAwait` reports Playwright async matchers and `expect.poll()`.
- S8785 (async `describe` callbacks): not added. Vitest awaits an async suite callback, so tests registered after `await` still run; Biome's `usePlaywrightValidDescribeCallback` covers Playwright but also reports Vitest's async `describe`, so the preset leaves it off.
- S8960 (`no-mixed-completion-style`) and S6079 (`no-code-after-done`): not added. Vitest throws `done() callback is deprecated` for any `done` callback, so these cannot pass silently, and Biome's `noDoneCallback` reports the Vitest test context (`test("x", (ctx) => ...)`) as a done callback.
- S5976 (`parameterized-tests`, merge similar tests): not added. It needs a similarity comparison between whole test bodies, which a GritQL pattern cannot express without false positives.
- S5845 (`no-incompatible-assertion-types`): not added. It needs TypeScript type information, which GritQL plugins do not have.

## Opt-in policy rules

These rules enforce a **project policy, not a general best practice**. Use them only in projects that have decided to control motion through explicit product settings (for example a `disableMotion` user preference) instead of the operating system's `prefers-reduced-motion` setting. They are not part of any preset; register them yourself.

```json
{
  "plugins": [
    "node_modules/@gracefullight/biome-plugin/rules/no-reduced-motion.grit",
    {
      "path": "node_modules/@gracefullight/biome-plugin/rules/no-reduced-motion-css.grit",
      "includes": ["**/*.css"]
    }
  ],
  "css": {
    "parser": {
      "tailwindDirectives": true
    }
  }
}
```

Lowest Biome version: **2.5.5** for the snippet above. Biome 2.0–2.2 cannot compile the CSS rule (its CSS node names are unknown there); 2.3–2.4 run it only when registered as a plain string path, because the `{ "path", "includes" }` plugin form does nothing before 2.5.0; `@custom-media` is parsed only from 2.5.5. The JS rule needs only Biome 2 plugin support.

### no-reduced-motion

Reports OS reduced-motion gating in JavaScript, TypeScript and JSX (all errors):

- string literals, JSX attribute strings and template literals containing `prefers-reduced-motion`, `motion-reduce:` or `motion-safe:` (case-insensitive), e.g. Tailwind classes or `matchMedia("(prefers-reduced-motion: reduce)")`;
- `useReducedMotion(...)` calls;
- the `reducedMotion` JSX prop (e.g. `<MotionConfig reducedMotion="user">`).

```tsx
// ❌ Error
<div className="motion-reduce:animate-none motion-safe:animate-spin" />;
window.matchMedia("(prefers-reduced-motion: reduce)");
const reduce = useReducedMotion();
<MotionConfig reducedMotion="user">{children}</MotionConfig>;

// ✅ OK
<div className={disableMotion ? "animate-none" : "animate-spin"} />;
window.matchMedia("(min-width: 600px)");
```

### no-reduced-motion-css

Reports the same gating in stylesheets (all errors). Scope it to `**/*.css`.

Reported:

- the `prefers-reduced-motion` media feature in any form (`(prefers-reduced-motion: reduce)`, `(prefers-reduced-motion: no-preference)` and bare `(prefers-reduced-motion)`) inside `@media`, including queries combined with `and`/`,` or negated with `not`;
- the same feature inside `@custom-media` (Biome 2.5.5+), `@import ... (prefers-reduced-motion ...)` and CSS `if(media(prefers-reduced-motion ...))`;
- Tailwind `@apply` with a `motion-reduce:` or `motion-safe:` candidate (also stacked, e.g. `hover:motion-safe:...`);
- Tailwind `@variant motion-reduce` / `@variant motion-safe` blocks;
- Tailwind `@custom-variant motion-reduce` / `@custom-variant motion-safe` redefinitions.

The Tailwind forms need `css.parser.tailwindDirectives: true`. Without it Biome reports those at-rules as parse errors and the plugin cannot see them; the media-feature forms are reported either way.

Not reported: unrelated media features (`min-width`, `prefers-color-scheme`, `prefers-reduced-transparency`), plain class selectors such as `.motion-reduce`, other Tailwind variants, and string values such as `content: "prefers-reduced-motion"`.

```css
/* ❌ Error */
@media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
@media not (prefers-reduced-motion) { .spinner { animation: spin 1s; } }
@custom-media --reduced (prefers-reduced-motion: reduce);
.card { @apply motion-safe:animate-spin; }
@variant motion-reduce { .card { animation: none; } }

/* ✅ OK */
@media (min-width: 600px) { .spinner { animation: spin 1s; } }
[data-motion="off"] .spinner { animation: none; }
```

## Limitations

GritQL plugins can only perform pattern matching. This rule flags **all** relative imports and cannot dynamically check if a path alias exists in your `tsconfig.json`.

## Sponsors

If this project helped you, please consider buying me a coffee!

<a href="https://www.buymeacoffee.com/gracefullight" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" style="height: 60px !important;width: 217px !important;" ></a>

Or leave a star:

```bash
gh api --method PUT /user/starred/gracefullight/pkgs
```

## License

MIT + NO CLAUDE License (MITNC-1.0). See [LICENSE](./LICENSE).
