import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Flaky-test and Vitest rules: no-test-retries (SonarJS S5973) and
// vitest-mock-at-module-scope (SonarJS S9169).
const rulesDir = resolve(import.meta.dirname, "../rules");
const biomePath = createRequire(import.meta.url).resolve("@biomejs/biome/bin/biome");
let tempDir: string;

beforeAll(() => {
  tempDir = mkdtempSync(join(tmpdir(), "biome-plugin-stability-"));

  cpSync(rulesDir, join(tempDir, "rules"), { recursive: true });

  writeFileSync(
    join(tempDir, "biome.json"),
    JSON.stringify({
      $schema: "https://biomejs.dev/schemas/2.5.15/schema.json",
      plugins: ["./rules/no-test-retries.grit", "./rules/vitest-mock-at-module-scope.grit"],
      linter: {
        rules: {
          recommended: false,
        },
      },
    }),
  );

  writeFileSync(
    join(tempDir, "retries.test.ts"),
    `import { describe, expect, it, test } from "vitest";

it("retry option", { retry: 3 }, () => { expect(calc()).toBe(4); });
test("retry option on test", { retry: 2, timeout: 1000 }, () => { expect(calc()).toBe(4); });
it("legacy third-arg options", () => { expect(calc()).toBe(4); }, { retry: 2 });
describe("suite retry", { retry: 2 }, () => { it("inner", () => { expect(calc()).toBe(4); }); });
it.concurrent("concurrent retry", { retry: 1 }, async () => { expect(calc()).toBe(4); });
describe.sequential.each([1])("chained %d", { retry: 1 }, (n) => { it("inner", () => { expect(n).toBe(1); }); });
it.each([1, 2])("each retry %d", { retry: 2 }, (n) => { expect(double(n)).toBe(n * 2); });
const retry = 2;
it("shorthand retry", { retry }, () => { expect(calc()).toBe(4); });
jest.retryTimes(3);
it.skipIf(isCi)("skip if retry", { retry: 2 }, () => { expect(calc()).toBe(4); });
`,
  );

  writeFileSync(
    join(tempDir, "retries-pw.spec.ts"),
    `import { expect, test } from "@playwright/test";

test.describe.configure({ retries: 2 });
test.describe.configure({ mode: "serial", retries: 1 });
test.describe("checkout", () => {
  test.describe.configure({ retries: 3 });
  test("pays", async ({ page }) => { await expect(page.getByText("Paid")).toBeVisible(); });
});
`,
  );

  writeFileSync(
    join(tempDir, "no-retries.test.ts"),
    `import { expect, test as base, describe, it, vi } from "vitest";

it("retry zero disables a global retry", { retry: 0 }, () => { expect(calc()).toBe(4); });
it("timeout option only", { timeout: 5000 }, () => { expect(calc()).toBe(4); });
describe("concurrent suite", { concurrent: true }, () => { it("inner", () => { expect(calc()).toBe(4); }); });
it("retry as data", () => {
  const policy = { retry: 3, delayMs: 100 };
  expect(fetchWithRetry(url, { retry: 3 })).toBeDefined();
  expect(policy.retry).toBe(3);
});
it("retry helper call", async () => { await expect(withRetry(op, { retry: 2 })).resolves.toBe("ok"); });
it("reads the attempt", ({ task }) => { expect(task.retry ?? 0).toBeGreaterThanOrEqual(0); });
const test = base.extend({ retry: async ({}, use) => { await use(0); } });
const it2 = test.extend({ retry: async ({}, use) => { await use(3); } });
it.skipIf(isCi)("skip if", { timeout: 10 }, () => { expect(calc()).toBe(4); });
`,
  );

  writeFileSync(
    join(tempDir, "no-retries-pw.spec.tsx"),
    `import { expect, test } from "@playwright/test";
import { render, screen } from "@testing-library/react";

test.describe.configure({ mode: "serial" });
test.describe.configure({ retries: 0 });
test("attempt", async ({ page }, testInfo) => {
  if (testInfo.retry > 0) { await page.context().clearCookies(); }
  await page.getByRole("button", { name: "Retry" }).click();
  await page.locator("#spinner").waitFor({ state: "hidden" });
  await expect(page.getByText("ok")).toBeVisible();
});
test("rtl lookalike", () => {
  render(<button type="button">Retry</button>);
  expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
});
`,
  );

  writeFileSync(
    join(tempDir, "nested-mock.test.ts"),
    `import { beforeEach, describe, expect, it, vi } from "vitest";

describe("api", () => {
  vi.mock("./api");
  beforeEach(() => {
    vi.mock("./db", () => ({ query: vi.fn() }));
  });
  beforeEach(() => vi.mock("./cache"));
  it("mocks per test", async () => {
    vi.mock("./clock");
    expect(await load()).toBe(4);
  });
});
function setup() {
  vi.mock("./setup");
}
if (process.env.CI) {
  vi.mock("./ci");
}
await vi.mock("./awaited");
vitest.mock("./namespace");
it("vitest namespace", () => { vitest.mock("./ns-inner"); expect(calc()).toBe(4); });
`,
  );

  writeFileSync(
    join(tempDir, "top-level-mock.test.ts"),
    `import { page } from "@playwright/test";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./api");
vi.mock("./db", () => ({ query: vi.fn() }));
vi.mock(import("./typed"), async (importOriginal) => {
  const mod = await importOriginal();
  return { ...mod, load: vi.fn() };
});
const mocks = vi.hoisted(() => ({ query: vi.fn() }));

describe("api", () => {
  beforeEach(() => {
    vi.doMock("./late", () => ({ value: 1 }));
    vi.resetModules();
    vi.mocked(mocks.query).mockReturnValue(1);
  });
  it("uses mocks", () => {
    const spy = vi.spyOn(console, "log");
    const fn = vi.fn();
    server.mock("/api");
    page.route("**/api", (route) => route.fulfill({ status: 200 }));
    msw.mock("/api");
    expect(screen.getByRole("button")).toBeTruthy();
    expect(fn).not.toHaveBeenCalled();
    expect(spy).not.toHaveBeenCalled();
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

const RETRY_MESSAGE = /Flaky-test crutch: retrying a test hides its flakiness/g;
const MOCK_MESSAGE = /vi\.mock\(\) is hoisted to the top of the file/g;

describe("stability rules", () => {
  describe("no-test-retries", () => {
    it("reports Vitest retry options on tests and suites, and jest.retryTimes (10 diagnostics)", () => {
      const output = runBiomeLint("retries.test.ts");
      expect(output.match(RETRY_MESSAGE)).toHaveLength(10);
    });

    it("reports Playwright test.describe.configure retries (3 diagnostics)", () => {
      const output = runBiomeLint("retries-pw.spec.ts");
      expect(output.match(RETRY_MESSAGE)).toHaveLength(3);
    });

    it("allows retry: 0, other test options, retry as plain data, and test.extend fixtures", () => {
      const output = runBiomeLint("no-retries.test.ts");
      expect(output).not.toContain("Flaky-test crutch");
    });

    it("allows serial mode, retries: 0, testInfo.retry and Testing Library look-alikes", () => {
      const output = runBiomeLint("no-retries-pw.spec.tsx");
      expect(output).not.toContain("Flaky-test crutch");
    });
  });

  describe("vitest-mock-at-module-scope", () => {
    it("reports vi.mock() inside describe, hooks, tests, functions, branches and await (8 diagnostics)", () => {
      const output = runBiomeLint("nested-mock.test.ts");
      expect(output.match(MOCK_MESSAGE)).toHaveLength(8);
    });

    it("allows top-level vi.mock(), vi.doMock(), vi.hoisted() and non-Vitest .mock() calls", () => {
      const output = runBiomeLint("top-level-mock.test.ts");
      expect(output).not.toContain("vi.mock() is hoisted");
    });
  });
});
