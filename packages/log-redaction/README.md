# log-redaction

**English** | [한국어](./README.ko.md)

[![PyPI version](https://img.shields.io/pypi/v/log-redaction.svg)](https://pypi.org/project/log-redaction/)
[![License: MITNC-1.0](https://img.shields.io/badge/license-MITNC--1.0-blue)](./LICENSE)

Mask credentials in Python logs. It covers structlog events, standard-library log records and exception tracebacks. The core has no dependencies.

## Features

- **Text redaction** - `redact_text` masks credentials in URLs, form bodies and exception messages
- **structlog processor** - `redact_processor` masks sensitive keys and nested strings in the event dict
- **stdlib formatter** - `RedactingFormatter` redacts the final formatted line, traceback included
- **One-call install** - `install_log_redaction` swaps the formatter on every root handler
- **Litestar plugin** - `LogRedactionPlugin` wires all of this in at application startup

## Installation

```bash
uv add log-redaction
# Optional integrations
uv add "log-redaction[structlog]"
uv add "log-redaction[litestar]"
```

Requires Python 3.12 or newer.

## What gets masked

Two kinds of parameter names are masked.

| Kind | Where | Default names |
|------|-------|---------------|
| Secret names | Anywhere: `access_token=abc` | `access_token`, `refresh_token`, `id_token`, `client_secret`, `fb_exchange_token`, `th_exchange_token`, `revoke_token`, `input_token`, `api_key`, `apikey`, `authorization`, `password`, `secret`, `token`, `AWSAccessKeyId`, `X-Goog-Signature`, `X-Amz-Signature`, `X-Amz-Credential` |
| Query-only names | Only after `?` or `&`: `?code=abc` | `code`, `auth`, `key`, `session`, `sig`, `signature`, `search` |

Query-only names stay readable in ordinary log lines, so `code=502` or `key=contents.brief.system` keep their diagnostic value. Slack incoming webhook URLs are always masked.

The structlog processor also masks the values of sensitive keys. These are the secret names plus `password_hash`, `webhook`, `webhook_url`, `bearer`, `credential`, `credentials`, `private_key` and `system_token`. Matching is case-insensitive.

## Usage

### Text

```python
from log_redaction import redact_text

redact_text("GET https://graph.example.com/me?access_token=abc&fields=id")
# 'GET https://graph.example.com/me?access_token=***REDACTED***&fields=id'

redact_text("upstream failed code=502")
# 'upstream failed code=502'
```

### structlog

Put the processor immediately before the renderer.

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

### Standard library logging

Call `install_log_redaction` after `logging.basicConfig`. It keeps each root handler's format string and date format.

```python
import logging
from log_redaction import install_log_redaction

logging.basicConfig(format="%(levelname)s %(message)s", level=logging.INFO)
install_log_redaction()
```

To attach the formatter yourself, use `RedactingFormatter`. It takes the same arguments as `logging.Formatter`.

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

The plugin inserts the processor before the structlog renderer (the last processor in the chain), unless it is already there. It then installs `RedactingFormatter` on every root handler. It does this when the app is built, so records logged before startup are masked, and again at startup, so the `QueueHandler` that Litestar's default `LoggingConfig` installs is covered too. Both steps are idempotent. Configure structlog and stdlib logging before building the app, or call `plugin.apply()` right after configuring them to mask records logged even earlier. Without structlog installed, only the formatter is installed.

### Custom name lists

`Redactor` takes the name lists as keyword arguments. Each argument replaces its default list.

```python
from log_redaction import DEFAULT_QUERY_SECRET_NAMES, RedactingFormatter, Redactor
from log_redaction.litestar import LogRedactionPlugin

redactor = Redactor(
    query_secret_names=(*DEFAULT_QUERY_SECRET_NAMES, "phone"),
)

redactor.redact_text("/users?phone=01000000000")  # text
redactor  # structlog processor
RedactingFormatter("%(message)s", redactor=redactor)  # stdlib formatter
LogRedactionPlugin(redactor)  # Litestar plugin
```

| Argument | Default | Meaning |
|----------|---------|---------|
| `secret_names` | `DEFAULT_SECRET_NAMES` | Masked anywhere |
| `query_secret_names` | `DEFAULT_QUERY_SECRET_NAMES` | Masked only after `?` or `&` |
| `sensitive_keys` | `DEFAULT_SENSITIVE_KEYS` | Extra structlog keys to mask, on top of `secret_names` |

`install_log_redaction(redactor)` accepts a redactor as well.

## API

| Name | Description |
|------|-------------|
| `MASK` | Replacement string, `***REDACTED***` |
| `redact_text(value)` | Mask credentials in a string |
| `redact_processor(logger, method_name, event_dict)` | structlog processor |
| `RedactingFormatter(..., redactor=None)` | `logging.Formatter` that redacts its output |
| `install_log_redaction(redactor=None)` | Replace the formatter on every root handler |
| `Redactor(*, secret_names, query_secret_names, sensitive_keys)` | Redaction with custom lists; the instance is a structlog processor |
| `log_redaction.litestar.LogRedactionPlugin(redactor=None)` | Litestar `InitPlugin` |

## License

MIT + NO CLAUDE License (MITNC-1.0). See [LICENSE](./LICENSE).
