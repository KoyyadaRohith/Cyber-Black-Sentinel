"""Regression tests for strict two-category classification (Suspicious / Normal)."""

from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
sys.path.insert(0, str(ROOT))

from app.services.detection_service import DetectionService
from app.services.log_service import classify_persisted_event
from app.services.logx_threat_detection.service import _map_sentinel_event_to_auth_record
from ml.preprocessing.parsers.linux_auditd_parser import parse_linux_auditd_line


def test_1_suspicious_event_matches_detection_rule():
    ev = {
        "id": "e1",
        "event_source": "linux_auditd",
        "event_type": "USER_AUTH",
        "ml_prediction": "Model Unavailable",
        "normalised_event": {
            "rule_matches": [
                {
                    "rule_code": "CBS-AUDITD-001",
                    "rule_title": "Linux Auditd Failed Authentication Attempt",
                    "severity": "low",
                    "reason": "Failed authentication.",
                }
            ],
            "extra": {"res": "failed"},
        },
    }
    res = classify_persisted_event(ev, [])
    assert res["classification"] == "Suspicious"
    assert res["severity"] == "low"
    assert res["detection_source"] == "rule_based"


def test_2_normal_event_completes_without_rule_match():
    ev = {
        "id": "e2",
        "event_source": "windows_evtx",
        "event_type": "4624",
        "ml_prediction": "Normal",
        "normalised_event": {"rule_matches": []},
    }
    res = classify_persisted_event(ev, [])
    assert res["classification"] == "Normal"
    assert res["evaluation_status"] == "complete"
    assert "not proof" in res["detection_reason"].lower()


def test_3_valid_ml_suspicious_prediction():
    ev = {
        "id": "e3",
        "event_source": "windows_evtx",
        "ml_prediction": "Anomalous",
        "normalised_event": {"rule_matches": []},
    }
    res = classify_persisted_event(ev, [])
    assert res["classification"] == "Suspicious"
    assert res["detection_source"] == "ml_anomaly"


def test_4_valid_ml_normal_prediction():
    ev = {
        "id": "e4",
        "event_source": "zeek_conn",
        "ml_prediction": "Baseline",
        "normalised_event": {"rule_matches": []},
    }
    res = classify_persisted_event(ev, [])
    assert res["classification"] == "Normal"
    assert res["evaluation_status"] == "complete"


def test_5_linux_auditd_unsupported_windows_ml_features_returns_none():
    auditd_ev = {
        "id": "a1",
        "event_timestamp": "2026-12-31T10:00:00+00:00",
        "event_type": "USER_AUTH",
        "event_source": "linux_auditd",
        "source_ip": "124.110.45.66",
        "username": "root",
        "raw_event": {"raw": 'type=USER_AUTH msg=audit(1798711200.000:1): acct="root" res=failed'},
        "normalised_event": {"extra": {"res": "failed"}},
    }
    # Must NOT fabricate auth_type / logon_type to force Windows/LANL ML inference
    assert _map_sentinel_event_to_auth_record(auditd_ev, 0) is None


def test_6_legacy_needs_review_and_not_evaluated_never_leak():
    ev_nr = {
        "id": "l1",
        "event_source": "linux_auditd",
        "ml_prediction": "Model Unavailable",
        "normalised_event": {
            "detection_classification": "Needs Review",
            "rule_matches": [{"rule_code": "CBS-AUDITD-001", "severity": "low"}],
        },
    }
    assert classify_persisted_event(ev_nr, [])["classification"] == "Suspicious"

    ev_nfe_auditd = {
        "id": "l2",
        "event_source": "linux_auditd",
        "ml_prediction": "Model Unavailable",
        "normalised_event": {
            "detection_classification": "Not Fully Evaluated",
            "evaluation_status": "rule_only_completed",
        },
    }
    assert classify_persisted_event(ev_nfe_auditd, [])["classification"] == "Normal"


def test_7_ml_inference_failure_not_converted_to_normal():
    ev = {
        "id": "e7",
        "event_source": "windows_evtx",
        "ml_prediction": "ML Inference Error: timeout",
        "normalised_event": {"rule_matches": []},
    }
    res = classify_persisted_event(ev, [])
    assert res["classification"] is None
    assert res["evaluation_status"] == "ml_inference_failed"


def test_8_unsupported_non_auditd_without_rules_not_converted_to_normal():
    ev = {
        "id": "e8",
        "event_source": "generic_syslog",
        "ml_prediction": "Model Unavailable",
        "normalised_event": {"rule_matches": []},
    }
    res = classify_persisted_event(ev, [])
    assert res["classification"] is None
    assert res["evaluation_status"] == "partial_ml_unavailable"


def test_9_auditd_57_record_fixture_regression(tmp_path):
    """Self-contained 57-record Linux auditd regression (36 failed + 21 successful USER_AUTH).

    Removes any dependency on external user Downloads paths while preserving the
    exact strict assertions (57 total, 36 Suspicious, 21 Normal, 0 other).
    """
    sample_lines = []
    base_epoch = 1798732800
    # 36 failed USER_AUTH records across distinct IPs/users
    for i in range(36):
        ts = base_epoch + i * 20
        ip = f"203.0.113.{(i % 20) + 1}"
        user = f"user{i % 10}"
        sample_lines.append(
            f"type=USER_AUTH msg=audit({ts}.000:{100 + i}): pid={2000 + i} uid=0 auid=4294967295 "
            f"ses=4294967295 msg='op=PAM:authentication grantors=? acct=\"{user}\" "
            f"exe=\"/usr/sbin/sshd\" hostname={ip} addr={ip} terminal=ssh res=failed'"
        )
    # 21 successful USER_AUTH records across distinct IPs/users (no prior failure window match)
    for j in range(21):
        ts = base_epoch + 3600 + j * 120
        ip = f"198.51.100.{j + 1}"
        user = f"okuser{j}"
        sample_lines.append(
            f"type=USER_AUTH msg=audit({ts}.000:{300 + j}): pid={4000 + j} uid=0 auid=1000 "
            f"ses={50 + j} msg='op=PAM:authentication grantors=pam_unix acct=\"{user}\" "
            f"exe=\"/usr/sbin/sshd\" hostname={ip} addr={ip} terminal=ssh res=success'"
        )

    fixture = tmp_path / "auditd_57_record_regression.log"
    fixture.write_text("\n".join(sample_lines) + "\n", encoding="utf-8")

    lines = [ln for ln in fixture.read_text(encoding="utf-8", errors="replace").splitlines() if ln.strip()]
    records = [parse_linux_auditd_line(ln, record_index=i + 1) for i, ln in enumerate(lines)]
    assert len(records) == 57

    matches = DetectionService.evaluate_events(records)
    by_idx = {}
    for m in matches:
        by_idx.setdefault(m["record_index"], []).append(m)

    susp = 0
    norm = 0
    other = 0
    for rec in records:
        idx = rec["record_index"]
        ev = {
            "id": str(idx),
            "event_source": "linux_auditd",
            "ml_prediction": "Model Unavailable",
            "normalised_event": {"rule_matches": by_idx.get(idx, [])},
        }
        c = classify_persisted_event(ev, [])["classification"]
        if c == "Suspicious":
            susp += 1
        elif c == "Normal":
            norm += 1
        else:
            other += 1

    assert other == 0
    assert susp + norm == 57
    assert susp == 36
    assert norm == 21
