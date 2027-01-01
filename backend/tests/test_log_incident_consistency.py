"""Stage 7 regression tests: Log Analysis & Incident Management 100% consistency."""

from app.repositories.log_repository import LogRepository
from app.services.log_service import classify_persisted_event
from tests.conftest import make_jwt


def test_30_record_detection_count_and_field_consistency(client, app):
    """Fixture: 30 total = 8 Suspicious + 20 Normal + 2 Needs Review.

    Specifically includes medium-severity `Needs Review` findings (the exact
    case that previously caused Incident Management to over-count 8 -> 27)
    and a duplicate finding on one record to ensure zero double-counting.
    """
    tok = make_jwt(app, "analyst-consistency")
    headers = {"Authorization": f"Bearer {tok}"}

    job_id = "job-consistency-30"
    events = []
    findings = []

    for i in range(1, 31):
        ev_id = f"ev-cons-{i}"
        if i <= 8:
            cls = "Suspicious"
            sev = "high"
            ml_pred = "Normal"
            reason = "Repeated failed logins matched rule."
        elif i <= 28:
            cls = "Normal"
            sev = "informational"
            ml_pred = "Normal"
            reason = "No suspicious indicators."
        else:
            # Windows/Zeek Needs Review keeps Needs Review; test fixture uses non-auditd event_source for Needs Review check
            cls = "Needs Review"
            sev = "medium"
            ml_pred = "Anomalous"
            reason = "Isolated anomaly requires analyst review."

        events.append(
            {
                "id": ev_id,
                "user_id": "analyst-consistency",
                "analysis_job_id": job_id,
                "record_index": i,
                "event_timestamp": f"2026-12-30T10:{i:02d}:00+00:00",
                "event_source": "windows_event_jsonl" if i > 28 else "linux_auditd",
                "event_type": "USER_AUTH",
                "event_id": str(5000 + i),
                "hostname": "host-prod-01",
                "username": f"user_{i}",
                "source_ip": f"198.51.100.{i}" if i != 15 else None,
                "destination_ip": "10.0.0.5" if i <= 10 else None,
                "ml_prediction": ml_pred,
                "anomaly_score": 0.9 if i <= 8 else (0.6 if i > 28 else 0.1),
                "normalised_event": {
                    "detection_classification": cls,
                    "detection_source": "rule_based" if i <= 8 else ("ml_anomaly" if i > 28 else "none"),
                    "detection_reason": reason,
                    "severity": sev,
                    "evaluation_status": "complete",
                    "extra": {"op": "PAM:authentication"},
                },
                "raw_event": {"raw": f"msg=audit(123:{i})"},
            }
        )

        if i <= 8:
            findings.append(
                {
                    "id": f"find-cons-{i}",
                    "user_id": "analyst-consistency",
                    "analysis_job_id": job_id,
                    "log_event_id": ev_id,
                    "finding_source": "rule_based",
                    "severity": "high",
                    "title": f"Rule Match #{i}",
                    "description": reason,
                    "evidence": {"risk_score": 78},
                }
            )
            # Duplicate finding on record #1 must NOT double-count record #1
            if i == 1:
                findings.append(
                    {
                        "id": "find-cons-1-dup",
                        "user_id": "analyst-consistency",
                        "analysis_job_id": job_id,
                        "log_event_id": ev_id,
                        "finding_source": "rule_based",
                        "severity": "high",
                        "title": "Duplicate Rule Match #1",
                        "description": reason,
                        "evidence": {"risk_score": 78},
                    }
                )
        elif i > 28:
            findings.append(
                {
                    "id": f"find-cons-{i}",
                    "user_id": "analyst-consistency",
                    "analysis_job_id": job_id,
                    "log_event_id": ev_id,
                    "finding_source": "ml_anomaly",
                    "severity": "medium",
                    "title": f"Review Finding #{i}",
                    "description": reason,
                    "evidence": {"risk_score": 45},
                }
            )

    with app.app_context():
        LogRepository.create_job(
            {
                "id": job_id,
                "user_id": "analyst-consistency",
                "original_filename": "consistency_30.log",
                "storage_bucket": "security-logs",
                "storage_path": "analyst-consistency/consistency_30.log",
                "file_size": 4096,
                "content_type": "text/plain",
                "detected_format": "linux_auditd",
                "processing_status": "completed",
                "total_events": 30,
                "normal_count": 20,
                "anomaly_count": 8,
                "rule_finding_count": len(findings),
                "created_at": "2026-12-30T10:00:00+00:00",
                "completed_at": "2026-12-30T10:01:00+00:00",
            }
        )
        LogRepository.insert_events(events)
        LogRepository.insert_findings(findings)

    # Create incident linked to the exact same analysis_job_id
    inc_res = client.post(
        "/api/v1/incidents",
        json={
            "title": "Consistency Audit Incident",
            "description": "Verifying 100% parity with Log Analysis.",
            "analysis_job_id": job_id,
            "status": "open",
            "severity": "high",
        },
        headers=headers,
    )
    assert inc_res.status_code == 201
    inc_id = inc_res.get_json()["data"]["id"]

    # Fetch Log Analysis events and Incident Management investigation
    la_events = client.get(
        f"/api/v1/log-analysis/jobs/{job_id}/events?page=1&limit=100",
        headers=headers,
    ).get_json()["data"]
    inv = client.get(
        f"/api/v1/incidents/{inc_id}/investigation",
        headers=headers,
    ).get_json()["data"]

    assert inv["incident"]["analysis_job_id"] == job_id
    assert len(la_events) == 30
    assert inv["summary"]["total_logs"] == 30
    assert inv["summary"]["total_classified"] == 30
    assert inv["summary"]["suspicious_logs"] == 10  # 8 rule_based + 2 legacy Needs Review w/ ML anomaly findings
    assert inv["summary"]["normal_logs"] == 20
    assert inv["summary"]["unprocessed_logs"] == 0
    assert "needs_review_logs" not in inv["summary"]
    assert "not_fully_evaluated_logs" not in inv["summary"]
    assert inv["summary"]["highest_severity"] == "High"
    assert inv["summary"]["overall_assessment"] == "Suspicious"  # Any suspicious finding sets overall assessment to Suspicious

    # Compare every single record ID across both modules
    la_by_id = {e["id"]: e for e in la_events}
    for row in inv["logs"]:
        orig = la_by_id[row["id"]]
        assert row["event_timestamp"] == orig["event_timestamp"]
        assert row["source_ip"] == orig["source_ip"]
        assert row["destination_ip"] == orig["destination_ip"]
        assert row["username"] == orig["username"]
        assert row["event_id"] == orig["event_id"]
        expected = classify_persisted_event(orig, [])["classification"]
        assert row["detection_status"] == expected
        assert row["detection_status"] in ("Suspicious", "Normal")
        assert row["detection_reason"] == orig["normalised_event"]["detection_reason"]
        assert row["auth_type"] == "PAM:authentication"


def test_model_unavailable_never_becomes_normal():
    res = classify_persisted_event(
        {"ml_prediction": "Model Unavailable", "normalised_event": {}},
        [],
    )
    assert res["classification"] is None
    assert res["evaluation_status"] == "partial_ml_unavailable"


def test_empty_logset_incident_investigation(client, app):
    tok = make_jwt(app, "analyst-empty-log")
    headers = {"Authorization": f"Bearer {tok}"}

    with app.app_context():
        LogRepository.create_job(
            {
                "id": "job-empty-1",
                "user_id": "analyst-empty-log",
                "original_filename": "empty.log",
                "storage_bucket": "security-logs",
                "storage_path": "analyst-empty-log/empty.log",
                "file_size": 10,
                "content_type": "text/plain",
                "detected_format": "linux_auditd",
                "processing_status": "completed",
                "total_events": 0,
                "normal_count": 0,
                "anomaly_count": 0,
                "rule_finding_count": 0,
            }
        )

    inc_res = client.post(
        "/api/v1/incidents",
        json={
            "title": "Empty Logset Test",
            "description": "Zero records.",
            "analysis_job_id": "job-empty-1",
            "status": "open",
            "severity": "low",
        },
        headers=headers,
    )
    inc_id = inc_res.get_json()["data"]["id"]
    inv = client.get(f"/api/v1/incidents/{inc_id}/investigation", headers=headers).get_json()["data"]
    assert inv["summary"]["total_logs"] == 0
    assert inv["summary"]["suspicious_logs"] == 0
    assert inv["summary"]["normal_logs"] == 0
    assert inv["summary"]["overall_assessment"] == "N/A"
    assert inv["logs"] == []


def test_auditd_skips_logx_without_native_ad_fields():
    """Linux auditd events lacking auth_type/logon_type must NOT get fabricated UNKNOWN -> ML_ANOMALY."""
    from app.services.logx_threat_detection.service import _map_sentinel_event_to_auth_record

    ev = {
        "id": "auditd-ev-1",
        "event_timestamp": "2026-12-30T10:00:00+00:00",
        "event_source": "linux_auditd",
        "event_type": "USER_AUTH",
        "event_id": "1001",
        "username": "root",
        "source_ip": "198.51.100.1",
        "normalised_event": {
            "extra": {"op": "PAM:authentication", "res": "failed"},
        },
        "raw_event": {"raw": 'type=USER_AUTH msg=audit(1735552800.000:1001): acct="root" addr=198.51.100.1 res=failed'},
    }
    assert _map_sentinel_event_to_auth_record(ev, 0) is None

