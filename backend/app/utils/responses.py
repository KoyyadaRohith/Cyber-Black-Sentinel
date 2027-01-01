"""Standardized JSON API response helpers."""

from typing import Any, Dict, Optional, Tuple
from flask import jsonify


def success_response(
    data: Any = None,
    message: str = "Operation completed successfully",
    status_code: int = 200,
    pagination: Optional[Dict[str, Any]] = None,
) -> Tuple[Any, int]:
    """Return a consistent JSON success envelope."""
    payload: Dict[str, Any] = {
        "status": "success",
        "message": message,
        "data": data,
    }
    if pagination is not None:
        payload["pagination"] = pagination
    return jsonify(payload), status_code


def error_response(
    message: str,
    status_code: int = 400,
    error_code: str = "BAD_REQUEST",
    details: Any = None,
) -> Tuple[Any, int]:
    """Return a consistent JSON error envelope without exposing secrets or stack traces."""
    payload: Dict[str, Any] = {
        "status": "error",
        "message": message,
        "error_code": error_code,
        "data": None,
    }
    if details is not None:
        payload["details"] = details
    return jsonify(payload), status_code
