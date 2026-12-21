# @gracefullight/biome-plugin

코드 품질을 위한 Biome GritQL 플러그인.

## 설치

```bash
bun add -D @gracefullight/biome-plugin
```

## 사용법

`biome.json`에 추가:

```json
{
  "plugins": [
    "node_modules/@gracefullight/biome-plugin/rules/no-relative-imports.grit"
  ]
}
```

### 테스트 규칙 프리셋 (Biome 2.6.9 이상)

패키지에 바로 쓸 수 있는 테스트 설정 `presets/test-rules.json`이 들어 있습니다. 패키지 이름으로 확장합니다:

```json
{
  "extends": ["@gracefullight/biome-plugin/test-rules"]
}
```

긴 형태인 `"@gracefullight/biome-plugin/presets/test-rules.json"`과 `"./node_modules/@gracefullight/biome-plugin/presets/test-rules.json"`도 같은 파일을 불러옵니다. 모노레포에서는 하위 `biome.json`(`"root": false`)에서도 같은 `extends` 줄을 쓸 수 있습니다. Biome이 위쪽 디렉터리의 가장 가까운 `node_modules`에서 패키지를 찾습니다.

프리셋 내용:

- 테스트 스멜 플러그인 10개(`no-empty-test`, `no-assertion`, `tautological-expect`, `self-compare-expect`, `conditional-only-expect`, `empty-catch`, `expect-without-matcher`, `sleepy-test`, `standalone-expect`, `unawaited-async-expect`)를 등록하고, 각각 `**/*.test.*`, `**/*.spec.*`, `**/__tests__/**`, `tests/**`, `e2e/**`에만 적용합니다.
- 같은 파일에 대해 `overrides` 블록으로 Biome 내장 테스트 규칙을 켭니다: `suspicious`의 `noFocusedTests`, `noSkippedTests`, `noIdenticalTestTitle`, `noDuplicateTestHooks`, `noMisplacedAssertion`, `noConditionalExpect`, `useExpect`, `style`의 `useTestHooksOnTop`, `useTestHooksInOrder`, `nursery`의 `noFloatingPromises`, `noReturnInTest`, `useExpectToHaveLength`, `useExpectToContain`, `useExpectToHaveBeenCalled`, `useExpectToHaveBeenCalledTimes`(모두 `error`), `useValidTestTitle`(`warn`).
- 불안정 테스트·Vitest 플러그인 `no-test-retries`, `vitest-mock-at-module-scope`를 같은 범위로 등록하고, 같은 파일에 Biome의 Playwright 규칙을 켭니다: `suspicious`의 `noPlaywrightPagePause`, `noPlaywrightForceOption`, `noPlaywrightWaitForTimeout`, `noPlaywrightNetworkidle`, `noPlaywrightWaitForNavigation`, `nursery`의 `noPlaywrightUnsafeReferences`, `correctness`의 `noPlaywrightMissingAwait`(모두 `error`). Playwright 규칙은 Playwright 호출(`page.*`, locator, web-first `expect`)만 보므로 Vitest와 Testing Library 코드에는 영향이 없습니다. 예외가 하나 있습니다. Vitest 브라우저 모드에서 `await` 없이 쓴 `expect(page.getByText(...)).toBeVisible()`도 `noPlaywrightMissingAwait`가 보고합니다. 이 경우 `await expect.element(...)`로 쓰세요.
- `sensitive-equality` 플러그인(`warn`)을 같은 범위로 등록합니다.
- `no-console-in-test` 플러그인(`error`)을 같은 범위로 등록합니다.

나머지 Playwright 규칙은 켜지 않았습니다. `usePlaywrightValidDescribeCallback`은 Vitest가 지원하는 `describe("...", async () => {})`도 보고하고, `noPlaywrightElementHandle`, `noPlaywrightEval`, `noPlaywrightWaitForSelector`, `noPlaywrightNthMethods`, `noPlaywrightUselessAwait`는 스타일 취향에 가까운 규칙입니다. 필요하면 직접 `overrides`에서 켜세요.

`beforeEach` / `beforeAll` / `afterEach` / `afterAll` 안의 단언(Verify In Setup)은 `noMisplacedAssertion`이 이미 보고합니다. 이 규칙은 `expect.extend()`, `expect.addSnapshotSerializer()`, `expect.addEqualityTesters()`는 보고하지 않지만, 훅 안의 `vi.waitFor(() => expect(...))`, `expect.poll()`, `expect.hasAssertions()`는 보고합니다. Playwright `test.beforeEach()` 훅 안은 보지 않으므로, 준비 상태를 기다리는 `await expect(locator).toBeVisible()`은 그대로 쓸 수 있습니다. 테스트에 남은 콘솔 출력(Transcripting Test)은 Biome의 `noConsole` 대신 `no-console-in-test` 플러그인이 보고합니다. `noConsole`은 `expect(console.error).toHaveBeenCalled()`, `vi.mocked(console.info)` 같은 콘솔 spy도 보고하고, `allow` 옵션은 메서드 단위로만 예외를 둘 수 있기 때문입니다.

`no-focused-tests`는 넣지 않았습니다. 내장 `noFocusedTests`가 `.only`, `fit`, `fdescribe`를 이미 잡고 자동 수정도 제공하기 때문입니다. `no-relative-imports`도 넣지 않았습니다. 테스트 규칙이 아니고 프로젝트의 경로 별칭에 따라 달라지기 때문입니다. 필요하면 직접 `plugins`에 추가하세요.

요구 사항:

- **Biome 2.6.9 이상.** 각 플러그인 항목은 `"resolutionKind": "config"`(Biome 2.6에서 추가)를 써서 `../rules/*.grit` 경로를 프로젝트가 아니라 `node_modules` 안의 프리셋 파일 위치에서 찾습니다. `noReturnInTest`와 `useExpectToHaveLength`는 2.6.9에서 처음 들어왔습니다. 이전 버전은 `Found an unknown key` 설정 오류를 내고 멈춥니다(2.5.x는 `resolutionKind`를 거부합니다).
- `includes` glob은 프리셋을 확장하는 `biome.json` 위치를 기준으로 해석됩니다. 직접 쓴 glob과 같습니다.
- nursery 규칙은 이후 Biome 릴리스에서 이름이 바뀌거나 다른 그룹으로 옮겨질 수 있습니다. 업그레이드 후 Biome이 알 수 없는 규칙이라고 하면 이 패키지를 업데이트하세요.

확장한 뒤에도 설정을 바꿀 수 있습니다. 예를 들어 한 프로젝트에서 규칙 하나를 끄려면:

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

### 개별 규칙

Biome 2.6.9 이전 버전을 쓰거나 규칙을 골라 쓰려면 플러그인을 직접 나열합니다. 파일 범위 항목(`{ "path", "includes" }`)은 Biome 2.5.15 이상이 필요합니다.

테스트 스멜 플러그인은 테스트 파일에 한정하고, **git push 훅**(예: [hk](https://github.com/jdx/hk))에서 강제하는 것을 권장합니다. CI가 아닙니다:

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
    }
  ]
}
```

## hk로 강제하기 (push 훅)

푸시마다 Biome(및 이 플러그인들)이 실행되는 `hk.pkl` 예시입니다. 새로운 검사는 GitHub CI가 아니라 push 훅에 넣습니다:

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

같은 `["biome"]` 스텝을 `pre-commit`에도 쓸 수 있습니다(`hooks { ["pre-commit"] { fix = false; steps = linters } }`). 플러그인은 Biome이 실행될 때만 보고합니다.

## 규칙

### no-relative-imports

상대 경로 import(`./`, `../`)를 금지합니다. `tsconfig.json`의 path alias를 사용하세요.

지원 항목:

- 정적 import: `import { foo } from "./utils"`
- 타입 import: `import type { Foo } from "./types"`
- 동적 import: `import("./lazy")` (warning)
- Re-export: `export { foo } from "./utils"`
- 타입 re-export: `export type { Foo } from "./types"`
- Barrel export: `export * from "./all"`
- Namespace export: `export * as ns from "./namespace"`

```typescript
// ❌ 에러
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

## Test Smells

이 플러그인들은 테스트 파일에 한정해서 적용하세요(`**/*.test.*`, `**/*.spec.*`, `**/__tests__/**`, `tests/**`, `e2e/**` — 사용법 스니펫 참고). `sleepy-test`와 `sensitive-equality`(warning)를 제외하고 모두 error로 보고합니다.

### no-focused-tests

`it.only`, `test.only`, `describe.only`, `fit`, `fdescribe`를 탐지합니다. 포커스된 실행은 나머지 테스트를 조용히 건너뛰므로, 전체 스위트가 거의 실행되지 않았는데도 초록불이 켜집니다.

### no-empty-test

본문이 비어 있는 테스트(`it("todo", () => {})`, 주석만 있는 본문)를 탐지합니다. `it` / `test` / `.concurrent` / `.each` 대상입니다. 의도된 플레이스홀더는 `it.todo("...")`를 사용하세요.

### no-assertion

본문에 `expect()`, `assert()`, `expectTypeOf()`, `expect.*`, `assert.*`, 또는 `expect*` / `assert*` / `verify*` 형태의 헬퍼 호출이 없는 테스트를 탐지합니다. "예외만 안 나면 통과" 테스트는 제목에 명시하세요: `smoke`, `does not throw`, `doesn't throw`, `without throwing`, `never throws`가 포함된 제목은 허용됩니다.

### tautological-expect

테스트 대상 코드가 만든 값이 아닌 리터럴끼리 비교하는 단언을 탐지합니다: `expect(true).toBe(true)`, `expect(1).toBeTruthy()`, `expect(null).toBeNull()` (`.not` 형태 포함).

### self-compare-expect

`expect(x).toBe(x)`처럼 값과 자기 자신을 비교하는 단언을 탐지합니다(`toEqual`, `toStrictEqual`, `toMatchObject` 포함). `expect(f(a)).toEqual(f(a))` 같은 두 번의 호출은 결정론 검사이므로 허용됩니다.

### conditional-only-expect

테스트 안의 모든 `expect()`가 조건문, 반복문, 또는 `catch` 블록 안에서만 실행되어 거짓 분기나 빈 컬렉션에서 단언 없이 통과할 수 있는 경우를 탐지합니다. 무조건 실행되는 단언이 함께 있거나 `if`/`else` 양쪽 모두에서 단언하거나, 배열 리터럴을 순회하거나(`for (const x of [1, 2])`), `expect.hasAssertions()` / `expect.assertions(n)`을 호출한 경우는 허용됩니다.

### empty-catch

테스트에서 실패를 삼켜 버리는 빈 `catch` 블록(`catch (err) {}`, `catch {}`, 주석만 있는 `catch`)을 탐지합니다. `expect(...).toThrow()` / `.rejects`를 사용하거나 잡은 에러를 단언하세요.

### expect-without-matcher

`expect(x);`나 호출되지 않은 matcher 프로퍼티(`expect(x).toBeTruthy;`)처럼 아무것도 단언하지 않는 구문을 탐지합니다.

### sleepy-test

0이 아닌 숫자 리터럴 지연을 사용하는 `setTimeout(cb, delay)` 호출에 warning을 보고합니다. 가짜 타이머(`vi.useFakeTimers()`)나 이벤트 대기를 사용하세요(`setTimeout(cb, 0)`은 허용됩니다).

### standalone-expect

`describe()` 본문 바로 아래나 모듈 최상단에 놓인 `expect()`를 탐지합니다. 테스트가 아니라 수집 시점에 실행되므로 어떤 테스트에서도 보고되지 않습니다.

### unawaited-async-expect

`await`, `return`, 변수 저장(가짜 타이머 패턴에서 나중에 `await`하기 위한 저장) 없이 호출된 `expect(...).resolves.*` / `expect(...).rejects.*` 비동기 단언을 탐지합니다.

### sensitive-equality

인자 없는 `.toString()` 결과를 비교하는 단언에 warning을 보고합니다(`severity="warn"`). `toBe`, `toEqual`, `toStrictEqual`, `toContain`, `toMatch`의 어느 쪽에 있어도 대상이고 `.not` 형태도 포함합니다(Sensitive Equality, SNUTS.js / TestSmellDetectorJs). 기본 문자열 형태는 필드, 로케일, 시간대가 바뀌면 달라지므로 동작이 그대로여도 테스트가 깨집니다. 값이나 필요한 필드를 비교하거나 `toISOString()`, `url.href`, `buf.toString("utf8")`, `n.toString(16)`처럼 형식을 명시하세요. 이 스멜은 `toString()`으로 정의되므로 `String(x)`와 템플릿 리터럴은 보고하지 않습니다. 인자가 있는 `toString()`, 입력값을 만드는 `toString()`(`expect(parse(id.toString()))`), 제목에 `toString`이 들어간 테스트와 스위트(일부러 `toString`을 테스트하는 경우)도 보고하지 않습니다.

```typescript
// ⚠️ Warning
expect(order.toString()).toBe("Order(1)");
expect(label).toBe(order.toString());

// ✅ OK
expect(order).toEqual({ id: 1 });
expect(date.toISOString()).toBe("2026-01-01T00:00:00.000Z");
```

### no-console-in-test

테스트 안의 콘솔 출력 메서드 호출을 보고합니다(Transcripting Test, SNUTS.js / TestSmellDetectorJs). 대상은 `console`, `globalThis.console`, `window.console`의 `log`, `info`, `debug`, `warn`, `error`, `trace`, `table`, `dir`, `dirxml`, `group`, `groupCollapsed`, `count`, `timeLog`, `timeEnd`, `assert` 호출이고 `console["log"](...)`, `console?.log(...)` 형태도 포함합니다. 테스트에 남은 출력은 아무것도 단언하지 않고 실행 로그 속에 실제 실패를 묻어 버립니다. 실제 호출만 보고합니다. 호출 없는 참조는 보고하지 않습니다: `vi.spyOn(console, "error")`, `expect(console.error).toHaveBeenCalled()`, `vi.mocked(console.info)`, `console.error = vi.fn()`, 콜백으로 넘긴 `console.log`, `console.log.bind(console)`, `const { error } = console` 같은 구조 분해. 아무것도 출력하지 않는 메서드(`time`, `groupEnd`, `countReset`)와 다른 객체(`logger.log(...)`)도 보고하지 않습니다.

```typescript
// ❌ Error
console.log(result);

// ✅ OK
const spy = vi.spyOn(console, "error").mockImplementation(() => {});
run();
expect(spy).toHaveBeenCalledWith("boom");
```

로거를 테스트하느라 일부러 출력하는 파일은 첫 줄에 주석을 달아 그 파일에서만 규칙을 끕니다(한 줄만 끌 때는 `// biome-ignore lint/plugin/no-console-in-test: <이유>`):

```typescript
// biome-ignore-all lint/plugin/no-console-in-test: this file tests the console logger
```

## 불안정 테스트·Vitest 규칙

두 규칙 모두 테스트 규칙 프리셋에 들어 있고 error로 보고합니다. 테스트 스멜 플러그인처럼 테스트 파일에 한정해서 적용하세요.

### no-test-retries

테스트 파일 안에 적은 재시도 설정을 보고합니다(SonarJS S5973, `stable-tests`). 대상은 `it` / `test` / `describe` / `suite`의 Vitest `{ retry: n }` 옵션(`.only`, `.skip`, `.concurrent`, `.sequential`, `.each`, `.for`, `.skipIf`, `.runIf`와 예전 세 번째 인자 형태 포함), Playwright `test.describe.configure({ retries: n })`, `jest.retryTimes(n)`입니다. 두 번째 시도에서 통과한 테스트에도 경쟁 조건은 그대로 남아 있습니다. `retry: 0` / `retries: 0`, `testInfo.retry` 읽기, `vitest.config.*` / `playwright.config.*`의 재시도 설정은 보고하지 않습니다.

```typescript
// ❌ Error
it("loads", { retry: 3 }, async () => { expect(await load()).toBe(4); });
test.describe.configure({ retries: 2 });

// ✅ OK
it("loads", async () => { expect(await load()).toBe(4); });
test.describe.configure({ mode: "serial" });
```

### vitest-mock-at-module-scope

최상위 문장이 아닌 곳의 `vi.mock()` / `vitest.mock()`을 보고합니다(SonarJS S9169). `describe`, `it`, 훅, 함수, 분기, 반복문 안에 있거나 식으로 쓴 경우(`await vi.mock(...)`)가 대상입니다. Vitest는 `vi.mock()`을 모든 import 위로 끌어올리므로, 안쪽에 쓴 호출도 모든 테스트보다 먼저 한 번만 실행되고 테스트별 mock이나 런타임 값을 쓸 수 없습니다. 쓴 자리에서 실행되어야 하는 mock은 `vi.doMock()`을 쓰세요. `vi.doMock()`, `vi.hoisted()`, 다른 객체의 `.mock()` 호출은 보고하지 않습니다.

```typescript
// ❌ Error
beforeEach(() => { vi.mock("./api"); });

// ✅ OK
vi.mock("./api");
beforeEach(() => { vi.doMock("./api", () => ({ load: vi.fn() })); });
```

### Biome 내장 규칙으로 대신하는 SonarJS 규칙

프리셋은 플러그인을 따로 만들지 않고 다음 내장 규칙을 켭니다:

- S8959(`no-debug-commands-in-ui-tests`): `noPlaywrightPagePause`가 `page.pause()`를 보고합니다. `debugger` 문은 Biome 권장 규칙 `noDebugger`가 보고합니다.
- S8783(`no-forced-browser-interaction`): `noPlaywrightForceOption`이 `click`, `check`, `fill`, `hover` 같은 Playwright 동작의 `{ force: true }`를 보고합니다.
- S2925(`no-fixed-wait-in-tests`): `noPlaywrightWaitForTimeout`이 `page.waitForTimeout(n)`을 보고합니다. `setTimeout` 대기는 `sleepy-test`가 이미 warning으로 보고합니다.

## 선택형 정책 규칙

이 규칙들은 일반적인 모범 사례가 아니라 **프로젝트 정책**을 강제합니다. 운영체제의 `prefers-reduced-motion` 설정 대신 명시적인 제품 설정(예: 사용자의 `disableMotion` 설정)으로 모션을 제어하기로 정한 프로젝트에서만 사용하세요. 어떤 프리셋에도 포함되지 않으므로 직접 등록해야 합니다.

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

최소 Biome 버전: 위 설정 기준 **2.5.5**. Biome 2.0–2.2는 CSS 규칙을 컴파일하지 못합니다(CSS 노드 이름을 인식하지 못함). 2.3–2.4에서는 플러그인의 `{ "path", "includes" }` 형식이 동작하지 않아 문자열 경로로 등록할 때만 실행됩니다. `@custom-media`는 2.5.5부터 파싱됩니다. JS 규칙은 Biome 2 플러그인 지원만 있으면 됩니다.

### no-reduced-motion

JavaScript, TypeScript, JSX에서 OS 모션 감소 설정에 따른 분기를 보고합니다(모두 error).

- `prefers-reduced-motion`, `motion-reduce:`, `motion-safe:`가 들어간 문자열 리터럴, JSX 속성 문자열, 템플릿 리터럴(대소문자 무시). 예: Tailwind 클래스, `matchMedia("(prefers-reduced-motion: reduce)")`
- `useReducedMotion(...)` 호출
- JSX `reducedMotion` prop (예: `<MotionConfig reducedMotion="user">`)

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

스타일시트에서 같은 분기를 보고합니다(모두 error). `**/*.css`로 범위를 지정하세요.

보고 대상:

- 모든 형태의 `prefers-reduced-motion` 미디어 기능(`(prefers-reduced-motion: reduce)`, `(prefers-reduced-motion: no-preference)`, 값 없는 `(prefers-reduced-motion)`). `@media` 안에서 `and`/`,`로 결합하거나 `not`으로 부정한 경우도 포함합니다.
- `@custom-media`(Biome 2.5.5 이상), `@import ... (prefers-reduced-motion ...)`, CSS `if(media(prefers-reduced-motion ...))` 안의 같은 기능
- `motion-reduce:` 또는 `motion-safe:` 후보가 있는 Tailwind `@apply` (`hover:motion-safe:...`처럼 겹친 경우 포함)
- Tailwind `@variant motion-reduce` / `@variant motion-safe` 블록
- Tailwind `@custom-variant motion-reduce` / `@custom-variant motion-safe` 재정의

Tailwind 형태는 `css.parser.tailwindDirectives: true`가 필요합니다. 이 설정이 없으면 Biome이 해당 at-rule을 파싱 오류로 보고하고 플러그인은 이를 볼 수 없습니다. 미디어 기능 형태는 설정과 관계없이 보고됩니다.

보고하지 않는 것: 관련 없는 미디어 기능(`min-width`, `prefers-color-scheme`, `prefers-reduced-transparency`), `.motion-reduce` 같은 일반 클래스 선택자, 다른 Tailwind variant, `content: "prefers-reduced-motion"` 같은 문자열 값.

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

## 제한사항

GritQL 플러그인은 패턴 매칭만 수행합니다. 이 규칙은 **모든** 상대 경로 import를 표시하며, `tsconfig.json`의 path alias 존재 여부를 동적으로 확인할 수 없습니다.

## 후원

이 프로젝트가 도움이 되셨다면 커피 한 잔 부탁드립니다!

<a href="https://www.buymeacoffee.com/gracefullight" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" style="height: 60px !important;width: 217px !important;" ></a>

또는 스타를 눌러주세요:

```bash
gh api --method PUT /user/starred/gracefullight/pkgs
```

## 라이선스

MIT + NO CLAUDE License (MITNC-1.0). See [LICENSE](./LICENSE).
