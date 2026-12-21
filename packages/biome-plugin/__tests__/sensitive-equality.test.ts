import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Sensitive Equality (SNUTS.js / TestSmellDetectorJs): sensitive-equality.grit.
const rulesDir = resolve(import.meta.dirname, "../rules");
const biomePath = createRequire(import.meta.url).resolve("@biomejs/biome/bin/biome");
let tempDir: string;

beforeAll(() => {
  tempDir = mkdtempSync(join(tmpdir(), "biome-plugin-sensitive-equality-"));

  cpSync(rulesDir, join(tempDir, "rules"), { recursive: true });

  writeFileSync(
    join(tempDir, "biome.json"),
    JSON.stringify({
      $schema: "https://biomejs.dev/schemas/2.5.15/schema.json",
      plugins: ["./rules/sensitive-equality.grit"],
      linter: {
        rules: {
          recommended: false,
        },
      },
    }),
  );

  writeFileSync(
    join(tempDir, "sensitive.test.ts"),
    `import { describe, expect, it } from "vitest";

describe("order", () => {
  it("actual string form with toBe", () => { expect(order.toString()).toBe("Order(1)"); });
  it("actual string form with toEqual", () => { expect(user.toString()).toEqual("User alice"); });
  it("actual string form with toStrictEqual", () => { expect(date.toString()).toStrictEqual(expected); });
  it("actual string form with toContain", () => { expect(error.toString()).toContain("boom"); });
  it("actual string form with toMatch", () => { expect(money.toString()).toMatch(/5\\.00/); });
  it("negated", () => { expect(order.toString()).not.toBe(""); });
  it("matcher side", () => { expect(label).toBe(order.toString()); });
  it("matcher side negated", () => { expect(label).not.toEqual(other.toString()); });
  it("chained receiver", () => { expect(result.items[0].toString()).toBe("1"); });
});
`,
  );

  writeFileSync(
    join(tempDir, "not-sensitive.test.ts"),
    `import { describe, expect, it } from "vitest";

describe("formatting", () => {
  it("String()", () => { expect(String(order)).toBe("Order(1)"); });
  it("template literal", () => { expect(\`\${order}\`).toBe("Order(1)"); });
  it("radix", () => { expect(n.toString(16)).toBe("ff"); });
  it("explicit encoding", () => { expect(buf.toString("utf8")).toBe("hello"); });
  it("toString as input", () => { expect(parse(id.toString())).toBe(5); });
  it("iso date", () => { expect(date.toISOString()).toBe("2026-01-01T00:00:00.000Z"); });
  it("other matcher", () => { expect(order.toString()).toHaveLength(8); });
  it("value compare", () => { expect(order).toEqual({ id: 1 }); });
  it("Money#toString formats cents", () => { expect(money.toString()).toBe("$5.00"); });
  it("toString title in template", () => { expect(money.toString()).toBe("$5.00"); });
});
describe("Money.toString", () => {
  it("formats", () => { expect(money.toString()).toBe("$5.00"); });
});
it("playwright lookalike", async () => {
  await expect(page.getByRole("button", { name: "Pay" })).toHaveText("Pay");
  expect(screen.getByText("Pay").textContent).toBe("Pay");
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

const MESSAGE = /Test smell \(sensitive equality\): this assertion compares a toString\(\) result/g;

describe("sensitive-equality", () => {
  it("warns on toString() on either side of toBe/toEqual/toStrictEqual/toContain/toMatch (9 diagnostics)", () => {
    const output = runBiomeLint("sensitive.test.ts");
    expect(output.match(MESSAGE)).toHaveLength(9);
  });

  it("allows String(), template literals, toString(arg), toString() as input, and toString titles", () => {
    const output = runBiomeLint("not-sensitive.test.ts");
    expect(output).not.toContain("sensitive equality");
  });
});
