# log-redaction

[English](./README.md) | **한국어**

[![PyPI version](https://img.shields.io/pypi/v/log-redaction.svg)](https://pypi.org/project/log-redaction/)
[![License: MITNC-1.0](https://img.shields.io/badge/license-MITNC--1.0-blue)](./LICENSE)

Python 로그에 섞인 자격증명을 마스킹합니다. structlog 이벤트, 표준 라이브러리 로그 레코드, 예외 트레이스백을 모두 덮습니다. 코어는 의존성이 없습니다.

## 기능

- **문자열 리댁션** - `redact_text`가 URL, 폼 바디, 예외 메시지에 섞인 자격증명을 마스킹합니다
- **structlog 프로세서** - `redact_processor`가 이벤트 딕셔너리의 민감 키와 중첩 문자열을 마스킹합니다
- **stdlib 포매터** - `RedactingFormatter`가 트레이스백을 포함해 최종 포맷 결과를 리댁션합니다
- **한 번에 설치** - `install_log_redaction`이 모든 root 핸들러의 포매터를 교체합니다
- **Litestar 플러그인** - `LogRedactionPlugin`이 애플리케이션 시작 시 위 설정을 연결합니다

## 설치

```bash
uv add log-redaction
# 선택 통합
uv add "log-redaction[structlog]"
uv add "log-redaction[litestar]"
```

Python 3.12 이상이 필요합니다.

## 마스킹 대상

파라미터 이름을 두 종류로 나눠 마스킹합니다.

| 종류 | 위치 | 기본 이름 |
|------|------|-----------|
| 비밀 이름 | 어디서든: `access_token=abc` | `access_token`, `refresh_token`, `id_token`, `client_secret`, `fb_exchange_token`, `th_exchange_token`, `revoke_token`, `input_token`, `api_key`, `apikey`, `authorization`, `password`, `secret`, `token`, `AWSAccessKeyId`, `X-Goog-Signature`, `X-Amz-Signature`, `X-Amz-Credential` |
| 쿼리 한정 이름 | `?` 또는 `&` 뒤에서만: `?code=abc` | `code`, `auth`, `key`, `session`, `sig`, `signature`, `search` |

쿼리 한정 이름은 평범한 로그 줄에서 그대로 남습니다. 그래서 `code=502`, `key=contents.brief.system` 같은 진단 정보를 잃지 않습니다. Slack incoming webhook URL은 항상 마스킹합니다.

structlog 프로세서는 민감 키의 값도 마스킹합니다. 민감 키는 비밀 이름에 `password_hash`, `webhook`, `webhook_url`, `bearer`, `credential`, `credentials`, `private_key`, `system_token`을 더한 것입니다. 대소문자는 구분하지 않습니다.

## 사용법

### 문자열

```python
from log_redaction import redact_text

redact_text("GET https://graph.example.com/me?access_token=abc&fields=id")
# 'GET https://graph.example.com/me?access_token=***REDACTED***&fields=id'

redact_text("upstream failed code=502")
# 'upstream failed code=502'
```

### structlog

프로세서를 렌더러 바로 앞에 둡니다.

```python
import structlog
from log_redaction import redact_processor

structlog.configure(
    processors=[
        structlog.stdlib.add_log_level,
        structlog.processors.TimeStamper(fmt="iso"),
        redact_processor,
        structlog.processors.JSONRenderer(),
    ],
)
```

### 표준 라이브러리 logging

`logging.basicConfig` 다음에 `install_log_redaction`을 호출합니다. 각 root 핸들러의 포맷 문자열과 날짜 포맷은 유지됩니다.

```python
import logging
from log_redaction import install_log_redaction

logging.basicConfig(format="%(levelname)s %(message)s", level=logging.INFO)
install_log_redaction()
```

포매터를 직접 붙이려면 `RedactingFormatter`를 씁니다. 인자는 `logging.Formatter`와 같습니다.

```python
from log_redaction import RedactingFormatter

handler.setFormatter(RedactingFormatter("%(asctime)s %(message)s"))
```

### Litestar

```python
from litestar import Litestar
from log_redaction.litestar import LogRedactionPlugin

app = Litestar(route_handlers=[...], plugins=[LogRedactionPlugin()])
```

플러그인은 structlog 렌더러(체인의 마지막 프로세서) 바로 앞에 프로세서를 넣습니다. 이미 들어 있으면 넣지 않습니다. 이어서 모든 root 핸들러에 `RedactingFormatter`를 설치합니다. 이 작업은 앱을 만들 때 한 번 실행되어 시작 전에 남긴 로그도 가리고, 시작 시 다시 실행되어 Litestar 기본 `LoggingConfig`가 설치하는 `QueueHandler`도 덮습니다. 두 단계 모두 멱등입니다. structlog와 stdlib logging은 앱을 만들기 전에 설정해 두세요. 그보다 먼저 남는 로그도 가리려면 설정 직후 `plugin.apply()`를 호출하세요. structlog가 설치되어 있지 않으면 포매터만 설치합니다.

### 이름 목록 바꾸기

`Redactor`는 이름 목록을 키워드 인자로 받습니다. 각 인자는 해당 기본 목록을 대체합니다.

```python
from log_redaction import DEFAULT_QUERY_SECRET_NAMES, RedactingFormatter, Redactor
from log_redaction.litestar import LogRedactionPlugin

redactor = Redactor(
    query_secret_names=(*DEFAULT_QUERY_SECRET_NAMES, "phone"),
)

redactor.redact_text("/users?phone=01000000000")  # 문자열
redactor  # structlog 프로세서
RedactingFormatter("%(message)s", redactor=redactor)  # stdlib 포매터
LogRedactionPlugin(redactor)  # Litestar 플러그인
```

| 인자 | 기본값 | 의미 |
|------|--------|------|
| `secret_names` | `DEFAULT_SECRET_NAMES` | 어디서든 마스킹 |
| `query_secret_names` | `DEFAULT_QUERY_SECRET_NAMES` | `?` 또는 `&` 뒤에서만 마스킹 |
| `sensitive_keys` | `DEFAULT_SENSITIVE_KEYS` | `secret_names`에 더해 마스킹할 structlog 키 |

`install_log_redaction(redactor)`도 redactor를 받습니다.

## API

| 이름 | 설명 |
|------|------|
| `MASK` | 대체 문자열 `***REDACTED***` |
| `redact_text(value)` | 문자열의 자격증명 마스킹 |
| `redact_processor(logger, method_name, event_dict)` | structlog 프로세서 |
| `RedactingFormatter(..., redactor=None)` | 출력을 리댁션하는 `logging.Formatter` |
| `install_log_redaction(redactor=None)` | 모든 root 핸들러의 포매터 교체 |
| `Redactor(*, secret_names, query_secret_names, sensitive_keys)` | 목록을 바꾼 리댁션. 인스턴스가 곧 structlog 프로세서 |
| `log_redaction.litestar.LogRedactionPlugin(redactor=None)` | Litestar `InitPlugin` |

## 라이선스

MIT + NO CLAUDE License (MITNC-1.0). See [LICENSE](./LICENSE).
