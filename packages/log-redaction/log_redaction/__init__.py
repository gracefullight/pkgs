"""Redact credentials in structured and standard-library logs."""

from __future__ import annotations

import logging
import re
from collections.abc import Iterable, Mapping
from typing import Any, Literal, override

MASK = "***REDACTED***"

# Parameter names fall into two groups.
#
# Names that identify a credential on their own. They are masked wherever
# they appear.
DEFAULT_SECRET_NAMES: tuple[str, ...] = (
    # OAuth / Meta Graph
    "access_token",
    "refresh_token",
    "id_token",
    "client_secret",
    "fb_exchange_token",
    "th_exchange_token",
    "revoke_token",
    "input_token",
    # Generic
    "api_key",
    "apikey",
    "authorization",
    "password",
    "secret",
    "token",
    # Signed URLs (Azure SAS / AWS / GCS)
    "AWSAccessKeyId",
    "X-Goog-Signature",
    "X-Amz-Signature",
    "X-Amz-Credential",
)

# Names that are credentials only in query-string position.
#
# As URL parameters, ``code``/``key``/``sig`` carry an OAuth authorization
# code, an API key or a SAS signature. In an ordinary log line they are
# diagnostic fields (``code=502``, ``key=contents.brief.system``). Masking by
# name alone would erase the identifiers needed to correlate an incident, so
# these names are masked only after ``?`` or ``&``.
DEFAULT_QUERY_SECRET_NAMES: tuple[str, ...] = (
    "code",
    "auth",
    "key",
    "session",
    "sig",
    "signature",
    # Search URLs can carry names and phone numbers.
    "search",
)

# Extra structlog ``event_dict`` keys to mask, on top of the secret names.
#
# Query-only names are deliberately absent: here they are structured log
# fields, not URL parameters, and they carry diagnostic information.
DEFAULT_SENSITIVE_KEYS: tuple[str, ...] = (
    "password_hash",
    "webhook",
    "webhook_url",
    "bearer",
    "credential",
    "credentials",
    "private_key",
    "system_token",
)

# End a value only at characters that act as delimiters in URLs and logs.
_VALUE = r"([^&\s\"'<>|\\}\]]+)"

# A Slack incoming webhook URL is itself the credential.
_SLACK_WEBHOOK_RE = re.compile(
    r"(https://hooks\.slack\.com/services/)\S+",
    re.IGNORECASE,
)

_MAX_DEPTH = 6


def _names_alternation(names: tuple[str, ...]) -> str:
    """Sort longest first so ``api_key`` wins over ``key``."""
    return "|".join(re.escape(n) for n in sorted(names, key=len, reverse=True))


class Redactor:
    """Mask credentials using configurable name lists.

    Every argument defaults to the built-in list, so ``Redactor()`` behaves
    exactly like the module-level helpers.

    Args:
        secret_names: Parameter names masked wherever they appear.
        query_secret_names: Parameter names masked only after ``?`` or ``&``.
        sensitive_keys: Extra structlog keys whose values are masked. The
            secret names are always masked as keys too.
    """

    def __init__(
        self,
        *,
        secret_names: Iterable[str] = DEFAULT_SECRET_NAMES,
        query_secret_names: Iterable[str] = DEFAULT_QUERY_SECRET_NAMES,
        sensitive_keys: Iterable[str] = DEFAULT_SENSITIVE_KEYS,
    ) -> None:
        secret = tuple(secret_names)
        query = tuple(query_secret_names)
        # ``(?<![A-Za-z0-9_-])`` stops ``api_key=`` from partially matching
        # as ``key=``.
        self._secret_param_re = (
            re.compile(
                r"(?<![A-Za-z0-9_-])("
                + _names_alternation(secret)
                + r")="
                + _VALUE,
                re.IGNORECASE,
            )
            if secret
            else None
        )
        # Query position only: capture the delimiter (``?``/``&``) and keep it.
        self._query_secret_re = (
            re.compile(
                r"([?&])(" + _names_alternation(query) + r")=" + _VALUE,
                re.IGNORECASE,
            )
            if query
            else None
        )
        self._sensitive_keys = frozenset(name.lower() for name in secret) | frozenset(
            key.lower() for key in sensitive_keys
        )

    def redact_text(self, value: str) -> str:
        """Mask credentials embedded in a string.

        Covers URL query strings (``?access_token=abc``), form-encoded bodies
        and URLs inside exception messages. Returns the input unchanged when
        it holds no credential.
        """
        if not value:
            return value
        redacted = value
        if self._secret_param_re is not None:
            redacted = self._secret_param_re.sub(rf"\1={MASK}", redacted)
        if self._query_secret_re is not None:
            # Keep the delimiter (``?code=`` becomes ``?code=***``).
            redacted = self._query_secret_re.sub(rf"\1\2={MASK}", redacted)
        return _SLACK_WEBHOOK_RE.sub(rf"\1{MASK}", redacted)

    def _is_sensitive_key(self, key: object) -> bool:
        return isinstance(key, str) and key.lower() in self._sensitive_keys

    def _redact_value(self, value: object, *, depth: int = 0) -> object:
        """Walk dicts and lists, masking sensitive keys and redacting strings."""
        if depth > _MAX_DEPTH:  # Guard against cycles and huge structures.
            return value
        if isinstance(value, str):
            return self.redact_text(value)
        if isinstance(value, dict):
            return {
                k: (
                    MASK
                    if self._is_sensitive_key(k)
                    else self._redact_value(v, depth=depth + 1)
                )
                for k, v in value.items()
            }
        if isinstance(value, list):
            return [self._redact_value(item, depth=depth + 1) for item in value]
        if isinstance(value, tuple):
            # A namedtuple cannot be rebuilt with type(value)(list), so it
            # becomes a plain tuple.
            return tuple(self._redact_value(item, depth=depth + 1) for item in value)
        return value

    def __call__(
        self,
        logger: Any,
        method_name: str,
        event_dict: Mapping[str, Any],
    ) -> dict[str, Any]:
        """structlog processor that redacts ``event_dict`` before rendering.

        Place it immediately before the final renderer in the processor chain.
        """
        return {
            k: MASK if self._is_sensitive_key(k) else self._redact_value(v)
            for k, v in event_dict.items()
        }


_DEFAULT_REDACTOR = Redactor()


def redact_text(value: str) -> str:
    """Mask credentials embedded in a string, using the default lists."""
    return _DEFAULT_REDACTOR.redact_text(value)


def redact_processor(
    logger: Any,
    method_name: str,
    event_dict: Mapping[str, Any],
) -> dict[str, Any]:
    """structlog processor using the default lists.

    Place it immediately before the final renderer in the processor chain.
    """
    return _DEFAULT_REDACTOR(logger, method_name, event_dict)


class RedactingFormatter(logging.Formatter):
    """Formatter that redacts the final string, message and traceback alike.

    Attached to a handler, it covers stdlib loggers (httpx and others),
    third-party libraries and exception tracebacks, which a structlog
    processor alone cannot reach.
    """

    def __init__(
        self,
        fmt: str | None = None,
        datefmt: str | None = None,
        style: Literal["%", "{", "$"] = "%",
        validate: bool = True,
        *,
        defaults: Mapping[str, Any] | None = None,
        redactor: Redactor | None = None,
    ) -> None:
        super().__init__(fmt, datefmt, style, validate, defaults=defaults)
        self._redactor = redactor or _DEFAULT_REDACTOR

    @property
    def redactor(self) -> Redactor:
        """Redactor this formatter applies."""
        return self._redactor

    @override
    def format(self, record: logging.LogRecord) -> str:
        return self._redactor.redact_text(super().format(record))


def install_log_redaction(redactor: Redactor | None = None) -> None:
    """Replace the formatter of every root handler with a redacting one.

    Call it **after** ``logging.basicConfig``. It is idempotent: a handler
    that already has a ``RedactingFormatter`` with the same redactor is left
    as it is.
    """
    target = redactor or _DEFAULT_REDACTOR
    for handler in logging.getLogger().handlers:
        existing = handler.formatter
        if isinstance(existing, RedactingFormatter) and existing.redactor is target:
            continue
        handler.setFormatter(
            RedactingFormatter(
                fmt=getattr(existing, "_fmt", None) or "%(message)s",
                datefmt=getattr(existing, "datefmt", None),
                redactor=redactor,
            )
        )


__all__ = [
    "DEFAULT_QUERY_SECRET_NAMES",
    "DEFAULT_SECRET_NAMES",
    "DEFAULT_SENSITIVE_KEYS",
    "MASK",
    "RedactingFormatter",
    "Redactor",
    "install_log_redaction",
    "redact_processor",
    "redact_text",
]
