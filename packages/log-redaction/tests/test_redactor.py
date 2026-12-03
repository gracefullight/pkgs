"""Custom name lists replace the defaults."""

from __future__ import annotations

import logging

from log_redaction import MASK, RedactingFormatter, Redactor


def test_custom_lists_replace_defaults() -> None:
    redactor = Redactor(
        secret_names=("session_id",),
        query_secret_names=("phone",),
        sensitive_keys=("ssn",),
    )

    assert redactor.redact_text("session_id=abc access_token=xyz") == (
        f"session_id={MASK} access_token=xyz"
    )
    assert redactor.redact_text("/users?phone=010&code=1 phone=010") == (
        f"/users?phone={MASK}&code=1 phone=010"
    )
    assert redactor(None, "info", {"ssn": "1", "session_id": "2", "token": "3"}) == {
        "ssn": MASK,
        "session_id": MASK,
        "token": "3",
    }


def test_empty_lists_disable_name_matching() -> None:
    redactor = Redactor(secret_names=(), query_secret_names=(), sensitive_keys=())

    assert redactor.redact_text("/cb?code=1&token=2 password=3") == (
        "/cb?code=1&token=2 password=3"
    )


def test_formatter_uses_given_redactor() -> None:
    record = logging.LogRecord(
        "t", logging.INFO, "t", 1, "/users?phone=010", None, None
    )
    formatter = RedactingFormatter(
        "%(message)s", redactor=Redactor(query_secret_names=("phone",))
    )

    assert formatter.format(record) == f"/users?phone={MASK}"
