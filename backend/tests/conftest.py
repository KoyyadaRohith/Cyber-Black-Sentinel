"""Pytest fixtures for Cyber Black Sentinel backend tests."""

from datetime import datetime, timedelta, timezone
import jwt
import pytest

from app import create_app


@pytest.fixture()
def app():
    application = create_app("testing")
    yield application


@pytest.fixture()
def client(app):
    return app.test_client()


def make_jwt(app, user_id: str, expired: bool = False, secret: str = None) -> str:
    now = datetime.now(timezone.utc)
    exp = now - timedelta(minutes=5) if expired else now + timedelta(minutes=30)
    payload = {
        "sub": user_id,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
        "role": "authenticated",
    }
    key = secret or app.config["SUPABASE_JWT_SECRET"]
    return jwt.encode(payload, key, algorithm="HS256")
