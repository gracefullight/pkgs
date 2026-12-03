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

    It inserts the redaction processor immediately before the structlog
    renderer (the last processor in the chain), unless it is already there,
    and installs ``RedactingFormatter`` on every root logging handler. This
    runs twice: when the app is built, so records logged before startup are
    masked, and again on startup, so it also covers root handlers that
    Litestar's ``LoggingConfig`` installs while the app is built (the
    ``QueueHandler`` of the default config). Both steps are idempotent.
    Configure structlog and stdlib logging before building the app, or call
    ``apply()`` to install redaction earlier.

    Args:
        redactor: Redactor with custom name lists. Defaults to the built-in
            lists.
    """

    def __init__(self, redactor: Redactor | None = None) -> None:
        self._redactor = redactor

    def apply(self) -> None:
        """Apply redaction now.

        Call it right after configuring structlog and ``logging`` when records
        emitted before the app is built must be masked too. It is idempotent,
        so the same instance can still be passed to ``Litestar(plugins=...)``.
        """
        processor: Any = self._redactor or redact_processor
        _insert_before_renderer(processor)
        install_log_redaction(self._redactor)

    @override
    def on_app_init(self, app_config: AppConfig) -> AppConfig:
        # Litestar runs ``LoggingConfig.configure()`` (dictConfig) after the
        # init plugins, which can replace the root handlers. Apply now for
        # records logged before startup, and again on startup for the
        # handlers dictConfig created.
        self.apply()
        app_config.on_startup.append(self.apply)
        return app_config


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
