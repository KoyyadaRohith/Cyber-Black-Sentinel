"""Comprehensive tests for Profile, Avatar, Activity, Account, and Settings endpoints."""

import io
from tests.conftest import make_jwt

# Minimal valid 1x1 PNG bytes
VALID_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\rIDATx\x9cc`\x00\x00\x00"
    b"\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
)


def _auth(app, user_id: str):
    return {"Authorization": f"Bearer {make_jwt(app, user_id)}"}


def test_unauthenticated_access_rejected(client):
    endpoints = [
        ("get", "/api/v1/profile"),
        ("put", "/api/v1/profile"),
        ("delete", "/api/v1/profile"),
        ("get", "/api/v1/profile/account"),
        ("get", "/api/v1/profile/activity"),
        ("get", "/api/v1/profile/preferences"),
        ("put", "/api/v1/profile/preferences"),
        ("get", "/api/v1/profile/avatar"),
        ("post", "/api/v1/profile/avatar"),
        ("delete", "/api/v1/profile/avatar"),
    ]
    for method, path in endpoints:
        resp = getattr(client, method)(path)
        assert resp.status_code == 401, f"{method.upper()} {path} should require auth"


def test_profile_crud_and_validation(client, app):
    headers = _auth(app, "user-a")

    # Initial fetch
    r = client.get("/api/v1/profile", headers=headers)
    assert r.status_code == 200
    assert r.get_json()["data"]["user_id"] == "user-a"

    # Invalid display_name rejected
    bad = client.put("/api/v1/profile", json={"display_name": "A"}, headers=headers)
    assert bad.status_code == 400

    # Valid PUT update
    upd = client.put("/api/v1/profile", json={"display_name": "Alice Analyst"}, headers=headers)
    assert upd.status_code == 200
    assert upd.get_json()["data"]["display_name"] == "Alice Analyst"

    # Account endpoint reflects real profile data
    acct = client.get("/api/v1/profile/account", headers=headers)
    assert acct.status_code == 200
    assert acct.get_json()["data"]["user_id"] == "user-a"
    assert acct.get_json()["data"]["display_name"] == "Alice Analyst"

    # Activity returns real records (profile init/update)
    act = client.get("/api/v1/profile/activity", headers=headers)
    assert act.status_code == 200
    assert isinstance(act.get_json()["data"], list)
    assert len(act.get_json()["data"]) >= 1

    # Delete profile
    dele = client.delete("/api/v1/profile", headers=headers)
    assert dele.status_code == 200
    assert dele.get_json()["data"]["deleted"] is True


def test_avatar_upload_validation_replace_remove_and_isolation(client, app):
    headers_a = _auth(app, "user-a")
    headers_b = _auth(app, "user-b")

    # Reject non-image disguised as PNG
    bad_magic = client.post(
        "/api/v1/profile/avatar",
        data={"file": (io.BytesIO(b"not a real png"), "fake.png", "image/png")},
        headers=headers_a,
        content_type="multipart/form-data",
    )
    assert bad_magic.status_code == 400

    # Reject unsupported MIME
    bad_mime = client.post(
        "/api/v1/profile/avatar",
        data={"file": (io.BytesIO(b"<svg></svg>"), "x.svg", "image/svg+xml")},
        headers=headers_a,
        content_type="multipart/form-data",
    )
    assert bad_mime.status_code == 400

    # Reject oversized file (>2 MB)
    oversized = client.post(
        "/api/v1/profile/avatar",
        data={"file": (io.BytesIO(VALID_PNG + b"\x00" * (2 * 1024 * 1024 + 10)), "big.png", "image/png")},
        headers=headers_a,
        content_type="multipart/form-data",
    )
    assert oversized.status_code == 400

    # Valid upload for user A
    up1 = client.post(
        "/api/v1/profile/avatar",
        data={"file": (io.BytesIO(VALID_PNG), "me.png", "image/png")},
        headers=headers_a,
        content_type="multipart/form-data",
    )
    assert up1.status_code == 201
    path1 = up1.get_json()["data"]["avatar_url"]
    assert path1.startswith("user-a/")

    # User A can retrieve their avatar
    get_a = client.get("/api/v1/profile/avatar", headers=headers_a)
    assert get_a.status_code == 200
    assert get_a.data == VALID_PNG

    # User B cannot access user A's avatar
    get_b = client.get("/api/v1/profile/avatar", headers=headers_b)
    assert get_b.status_code == 404

    # Replace avatar for user A
    up2 = client.post(
        "/api/v1/profile/avatar",
        data={"file": (io.BytesIO(VALID_PNG), "me2.png", "image/png")},
        headers=headers_a,
        content_type="multipart/form-data",
    )
    assert up2.status_code == 201
    path2 = up2.get_json()["data"]["avatar_url"]
    assert path2 != path1
    assert path2.startswith("user-a/")

    # Delete avatar for user A
    rm = client.delete("/api/v1/profile/avatar", headers=headers_a)
    assert rm.status_code == 200
    assert rm.get_json()["data"]["avatar_url"] is None
    assert client.get("/api/v1/profile/avatar", headers=headers_a).status_code == 404


def test_settings_persistence_independent_languages_and_separation(client, app):
    headers_a = _auth(app, "user-a")
    headers_b = _auth(app, "user-b")

    # Profile setup
    client.put("/api/v1/profile", json={"display_name": "Alice Original"}, headers=headers_a)

    # Update app_language ONLY
    r1 = client.put("/api/v1/profile/preferences", json={"app_language": "fr"}, headers=headers_a)
    assert r1.status_code == 200
    data1 = r1.get_json()["data"]
    assert data1["app_language"] == "fr"
    assert data1["report_language"] == "en"

    # Update report_language ONLY — must NOT reset app_language
    r2 = client.put("/api/v1/profile/preferences", json={"report_language": "de"}, headers=headers_a)
    assert r2.status_code == 200
    data2 = r2.get_json()["data"]
    assert data2["app_language"] == "fr"
    assert data2["report_language"] == "de"

    # Update appearance & notifications
    r3 = client.put(
        "/api/v1/profile/preferences",
        json={
            "appearance": {"theme": "dark", "sidebar_collapsed": True},
            "notifications": {"security_alerts": False},
        },
        headers=headers_a,
    )
    assert r3.status_code == 200
    d3 = r3.get_json()["data"]
    assert d3["appearance"]["theme"] == "dark"
    assert d3["notifications"]["security_alerts"] is False
    assert d3["notifications"]["incident_updates"] is True

    # Profile display_name must be unaffected by preference updates
    prof_after = client.get("/api/v1/profile", headers=headers_a).get_json()["data"]
    assert prof_after["display_name"] == "Alice Original"

    # Updating profile must NOT overwrite preferences
    client.put("/api/v1/profile", json={"display_name": "Alice Renamed"}, headers=headers_a)
    prefs_after = client.get("/api/v1/profile/preferences", headers=headers_a).get_json()["data"]
    assert prefs_after["app_language"] == "fr"
    assert prefs_after["report_language"] == "de"
    assert prefs_after["appearance"]["theme"] == "dark"

    # User B's preferences remain isolated defaults
    prefs_b = client.get("/api/v1/profile/preferences", headers=headers_b).get_json()["data"]
    assert prefs_b["app_language"] == "en"
    assert prefs_b["report_language"] == "en"
    assert prefs_b["appearance"]["theme"] == "light"
