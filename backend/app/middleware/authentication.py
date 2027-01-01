"""Supabase Bearer JWT authentication middleware."""

from functools import wraps
from typing import Callable
import jwt
from flask import g, request

from app.integrations.supabase.auth import verify_supabase_access_token
from app.utils.responses import error_response


def verify_supabase_token(token: str) -> str:
    """Verify Supabase JWT via configured JWKS, HS256 secret, or Auth API."""
    return verify_supabase_access_token(token)


def require_auth(fn: Callable) -> Callable:
    """Protect Flask routes with mandatory Bearer JWT verification."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return error_response(
                "Authentication required. Provide a valid Bearer token.",
                status_code=401,
                error_code="AUTH_MISSING",
            )
        token = auth_header.split(" ", 1)[1].strip()
        if not token:
            return error_response(
                "Empty Bearer token.",
                status_code=401,
                error_code="AUTH_INVALID",
            )
        try:
            user_id = verify_supabase_token(token)
        except jwt.ExpiredSignatureError:
            return error_response(
                "Authentication token has expired.",
                status_code=401,
                error_code="AUTH_EXPIRED",
            )
        except jwt.InvalidTokenError:
            return error_response(
                "Invalid authentication token.",
                status_code=401,
                error_code="AUTH_INVALID",
            )
        except ValueError as exc:
            return error_response(
                str(exc),
                status_code=503,
                error_code="AUTH_NOT_CONFIGURED",
            )

        g.current_user_id = user_id
        g.current_access_token = token
        return fn(*args, **kwargs)

    return wrapper
