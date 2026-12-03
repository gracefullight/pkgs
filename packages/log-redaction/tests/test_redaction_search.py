"""Patient lookup values must not escape through URL access/error logging."""

import logging

import pytest

from log_redaction import (
    MASK,
    RedactingFormatter,
    redact_processor,
    redact_text,
)


@pytest.mark.parametrize(
    "query",
    (
        "search=01000000000",
        "SEARCH=%2B82%2010-0000-0000",
        "search=%ED%99%98%EC%9E%90%20Test",
    ),
)
def test_search_query_value_is_redacted_without_hiding_other_query_params(
    query: str,
) -> None:
    url = f"/v1/medi24/tenants/test/conversations?{query}&limit=20"
    key = query.split("=", 1)[0]
    assert redact_text(url) == (
        f"/v1/medi24/tenants/test/conversations?{key}={MASK}&limit=20"
    )


def test_repeated_search_after_another_query_is_redacted() -> None:
    assert redact_text("/inbox?status=open&search=01000000000&search=Test") == (
        f"/inbox?status=open&search={MASK}&search={MASK}"
    )


def test_access_formatter_redacts_search_after_interpolating_arguments() -> None:
    record = logging.LogRecord(
        "uvicorn.access",
        logging.INFO,
        "test",
        1,
        "GET %s HTTP/1.1 200",
        ("/inbox?limit=20&search=01000000000",),
        None,
    )
    assert RedactingFormatter("%(message)s").format(record) == (
        f"GET /inbox?limit=20&search={MASK} HTTP/1.1 200"
    )


def test_structured_error_url_is_redacted_without_hiding_diagnostic_fields() -> None:
    event = {
        "event": "lookup failed",
        "details": {"url": "/inbox?search=Test&status=open"},
        "search": "diagnostic-key",
        "code": 502,
    }
    assert redact_processor(logging.getLogger(__name__), "info", event) == {
        **event,
        "details": {"url": f"/inbox?search={MASK}&status=open"},
    }
    assert redact_text("search=diagnostic-key code=502") == (
        "search=diagnostic-key code=502"
    )
