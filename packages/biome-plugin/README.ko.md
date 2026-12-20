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

이 플러그인들은 테스트 파일에 한정해서 적용하세요(`**/*.test.*`, `**/*.spec.*`, `**/__tests__/**`, `tests/**`, `e2e/**` — 사용법 스니펫 참고). `sleepy-test`(warning)를 제외하고 모두 error로 보고합니다.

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
