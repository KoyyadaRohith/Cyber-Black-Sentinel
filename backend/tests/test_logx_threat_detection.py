"""Stage 3A tests for integrated Cyber Black LogX Threat Detection backend."""

import io
import json
import math

from app.services.logx_threat_detection.alert_builder import _deterministic_alert_id, build_alert_records
from app.services.logx_threat_detection.risk_assessor import RiskAssessmentEngine, infer_domain_applicability
from ml.preprocessing.auth_feature_engineering import compute_causal_auth_features
from tests.conftest import make_jwt


def _auth(app, uid: str):
    return {"Authorization": f"Bearer {make_jwt(app, uid)}"}


def test_logx_endpoints_require_auth(client):
    assert client.get("/api/v1/threat-detection/summary").status_code == 401
    assert client.get("/api/v1/threat-detection/analysis").status_code == 401
    assert client.get("/api/v1/threat-detection/results").status_code == 401
    assert client.post("/api/v1/threat-detection/run", json={}).status_code == 401


def test_causal_features_strictly_previous_timestamp():
    records = [
        {
            "event_time": 100,
            "source_computer": "C1",
            "dest_computer": "C2",
            "source_user_domain": "U1@DOM",
            "auth_type": "NTLM",
            "logon_type": "Network",
            "auth_orientation": "LogOn",
            "success_or_failure": "Fail",
        },
        {
            "event_time": 100,  # Same timestamp must NOT leak into sibling!
            "source_computer": "C1",
            "dest_computer": "C3",
            "source_user_domain": "U1@DOM",
            "auth_type": "NTLM",
            "logon_type": "Network",
            "auth_orientation": "LogOn",
            "success_or_failure": "Fail",
        },
        {
            "event_time": 150,  # Strictly later sees BOTH events from ts=100
            "source_computer": "C1",
            "dest_computer": "C4",
            "source_user_domain": "U2@DOM",
            "auth_type": "NTLM",
            "logon_type": "Network",
            "auth_orientation": "LogOn",
            "success_or_failure": "Success",
        },
    ]
    df = compute_causal_auth_features(records, window_seconds=300)
    assert df.shape == (3, 15)
    assert int(df.iloc[0]["src_auth_count_300s"]) == 0
    assert int(df.iloc[1]["src_auth_count_300s"]) == 0
    assert int(df.iloc[2]["src_auth_count_300s"]) == 2
    assert int(df.iloc[2]["src_failed_auth_count_300s"]) == 2
    assert int(df.iloc[2]["src_unique_dest_300s"]) == 2


def test_risk_assessor_weights_thresholds_invalid_floor_and_ood():
    engine = RiskAssessmentEngine()
    assert engine.METHODOLOGY_VERSION == "v2.0.0"

    # Risk level mapping thresholds
    assert engine.map_score_to_level(75.0) == "CRITICAL"
    assert engine.map_score_to_level(74.9) == "HIGH"
    assert engine.map_score_to_level(50.0) == "HIGH"
    assert engine.map_score_to_level(49.9) == "MEDIUM"
    assert engine.map_score_to_level(25.0) == "MEDIUM"
    assert engine.map_score_to_level(24.9) == "LOW"

    # Exact composite formula: RF(50) + IF(25) + Freq(10) + Evidence(15) = 100
    score, br = engine.compute_composite_score(
        rf_score=1.0,
        rf_tier="HIGH",
        iso_tier="HIGH",
        freq_tier="HIGH",
        behavioral_evidence_count=3,
    )
    assert score == 100.0
    assert br == {"rf_component": 50.0, "iso_component": 25.0, "freq_component": 10.0, "evidence_component": 15.0}

    # INVALID model score floor guard (>= 25.0, INDETERMINATE)
    inv_det = {
        "record_id": "r-inv",
        "detection_status": "INDETERMINATE",
        "model_results": {
            "random_forest_suspicion_score": math.nan,
            "random_forest_tier": "INVALID",
            "isolation_forest_anomaly_score": 0.0,
            "isolation_forest_tier": "LOW",
            "frequency_baseline_score": 0.0,
            "frequency_baseline_tier": "LOW",
            "model_disagreement": True,
        },
        "detected_patterns": [],
        "evidence": [],
        "limitations": [],
    }
    inv_res = engine.assess(inv_det)
    assert inv_res["composite_risk_score"] == 25.0
    assert inv_res["risk_level"] == "MEDIUM"
    assert inv_res["detection_status"] == "INDETERMINATE"
    assert inv_res["evidence_strength"] == "INDETERMINATE"

    # Out-of-domain zeroes IF and Freq contributions
    assert infer_domain_applicability("firewall_logs") == "OUT_OF_DOMAIN"
    assert infer_domain_applicability("windows_event_jsonl") == "APPLICABLE"
    ood_score, ood_br = engine.compute_composite_score(
        rf_score=0.4,
        rf_tier="LOW",
        iso_tier="HIGH",
        freq_tier="HIGH",
        behavioral_evidence_count=0,
        domain_applicability="OUT_OF_DOMAIN",
    )
    assert ood_br["iso_component"] == 0.0
    assert ood_br["freq_component"] == 0.0
    assert ood_score == 20.0


def test_deterministic_alert_id():
    a = _deterministic_alert_id(100, "C1", "C2", "NTLM-related suspicious authentication", "1.0.0")
    b = _deterministic_alert_id(100, "C1", "C2", "NTLM-related suspicious authentication", "1.0.0")
    assert a == b
    assert a.startswith("cbl-alert-")
    assert len(a) == len("cbl-alert-") + 16


def test_logx_run_api_dedupe_and_isolation(client, app):
    headers_a = _auth(app, "analyst-logx-a")
    headers_b = _auth(app, "analyst-logx-b")

    # Model analysis endpoint returns exact metadata
    ma = client.get("/api/v1/threat-detection/analysis", headers=headers_a)
    assert ma.status_code == 200
    ma_data = ma.get_json()["data"]
    assert ma_data["default_model"] == "pu_bagging_random_forest"
    assert set(ma_data["models"].keys()) == {
        "pu_bagging_random_forest",
        "pu_bagging_decision_tree",
        "isolation_forest",
        "frequency_baseline",
    }

    # Direct records scoring via API
    run_res = client.post(
        "/api/v1/threat-detection/run",
        json={
            "records": [
                {
                    "record_id": "rec-1",
                    "event_time": 1000,
                    "source_computer": "C100",
                    "dest_computer": "C200",
                    "source_user_domain": "U1@DOM",
                    "auth_type": "NTLM",
                    "logon_type": "Network",
                    "auth_orientation": "LogOn",
                    "success_or_failure": "Fail",
                },
                {
                    "record_id": "rec-2",
                    "event_time": 1005,
                    "source_computer": "C100",
                    "dest_computer": "C201",
                    "source_user_domain": "U1@DOM",
                    "auth_type": "Kerberos",
                    "logon_type": "Interactive",
                    "auth_orientation": "LogOn",
                    "success_or_failure": "Success",
                },
            ]
        },
        headers=headers_a,
    )
    assert run_res.status_code == 200
    r_data = run_res.get_json()["data"]
    assert r_data["total_evaluated"] == 2
    assert r_data["methodology_version"] == "v2.0.0"

    # Upload a Sentinel .log job containing genuine auth fields and run twice -> no duplicates!
    log_payload = json.dumps({
        "EventID": 4625,
        "Channel": "Security",
        "Hostname": "ws-logx.corp",
        "EventTime": "2026-12-27 10:00:00",
        "SourceIp": "198.51.100.22",
        "auth_type": "NTLM",
        "logon_type": "Network",
        "auth_orientation": "LogOn",
        "success_or_failure": "Fail",
    }).encode("utf-8")
    up = client.post(
        "/api/v1/log-analysis/jobs",
        data={"file": (io.BytesIO(log_payload), "logx_auth_test.log")},
        content_type="multipart/form-data",
        headers=headers_a,
    )
    assert up.status_code == 201
    job_id = up.get_json()["data"]["id"]

    first_run = client.post(
        "/api/v1/threat-detection/run",
        json={"analysis_job_id": job_id},
        headers=headers_a,
    )
    assert first_run.status_code == 200
    first_data = first_run.get_json()["data"]
    assert first_data["total_evaluated"] == 1
    persisted_first = first_data["alerts_persisted"]

    second_run = client.post(
        "/api/v1/threat-detection/run",
        json={"analysis_job_id": job_id},
        headers=headers_a,
    )
    assert second_run.status_code == 200
    second_data = second_run.get_json()["data"]
    assert second_data["alerts_persisted"] == 0
    assert second_data["duplicates_skipped"] == persisted_first

    # User B cannot access User A's job or results
    assert client.post("/api/v1/threat-detection/run", json={"analysis_job_id": job_id}, headers=headers_b).status_code == 404
    assert client.get("/api/v1/threat-detection/results", headers=headers_b).get_json()["data"] == []
