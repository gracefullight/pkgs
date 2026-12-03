"""LogRedactionPlugin wires redaction in at application startup."""

from __future__ import annotations

import io
import logging
from collections.abc import Iterator

import pytest
import structlog
from litestar import Litestar
from litestar.testing import TestClient

from log_redaction import MASK, RedactingFormatter, Redactor, redact_processor
from log_redaction.litestar import LogRedactionPlugin


@pytest.fixture
def root_stream() -> Iterator[io.StringIO]:
    root = logging.getLogger()
    saved = root.handlers[:]
    stream = io.StringIO()
    handler = logging.StreamHandler(stream)
    handler.setFormatter(logging.Formatter("%(levelname)s %(message)s"))
    root.handlers = [handler]
    try:
        yield stream
    finally:
        root.handlers = saved
        structlog.reset_defaults()


def test_plugin_inserts_processor_and_installs_formatter(
    root_stream: io.StringIO,
) -> None:
    renderer = structlog.processors.JSONRenderer()
    structlog.configure(processors=[structlog.processors.add_log_level, renderer])
    # logging_config=None keeps Litestar from replacing the root handlers.
    app = Litestar(plugins=[LogRedactionPlugin()], logging_config=None)

    # Nothing changes until the app starts.
    assert redact_processor not in structlog.get_config()["processors"]

    with TestClient(app):
        processors = structlog.get_config()["processors"]
        assert processors[-2:] == [redact_processor, renderer]

        handler = logging.getLogger().handlers[0]
        assert isinstance(handler.formatter, RedactingFormatter)
        logging.getLogger("httpx").warning("GET /cb?access_token=abc")

    assert root_stream.getvalue() == f"WARNING GET /cb?access_token={MASK}\n"


def test_plugin_does_not_insert_processor_twice(root_stream: io.StringIO) -> None:
    renderer = structlog.processors.JSONRenderer()
    structlog.configure(processors=[redact_processor, renderer])

    app = Litestar(plugins=[LogRedactionPlugin()], logging_config=None)

    with TestClient(app):
        assert structlog.get_config()["processors"] == [redact_processor, renderer]


def test_plugin_uses_given_redactor(root_stream: io.StringIO) -> None:
    renderer = structlog.processors.JSONRenderer()
    structlog.configure(processors=[renderer])
    redactor = Redactor(query_secret_names=("phone",))

    app = Litestar(plugins=[LogRedactionPlugin(redactor)], logging_config=None)

    with TestClient(app):
        assert structlog.get_config()["processors"] == [redactor, renderer]
        logging.getLogger("app").warning("/users?phone=010")

    assert root_stream.getvalue() == f"WARNING /users?phone={MASK}\n"
