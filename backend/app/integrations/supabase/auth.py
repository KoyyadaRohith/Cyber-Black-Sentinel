"""Supabase Auth JWT verification (JWKS, HS256 secret, or /auth/v1/user verification)."""

from typing import Optional
import httpx
import jwt
from jwt import PyJWKClient
from flask import current_app

from app.integrations.supabase.client import get_supabase_config


def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    clients = current_app.extensions.setdefault("jwks_clients", {})
    if jwks_url not in clients:
        clients[jwks_url] = PyJWKClient(jwks_url, timeout=10)
    return clients[jwks_url]


def verify_supabase_access_token(token: str) -> str:
    """Verify a Supabase-issued Bearer access token and return user_id (sub).

    Never performs unverified decoding. Supports:
    1. Asymmetric JWKS verification when SUPABASE_JWKS_URL is an https://... endpoint.
    2. Symmetric HS256 verification when SUPABASE_JWT_SECRET is configured.
    3. Live Supabase Auth verification via GET {SUPABASE_URL}/auth/v1/user.
    """
    cfg = get_supabase_config()

    # 1. JWKS (asymmetric ES256 / RS256)
    if cfg.jwks_url.startswith("https://"):
        jwk_client = _get_jwks_client(cfg.jwks_url)
        signing_key = jwk_client.get_signing_key_from_jwt(token)
        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256", "RS256"],
            options={"verify_aud": False, "require": ["sub", "exp"]},
        )
        sub = payload.get("sub")
        if not sub:
            raise jwt.InvalidTokenError("Token missing subject claim.")
        return str(sub)

    # 2. Shared JWT secret (HS256)
    if cfg.jwt_secret:
        payload = jwt.decode(
            token,
            cfg.jwt_secret,
            algorithms=["HS256"],
            options={"verify_aud": False, "require": ["sub", "exp"]},
        )
        sub = payload.get("sub")
        if not sub:
            raise jwt.InvalidTokenError("Token missing subject claim.")
        return str(sub)

    # 3. Live Supabase Auth /auth/v1/user verification (requires URL + publishable/anon key)
    if cfg.is_configured:
        resp = httpx.get(
            f"{cfg.url}/auth/v1/user",
            headers={
                "apikey": cfg.public_key,
                "Authorization": f"Bearer {token}",
            },
            timeout=10.0,
        )
        if resp.status_code == 401:
            raise jwt.InvalidTokenError("Supabase Auth rejected access token.")
        resp.raise_for_status()
        user_data = resp.json()
        user_id: Optional[str] = user_data.get("id")
        if not user_id:
            raise jwt.InvalidTokenError("Supabase Auth response missing user id.")
        return str(user_id)

    raise ValueError(
        "Supabase authentication verifier is not configured "
        "(missing SUPABASE_URL/SUPABASE_PUBLISHABLE_KEY, SUPABASE_JWKS_URL, or SUPABASE_JWT_SECRET)."
    )
