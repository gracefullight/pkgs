"""Litestar plugin that wires log redaction in at application startup.

Requires the ``litestar`` extra. structlog is optional: when it is not
installed, only the stdlib formatter is installed.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, override

from litestar.plugins import InitPlugin

from log_redaction import Redactor, install_log_redaction, redact_processor

if TYPE_CHECKING:
    from litestar.config.app import AppConfig


class LogRedactionPlugin(InitPlugin):
    """Install log redaction when the application starts.

    On startup it inserts the redaction processor immediately before the
    structlog renderer (the last processor in the chain), unless it is
    already there, and installs ``RedactingFormatter`` on every root logging
    handler. Configure structlog and stdlib logging before the app starts.

    Args:
        redactor: Redactor with custom name lists. Defaults to the built-in
            lists.
    """

    def __init__(self, redactor: Redactor | None = None) -> None:
        self._redactor = redactor

    @override
    def on_app_init(self, app_config: AppConfig) -> AppConfig:
        app_config.on_startup.append(self._install)
        return app_config

    def _install(self) -> None:
        processor: Any = self._redactor or redact_processor
        _insert_before_renderer(processor)
        install_log_redaction(self._redactor)


def _insert_before_renderer(processor: Any) -> None:
    try:
        import structlog
    except ImportError:
        return

    processors = list(structlog.get_config()["processors"])
    if processor in processors:
        return
    processors.insert(max(len(processors) - 1, 0), processor)
    structlog.configure(processors=processors)


__all__ = ["LogRedactionPlugin"]
