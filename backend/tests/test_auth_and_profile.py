"""Authentication, authorization, and profile endpoint tests."""

from tests.conftest import make_jwt


def test_missing_invalid_expired_tokens(client, app):
    assert client.get("/api/v1/profile").status_code == 401
    assert client.get("/api/v1/profile", headers={"Authorization": "Bearer invalid.jwt.token"}).status_code == 401
    expired = make_jwt(app, "user-1", expired=True)
    assert client.get("/api/v1/profile", headers={"Authorization": f"Bearer {expired}"}).status_code == 401


def test_valid_auth_and_profile_update(client, app):
    token = make_jwt(app, "user-1")
    headers = {"Authorization": f"Bearer {token}"}

    res = client.get("/api/v1/profile", headers=headers)
    assert res.status_code == 200
    assert res.get_json()["data"]["user_id"] == "user-1"

    patch_res = client.patch("/api/v1/profile", json={"display_name": "Junior Analyst"}, headers=headers)
    assert patch_res.status_code == 200
    assert patch_res.get_json()["data"]["display_name"] == "Junior Analyst"
