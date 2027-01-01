"""Tests for the new Threat Detection module (/api/v1/threat-detections)."""

import io
import json
from tests.conftest import make_jwt


def _auth(app, uid: str):
    return {"Authorization": f"Bearer {make_jwt(app, uid)}"}


def test_threat_detection_requires_auth(client):
    assert client.get("/api/v1/threat-detections/overview").status_code == 401
    assert client.get("/api/v1/threat-detections").status_code == 401
    assert client.get("/api/v1/threat-detections/abc").status_code == 401


def test_detection_queue_correlation_risk_and_isolation(client, app):
    headers_a = _auth(app, "analyst-td-a")
    headers_b = _auth(app, "analyst-td-b")

    # Upload Windows JSONL with 1 suspicious event + 1 normal event sharing hostname & source_ip
    sample = "\n".join([
        json.dumps({
            "EventID": 4688,
            "Channel": "Security",
            "Hostname": "ws-td-01.corp",
            "EventTime": "2026-12-20 10:00:00",
            "CommandLine": "powershell.exe -enc SQBFAFgA",
            "SourceIp": "198.51.100.44",
        }),
        json.dumps({
            "EventID": 4624,
            "Channel": "Security",
            "Hostname": "ws-td-01.corp",
            "EventTime": "2026-12-20 10:01:00",
            "SourceIp": "198.51.100.44",
        }),
    ]).encode("utf-8")

    up = client.post(
        "/api/v1/log-analysis/jobs",
        data={"file": (io.BytesIO(sample), "td_win.log")},
        content_type="multipart/form-data",
        headers=headers_a,
    )
    assert up.status_code == 201

    # Overview reflects real findings
    ov = client.get("/api/v1/threat-detections/overview", headers=headers_a)
    assert ov.status_code == 200
    ov_data = ov.get_json()["data"]
    assert ov_data["total_detections"] >= 1
    assert ov_data["review_status_persisted"] is False

    # Queue returns findings (excluding normal by default)
    q_res = client.get("/api/v1/threat-detections", headers=headers_a)
    assert q_res.status_code == 200
    q_items = q_res.get_json()["data"]
    assert len(q_items) >= 1
    first = q_items[0]
    assert first["logset_name"] == "td_win.log"
    assert "risk_level" in first
    det_id = first["id"]

    # Detail includes explainable risk assessment, related events, timeline, IOCs
    det_res = client.get(f"/api/v1/threat-detections/{det_id}", headers=headers_a)
    assert det_res.status_code == 200
    detail = det_res.get_json()["data"]
    assert detail["risk_assessment"]["risk_level"] in ("Critical", "High", "Medium", "Low", "Informational")
    assert len(detail["risk_assessment"]["factors"]) >= 3
    assert len(detail["risk_assessment"]["missing_information"]) >= 2
    assert len(detail["timeline"]) >= 1

    # User B cannot access User A's detection
    assert client.get(f"/api/v1/threat-detections/{det_id}", headers=headers_b).status_code == 404
    assert client.get("/api/v1/threat-detections", headers=headers_b).get_json()["data"] == []

    # include_normal=true returns additional reference event rows
    q_norm = client.get("/api/v1/threat-detections?include_normal=true", headers=headers_a)
    assert q_norm.status_code == 200
    assert len(q_norm.get_json()["data"]) >= len(q_items)


def test_cross_logset_correlation_and_logset_groups(client, app):
    headers_a = _auth(app, "analyst-corr-a")
    headers_b = _auth(app, "analyst-corr-b")

    # Upload 2 different logsets sharing the same suspicious source_ip within 24h
    ls1 = json.dumps({
        "EventID": 4688,
        "Channel": "Security",
        "Hostname": "ws-corr-01.corp",
        "EventTime": "2026-12-20 10:00:00",
        "CommandLine": "powershell.exe -enc SQBFAFgA",
        "SourceIp": "203.0.113.77",
    }).encode("utf-8")
    ls2 = json.dumps({
        "EventID": 4688,
        "Channel": "Security",
        "Hostname": "ws-corr-02.corp",
        "EventTime": "2026-12-20 12:30:00",
        "CommandLine": "powershell.exe -enc SQBFAFgA",
        "SourceIp": "203.0.113.77",
    }).encode("utf-8")

    assert client.post(
        "/api/v1/log-analysis/jobs",
        data={"file": (io.BytesIO(ls1), "corr_win_1.log")},
        content_type="multipart/form-data",
        headers=headers_a,
    ).status_code == 201
    assert client.post(
        "/api/v1/log-analysis/jobs",
        data={"file": (io.BytesIO(ls2), "corr_win_2.log")},
        content_type="multipart/form-data",
        headers=headers_a,
    ).status_code == 201

    ov = client.get("/api/v1/threat-detections/overview", headers=headers_a).get_json()["data"]
    assert ov["correlated_cases"] >= 1
    assert ov["cross_logset_cases"] >= 1

    ls_res = client.get("/api/v1/threat-detections/logsets", headers=headers_a)
    assert ls_res.status_code == 200
    groups = ls_res.get_json()["data"]
    assert len(groups) == 2
    cross_cases = [c for g in groups for c in g["cases"] if c["is_cross_logset"]]
    assert len(cross_cases) >= 1
    case_id = cross_cases[0]["case_id"]
    assert case_id.startswith("CASE-")
    assert cross_cases[0]["finding_count"] >= 2
    assert len(cross_cases[0]["contributing_logsets"]) == 2

    # Case detail endpoint
    c_res = client.get(f"/api/v1/threat-detections/cases/{case_id}", headers=headers_a)
    assert c_res.status_code == 200
    c_detail = c_res.get_json()["data"]
    assert c_detail["status_persisted"] is False
    assert len(c_detail["correlation_explanation"]["matched_attributes"]) >= 1

    # Finding detail includes correlation_evidence and source_traceability
    first_fid = c_detail["member_findings"][0]["finding_id"]
    f_res = client.get(f"/api/v1/threat-detections/{first_fid}", headers=headers_a)
    assert f_res.status_code == 200
    f_data = f_res.get_json()["data"]
    assert f_data["correlation_evidence"]["case_id"] == case_id
    assert f_data["source_traceability"]["security_finding_id"] == first_fid

    # User B isolation
    assert client.get("/api/v1/threat-detections/logsets", headers=headers_b).get_json()["data"] == []
    assert client.get(f"/api/v1/threat-detections/cases/{case_id}", headers=headers_b).status_code == 404
