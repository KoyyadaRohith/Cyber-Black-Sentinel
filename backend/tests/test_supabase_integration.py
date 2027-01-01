"""Tests for Supabase backend configuration, health endpoint, and token verification."""

from unittest.mock import MagicMock, patch
import jwt
import pytest

from app import create_app
from app.integrations.supabase.auth import verify_supabase_access_token
from app.integrations.supabase.database import user_scoped_select
from app.repositories.base import SupabaseRestClient, get_store


def test_supabase_health_unconfigured():
    app = create_app("testing")
    app.config["SUPABASE_URL"] = ""
    app.config["SUPABASE_PUBLISHABLE_KEY"] = ""
    app.config["SUPABASE_ANON_KEY"] = ""
    client = app.test_client()

    res = client.get("/api/health/supabase")
    assert res.status_code == 200
    body = res.get_json()
    assert body["status"] == "degraded"
    assert body["services"]["supabase_configuration"] == "not_configured"


def test_supabase_health_configured_with_mocked_checks(monkeypatch):
    app = create_app("testing")
    app.config["SUPABASE_URL"] = "https://example.supabase.co"
    app.config["SUPABASE_PUBLISHABLE_KEY"] = "sb_publishable_test"
    client = app.test_client()

    monkeypatch.setattr("app.routes.health.check_database_connectivity", lambda: "connected")
    monkeypatch.setattr(
        "app.routes.health.check_storage_availability",
        lambda: {"status": "available", "buckets": ["security-logs", "security-reports"]},
    )

    res = client.get("/api/health/supabase")
    assert res.status_code == 200
    body = res.get_json()
    assert body["status"] == "success"
    assert body["services"] == {
        "supabase_configuration": "configured",
        "database": "connected",
        "authentication": "configured",
        "storage": "available",
    }


def test_auth_verification_via_supabase_user_endpoint():
    app = create_app("testing")
    app.config["SUPABASE_URL"] = "https://example.supabase.co"
    app.config["SUPABASE_PUBLISHABLE_KEY"] = "sb_publishable_test"
    app.config["SUPABASE_JWT_SECRET"] = ""
    app.config["SUPABASE_JWKS_URL"] = ""

    with app.app_context():
        ok_resp = MagicMock(status_code=200)
        ok_resp.json.return_value = {"id": "user-uuid-123"}
        with patch("app.integrations.supabase.auth.httpx.get", return_value=ok_resp):
            assert verify_supabase_access_token("valid.token") == "user-uuid-123"

        bad_resp = MagicMock(status_code=401)
        with patch("app.integrations.supabase.auth.httpx.get", return_value=bad_resp):
            with pytest.raises(jwt.InvalidTokenError):
                verify_supabase_access_token("bad.token")


def test_get_store_uses_publishable_key_and_requires_user_jwt():
    app = create_app("development")
    app.config["TESTING"] = False
    app.config["SUPABASE_URL"] = "https://example.supabase.co"
    app.config["SUPABASE_PUBLISHABLE_KEY"] = "sb_publishable_test"
    app.config["SUPABASE_ANON_KEY"] = ""

    with app.app_context():
        store = get_store()
        assert isinstance(store, SupabaseRestClient)
        with pytest.raises(ValueError):
            store._headers(None)
        headers = store._headers("user.jwt.token")
        assert headers["Authorization"] == "Bearer user.jwt.token"
        assert headers["apikey"] == "sb_publishable_test"


def test_user_scoped_select_forwards_per_request_jwt():
    app = create_app("testing")
    app.config["SUPABASE_URL"] = "https://example.supabase.co"
    app.config["SUPABASE_PUBLISHABLE_KEY"] = "sb_publishable_test"

    mock_resp = MagicMock(status_code=200)
    mock_resp.json.return_value = [{"id": "1"}]

    with app.app_context():
        with patch("app.integrations.supabase.database.httpx.get", return_value=mock_resp) as m_get:
            rows = user_scoped_select("incidents", "user.jwt.token", filters={"status": "open"})
            assert rows == [{"id": "1"}]
            assert m_get.call_args.kwargs["headers"]["Authorization"] == "Bearer user.jwt.token"
