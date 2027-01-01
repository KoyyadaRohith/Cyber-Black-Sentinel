"""Verify only .log uploads are accepted; .csv, .json, .jsonl, and .txt are rejected."""

import io
import json
from tests.conftest import make_jwt


def _auth(app, uid: str):
    return {"Authorization": f"Bearer {make_jwt(app, uid)}"}


def test_only_log_extension_allowed(client, app):
    headers = _auth(app, "analyst-log-only-final")
    sample_jsonl = json.dumps({
        "EventID": 4624,
        "Channel": "Security",
        "Hostname": "ws-ok.corp",
        "EventTime": "2026-12-27 10:00:00",
        "SourceIp": "192.0.2.1",
    }).encode("utf-8")
    csv_bytes = b"event_id,timestamp,source_ip,event_type\nE1,2026-12-27T10:00:00Z,10.0.0.1,LOGIN\n"

    for fname, payload in [
        ("test_logs.csv", csv_bytes),
        ("events.json", sample_jsonl),
        ("events.jsonl", sample_jsonl),
        ("events.txt", sample_jsonl),
        ("disguised_csv.log", csv_bytes),
    ]:
        res = client.post(
            "/api/v1/log-analysis/jobs",
            data={"file": (io.BytesIO(payload), fname)},
            content_type="multipart/form-data",
            headers=headers,
        )
        assert res.status_code == 400, f"Expected 400 for {fname}, got {res.status_code}"

    # Valid .log upload succeeds
    ok = client.post(
        "/api/v1/log-analysis/jobs",
        data={"file": (io.BytesIO(sample_jsonl), "valid_win.log")},
        content_type="multipart/form-data",
        headers=headers,
    )
    assert ok.status_code == 201
