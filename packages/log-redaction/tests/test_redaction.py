"""Redaction regression tests (2026-07-20 security review).

These pin the shape of lines that actually reached production logs. Even if
the root fixes (Bearer headers, POST bodies) are reverted, no credential may
remain in the logs.
"""

from __future__ import annotations

import logging
import sys

import pytest

from log_redaction import (
    MASK,
    RedactingFormatter,
    redact_processor,
    redact_text,
)

# Synthetic sentinel, not a real Threads token (real tokens are 180+ chars).
_TOKEN = "FAKE-SENTINEL-not-a-real-threads-token-0002"


@pytest.mark.parametrize(
    "line",
    [
        # The exact line httpx logged at INFO
        f'HTTP Request: GET https://graph.threads.net/v1.0/me?fields=id&access_token={_TOKEN} "HTTP/1.1 200 OK"',
        # Long-lived exchange that also carried the app secret
        f"HTTP Request: GET https://graph.threads.net/access_token?grant_type=th_exchange_token&client_secret=APPSECRET&access_token={_TOKEN}",
        # httpx.HTTPStatusError.__str__ embeds the URL
        f"Client error '400 Bad Request' for url 'https://graph.threads.net/v1.0/me?access_token={_TOKEN}'",
        # Instagram / Facebook
        f"HTTP Request: GET https://graph.instagram.com/me?fields=id,username&access_token={_TOKEN}",
        f"HTTP Request: GET https://graph.facebook.com/v18.0/me/accounts?access_token={_TOKEN}",
    ],
)
def test_credentials_never_survive_redaction(line: str) -> None:
    out = redact_text(line)
    assert _TOKEN not in out
    assert "APPSECRET" not in out
    assert MASK in out


def test_slack_webhook_url_is_redacted() -> None:
    out = redact_text(
        "HTTP Request: POST https://hooks.slack.com/services/T01/B02/zzSECRETzz"
    )
    assert "zzSECRETzz" not in out
    assert MASK in out


@pytest.mark.parametrize(
    "benign",
    [
        "status_code=400 error_code=rate_limited",
        "job_id=abc retry_count=2 prompt_keys=threads.reply,threads.topic",
        '{"event": "job_failed", "status_code": 400, "kind": "contents.publish"}',
    ],
)
def test_benign_fields_are_not_over_redacted(benign: str) -> None:
    """Harmless fields stay intact so debugging value is not lost."""
    assert redact_text(benign) == benign


def test_structlog_processor_masks_keys_and_nested_strings() -> None:
    out = redact_processor(
        logging.getLogger("t"),
        "info",
        {
            "event": "threads_call",
            "access_token": _TOKEN,
            "url": f"https://graph.threads.net/v1.0/me?access_token={_TOKEN}",
            "nested": {"client_secret": "APPSECRET", "kind": "publish"},
            "kind": "publish",
        },
    )
    assert out["access_token"] == MASK
    assert _TOKEN not in str(out["url"])
    assert out["nested"]["client_secret"] == MASK
    # Harmless fields are kept
    assert out["kind"] == "publish"
    assert out["nested"]["kind"] == "publish"


def test_formatter_redacts_exception_traceback() -> None:
    """Traceback path, which a structlog processor cannot reach."""
    try:
        raise RuntimeError(
            f"upstream failed: https://graph.threads.net/v1.0/me?access_token={_TOKEN}"
        )
    except RuntimeError:
        record = logging.LogRecord(
            name="t",
            level=logging.ERROR,
            pathname=__file__,
            lineno=1,
            msg="boom",
            args=(),
            exc_info=sys.exc_info(),
        )

    formatted = RedactingFormatter("%(message)s").format(record)
    assert _TOKEN not in formatted
    assert MASK in formatted


def test_httpx_style_lazy_args_are_redacted() -> None:
    """httpx passes the URL as a lazy %s argument; redact after formatting."""
    record = logging.LogRecord(
        name="httpx",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg='HTTP Request: %s %s "%s"',
        args=(
            "GET",
            f"https://graph.threads.net/v1.0/me?access_token={_TOKEN}",
            "HTTP/1.1 200 OK",
        ),
        exc_info=None,
    )
    formatted = RedactingFormatter("%(message)s").format(record)
    assert _TOKEN not in formatted
    assert MASK in formatted


# ---------------------------------------------------------------------------
# Over-redaction guard (observability)
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "line",
    [
        # These names are credentials only as query parameters. In an ordinary
        # log line they are diagnostics, and hiding them would erase the
        # identifiers needed to correlate an incident.
        "threads api failed code=502 retry=2",
        "prompt activate key=contents.brief.system service=contents",
        "error_code=rate_limited status_code=429",
        "session=warm pool=8",
        "sig=v2 handler=threads_posts_sync",
    ],
)
def test_diagnostic_fields_survive_redaction(line: str) -> None:
    assert redact_text(line) == line


@pytest.mark.parametrize(
    ("line", "leaked"),
    [
        # The same names are credentials in query-string position.
        ("https://x.test/cb?code=AQDxSECRETcode", "AQDxSECRETcode"),
        ("https://places.test/media?maxWidth=800&key=AIzaSyLIVEKEY", "AIzaSyLIVEKEY"),
        ("https://blob.test/f.png?sv=2021&sig=abc%2Bdef", "abc%2Bdef"),
    ],
)
def test_query_position_still_masks_ambiguous_names(line: str, leaked: str) -> None:
    out = redact_text(line)
    assert leaked not in out
    assert MASK in out


def test_structlog_keeps_diagnostic_fields_but_masks_credentials() -> None:
    out = redact_processor(
        logging.getLogger("t"),
        "info",
        {
            "event": "prompt.activate",
            "key": "contents.brief.system",  # Prompt-registry usage shape
            "code": 502,
            "access_token": _TOKEN,
            "api_key": "sk-live-x",
        },
    )
    assert out["key"] == "contents.brief.system"
    assert out["code"] == 502
    assert out["access_token"] == MASK
    assert out["api_key"] == MASK
