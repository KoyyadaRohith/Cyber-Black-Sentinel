"""Centralized Flask error handlers."""

import logging
from flask import Flask
from werkzeug.exceptions import HTTPException, RequestEntityTooLarge

from app.utils.responses import error_response

logger = logging.getLogger(__name__)


def register_error_handlers(app: Flask) -> None:
    """Register global JSON error handlers without leaking stack traces."""

    @app.errorhandler(RequestEntityTooLarge)
    def handle_file_too_large(_err):
        max_mb = app.config.get("MAX_UPLOAD_MB", 25)
        return error_response(
            f"Uploaded file exceeds maximum allowed size of {max_mb} MB.",
            status_code=413,
            error_code="FILE_TOO_LARGE",
        )

    @app.errorhandler(HTTPException)
    def handle_http_exception(err: HTTPException):
        return error_response(
            err.description or "HTTP error",
            status_code=err.code or 400,
            error_code=f"HTTP_{err.code or 400}",
        )

    @app.errorhandler(Exception)
    def handle_unexpected_error(err: Exception):
        logger.exception("Unhandled backend exception: %s", type(err).__name__)
        return error_response(
            "An internal server error occurred.",
            status_code=500,
            error_code="INTERNAL_ERROR",
        )
