"""LogRedactionPlugin wires redaction in at application startup."""

from __future__ import annotations

import io
import logging
import logging.handlers
import sys
from collections.abc import Iterator

import pytest
import structlog
from litestar import Litestar
from litestar.logging.config import LoggingConfig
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

    # Redaction is applied as soon as the app is built.
    assert structlog.get_config()["processors"][-2:] == [redact_processor, renderer]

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


def test_apply_masks_logs_before_app_and_startup_is_idempotent(
    root_stream: io.StringIO,
) -> None:
    renderer = structlog.processors.JSONRenderer()
    structlog.configure(processors=[structlog.processors.add_log_level, renderer])
    plugin = LogRedactionPlugin()

    # Applied at import time, before any Litestar app exists.
    plugin.apply()
    plugin.apply()

    processors = structlog.get_config()["processors"]
    assert processors[-2:] == [redact_processor, renderer]
    assert processors.count(redact_processor) == 1
    handler = logging.getLogger().handlers[0]
    assert isinstance(handler.formatter, RedactingFormatter)
    logging.getLogger("boot").warning("GET /cb?access_token=early")

    # The same instance is then passed to the app; startup changes nothing.
    app = Litestar(plugins=[plugin], logging_config=None)
    with TestClient(app):
        assert structlog.get_config()["processors"] == processors
        logging.getLogger("httpx").warning("GET /cb?access_token=late")

    assert root_stream.getvalue() == f"WARNING GET /cb?access_token={MASK}\n" * 2


def test_record_logged_before_startup_is_masked(root_stream: io.StringIO) -> None:
    structlog.configure(processors=[structlog.processors.JSONRenderer()])
    app = Litestar(plugins=[LogRedactionPlugin()], logging_config=None)

    # Logged after the app is built but before it starts.
    logging.getLogger("boot").warning("GET /cb?access_token=early")
    handler = logging.getLogger().handlers[0]
    formatter = handler.formatter
    assert isinstance(formatter, RedactingFormatter)

    with TestClient(app):
        # Startup re-applies without wrapping the formatter again.
        assert handler.formatter is formatter
        assert structlog.get_config()["processors"].count(redact_processor) == 1
        logging.getLogger("httpx").warning("GET /cb?access_token=late")

    assert root_stream.getvalue() == f"WARNING GET /cb?access_token={MASK}\n" * 2


@pytest.mark.skipif(
    sys.version_info < (3, 12), reason="dictConfig QueueHandler needs Python 3.12+"
)
def test_record_logged_through_default_queue_handler_is_masked(
    root_stream: io.StringIO,
) -> None:
    root = logging.getLogger()
    litestar_logger = logging.getLogger("litestar")
    saved = (root.level, litestar_logger.handlers[:], litestar_logger.propagate)
    structlog.configure(processors=[structlog.processors.JSONRenderer()])

    # The default LoggingConfig runs dictConfig while the app is built and
    # replaces the root handlers with a QueueHandler.
    app = Litestar(plugins=[LogRedactionPlugin()], logging_config=LoggingConfig())
    queue_handler = root.handlers[0]
    assert isinstance(queue_handler, logging.handlers.QueueHandler)
    listener = queue_handler.listener
    assert listener is not None
    stream = io.StringIO()
    console = listener.handlers[0]
    assert isinstance(console, logging.StreamHandler)
    console.setStream(stream)
    try:
        with TestClient(app):
            assert isinstance(queue_handler.formatter, RedactingFormatter)
            logging.getLogger("httpx").warning("GET /cb?access_token=abc")
    finally:
        # Drain the queue so the record reaches the console handler.
        listener.stop()
        root.setLevel(saved[0])
        litestar_logger.handlers = saved[1]
        litestar_logger.propagate = saved[2]

    output = stream.getvalue()
    assert f"GET /cb?access_token={MASK}" in output
    assert "access_token=abc" not in output
