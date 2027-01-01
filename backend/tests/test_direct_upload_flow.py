"""Security & validation tests for direct-to-Supabase-Storage log upload flow."""

import pytest
from app.repositories.base import get_store
from tests.conftest import make_jwt


@pytest.fixture()
def auth_headers(app):
    token = make_jwt(app, "user-1")
    return {"Authorization": f"Bearer {token}"}


SAMPLE_WIN_LOG = (
    b'{"EventID":4624,"Channel":"Security","EventTime":"2027-01-01T10:00:00Z",'
    b'"Hostname":"WS01","TargetUserName":"alice","SourceIp":"203.0.113.10",'
    b'"DestinationIp":"192.0.2.10","auth_type":"Kerberos","logon_type":"Network",'
    b'"auth_orientation":"LogOn","success_or_failure":"Success"}\n'
)


def test_authorize_requires_auth(client):
    res = client.post(
        "/api/v1/log-analysis/uploads/authorize",
        json={"filename": "sample.log", "size_bytes": 100},
    )
    assert res.status_code == 401


def test_authorize_valid_log(client, auth_headers):
    res = client.post(
        "/api/v1/log-analysis/uploads/authorize",
        headers=auth_headers,
        json={"filename": "sample.log", "size_bytes": 1024},
    )
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert data["bucket"] == "security-logs"
    assert data["storage_path"].startswith(f"{data['storage_path'].split('/')[0]}/")
    assert data["storage_path"].endswith("/sample.log")
    assert data["max_bytes"] == 25 * 1024 * 1024


def test_authorize_rejects_invalid_extension(client, auth_headers):
    res = client.post(
        "/api/v1/log-analysis/uploads/authorize",
        headers=auth_headers,
        json={"filename": "sample.csv", "size_bytes": 100},
    )
    assert res.status_code == 400
    assert res.get_json()["error_code"] == "INVALID_EXTENSION"


def test_authorize_rejects_oversized_file(client, auth_headers):
    res = client.post(
        "/api/v1/log-analysis/uploads/authorize",
        headers=auth_headers,
        json={"filename": "huge.log", "size_bytes": 26 * 1024 * 1024},
    )
    assert res.status_code == 400
    assert res.get_json()["error_code"] == "FILE_TOO_LARGE"


def test_authorize_rejects_empty_file(client, auth_headers):
    res = client.post(
        "/api/v1/log-analysis/uploads/authorize",
        headers=auth_headers,
        json={"filename": "empty.log", "size_bytes": 0},
    )
    assert res.status_code == 400
    assert res.get_json()["error_code"] == "EMPTY_FILE"


def test_from_storage_rejects_cross_user_path(client, auth_headers):
    res = client.post(
        "/api/v1/log-analysis/jobs/from-storage",
        headers=auth_headers,
        json={"storage_path": "other-user-id/job-1/sample.log", "filename": "sample.log"},
    )
    assert res.status_code == 403
    assert res.get_json()["error_code"] == "FORBIDDEN"


def test_from_storage_rejects_path_traversal(client, auth_headers):
    res = client.post(
        "/api/v1/log-analysis/jobs/from-storage",
        headers=auth_headers,
        json={"storage_path": "user/../other/sample.log", "filename": "sample.log"},
    )
    assert res.status_code == 400
    assert res.get_json()["error_code"] == "INVALID_PATH"


def test_from_storage_returns_404_when_missing(client, auth_headers):
    auth_res = client.post(
        "/api/v1/log-analysis/uploads/authorize",
        headers=auth_headers,
        json={"filename": "missing.log", "size_bytes": 100},
    )
    path = auth_res.get_json()["data"]["storage_path"]
    res = client.post(
        "/api/v1/log-analysis/jobs/from-storage",
        headers=auth_headers,
        json={"storage_path": path, "filename": "missing.log"},
    )
    assert res.status_code == 404


def test_from_storage_processes_valid_uploaded_log(app, client, auth_headers):
    auth_res = client.post(
        "/api/v1/log-analysis/uploads/authorize",
        headers=auth_headers,
        json={"filename": "valid_direct.log", "size_bytes": len(SAMPLE_WIN_LOG)},
    )
    assert auth_res.status_code == 200
    path = auth_res.get_json()["data"]["storage_path"]

    with app.app_context():
        get_store().upload_bytes("security-logs", path, SAMPLE_WIN_LOG, "application/octet-stream")

    res = client.post(
        "/api/v1/log-analysis/jobs/from-storage",
        headers=auth_headers,
        json={"storage_path": path, "filename": "valid_direct.log"},
    )
    assert res.status_code == 201
    job = res.get_json()["data"]
    assert job["original_filename"] == "valid_direct.log"
    assert job["total_events"] == 1
