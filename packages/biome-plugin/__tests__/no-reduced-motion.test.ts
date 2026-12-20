import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const rulesDir = resolve(import.meta.dirname, "../rules");
const biomePath = createRequire(import.meta.url).resolve("@biomejs/biome/bin/biome");
let tempDir: string;

const GATING = "OS prefers-reduced-motion gating";
const HOOK = "useReducedMotion() is forbidden";
const PROP = "reducedMotion prop is forbidden";
const VARIANT = "OS prefers-reduced-motion gating (@variant motion-reduce/motion-safe)";
const CUSTOM_VARIANT = "Redefining the motion-reduce/motion-safe variant is forbidden";

// One file per form, so each assertion pins down exactly what is reported.
const offendingFiles: Record<string, { source: string; message: string; count: number }> = {
  "js-string.ts": {
    source: `export const query = window.matchMedia("(prefers-reduced-motion: reduce)");\n`,
    message: GATING,
    count: 1,
  },
  "js-class-string.ts": {
    source: `export const cls = "transition motion-safe:duration-300";\nexport const other = 'animate-spin MOTION-REDUCE:animate-none';\n`,
    message: GATING,
    count: 2,
  },
  "jsx-string.tsx": {
    source: `export const el = <div className="motion-reduce:animate-none motion-safe:animate-spin" />;\n`,
    message: GATING,
    count: 1,
  },
  "js-template.tsx": {
    source: `export const a = (on: boolean) => \`animate-spin \${on ? "x" : "y"} motion-reduce:animate-none\`;
export const b = \`
  motion-safe:animate-bounce
\`;
`,
    message: GATING,
    count: 2,
  },
  "js-hook.tsx": {
    source: `import { useReducedMotion } from "motion/react";
export function Box() { const reduce = useReducedMotion(); return reduce; }
`,
    message: HOOK,
    count: 1,
  },
  "jsx-prop.tsx": {
    source: `import { MotionConfig } from "motion/react";
export const a = <MotionConfig reducedMotion="user"><span /></MotionConfig>;
export const b = <MotionConfig reducedMotion><span /></MotionConfig>;
`,
    message: PROP,
    count: 2,
  },
  "media-reduce.css": {
    source: `@media (prefers-reduced-motion: reduce) { .a { animation: none; } }\n`,
    message: GATING,
    count: 1,
  },
  "media-no-preference.css": {
    source: `@media (prefers-reduced-motion: no-preference) { .a { transition: all 1s; } }\n`,
    message: GATING,
    count: 1,
  },
  "media-boolean.css": {
    source: `@media (prefers-reduced-motion) { .a { animation: none; } }\n`,
    message: GATING,
    count: 1,
  },
  "media-combined.css": {
    source: `@media screen and (min-width: 600px) and (prefers-reduced-motion: reduce) { .a { animation: none; } }
@media (prefers-reduced-motion:reduce), print { .b { animation: none; } }
@media (PREFERS-REDUCED-MOTION: REDUCE) { .c { animation: none; } }
`,
    message: GATING,
    count: 3,
  },
  "media-not.css": {
    source: `@media not (prefers-reduced-motion: reduce) { .a { animation: spin 1s; } }
@media not all and (prefers-reduced-motion) { .b { animation: spin 1s; } }
`,
    message: GATING,
    count: 2,
  },
  "custom-media.css": {
    source: `@custom-media --reduced (prefers-reduced-motion: reduce);\n`,
    message: GATING,
    count: 1,
  },
  "import-media.css": {
    source: `@import url("motion.css") screen and (prefers-reduced-motion: no-preference);\n`,
    message: GATING,
    count: 1,
  },
  "css-if.css": {
    source: `.a { animation-duration: if(media(prefers-reduced-motion: reduce): 0s; else: 1s); }\n`,
    message: GATING,
    count: 1,
  },
  "tw-apply.css": {
    source: `.a { @apply motion-reduce:animate-none motion-safe:animate-spin; }
.b { @apply hover:motion-safe:animate-spin; }
`,
    message: GATING,
    count: 2,
  },
  "tw-variant.css": {
    source: `@variant motion-reduce { .a { animation: none; } }
.b { @variant motion-safe { animation: spin 1s; } }
`,
    message: VARIANT,
    count: 2,
  },
  "tw-custom-variant.css": {
    source: `@custom-variant motion-reduce (&:where([data-motion="off"] *));\n`,
    message: CUSTOM_VARIANT,
    count: 1,
  },
};

const allowedFiles: Record<string, string> = {
  "allowed.tsx": `import { MotionConfig } from "motion/react";
export function Card({ disableMotion }: { disableMotion: boolean }) {
  return <div className={disableMotion ? "animate-none" : "animate-spin"} data-motion={disableMotion ? "off" : "on"} />;
}
export const config = <MotionConfig transition={{ duration: 0.2 }}><span /></MotionConfig>;
export const wide = window.matchMedia("(min-width: 600px)");
export const banner = "motion-reduce-banner";
export const label = <Foo reducedMotionLabel="x" />;
`,
  "allowed.css": `@media (min-width: 600px) { .a { animation: spin 1s; } }
@media (prefers-color-scheme: dark) { .b { color: white; } }
@media (prefers-reduced-transparency: reduce) { .c { opacity: 1; } }
[data-motion="off"] .d { animation: none; }
.e { @apply animate-spin hover:opacity-50; }
.f { @apply motion-reduce-banner; }
@variant dark { .g { color: white; } }
@custom-variant theme-dark (&:where(.dark *));
@custom-variant calm (&:where(.motion-reduce *));
.h { content: "prefers-reduced-motion"; }
`,
};

beforeAll(() => {
  tempDir = mkdtempSync(join(tmpdir(), "biome-plugin-no-reduced-motion-"));

  cpSync(rulesDir, join(tempDir, "rules"), { recursive: true });

  writeFileSync(
    join(tempDir, "biome.json"),
    JSON.stringify({
      $schema: "https://biomejs.dev/schemas/2.5.15/schema.json",
      plugins: [
        "./rules/no-reduced-motion.grit",
        { path: "./rules/no-reduced-motion-css.grit", includes: ["**/*.css"] },
      ],
      css: { parser: { tailwindDirectives: true } },
      linter: {
        rules: {
          correctness: {
            noUnusedImports: "off",
            noUnusedVariables: "off",
            noInvalidPositionAtImportRule: "off",
          },
        },
      },
    }),
  );

  for (const [name, { source }] of Object.entries(offendingFiles)) {
    writeFileSync(join(tempDir, name), source);
  }
  for (const [name, source] of Object.entries(allowedFiles)) {
    writeFileSync(join(tempDir, name), source);
  }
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

function pluginDiagnostics(output: string): number {
  return output.match(/^\S+:\d+:\d+ plugin\b/gm)?.length ?? 0;
}

describe("no-reduced-motion", () => {
  for (const [name, { message, count }] of Object.entries(offendingFiles)) {
    it(`reports ${name} (${count} diagnostic${count === 1 ? "" : "s"})`, () => {
      const output = runBiomeLint(name);
      expect(output).toContain(message);
      expect(output).not.toContain("parse ━");
      expect(pluginDiagnostics(output)).toBe(count);
    });
  }

  it("does not report a product disableMotion toggle or unrelated JS/JSX", () => {
    const output = runBiomeLint("allowed.tsx");
    expect(pluginDiagnostics(output)).toBe(0);
  });

  it("does not report unrelated media queries, Tailwind variants or class names", () => {
    const output = runBiomeLint("allowed.css");
    expect(output).not.toContain("parse ━");
    expect(pluginDiagnostics(output)).toBe(0);
  });
});
