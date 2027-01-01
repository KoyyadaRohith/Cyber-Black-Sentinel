"""Comprehensive tests for Linux auditd rules, stateful auth thresholds, and dedupe."""

import io
from tests.conftest import make_jwt


def _auth(app, uid: str):
    return {"Authorization": f"Bearer {make_jwt(app, uid)}"}


def _audit_line(epoch: float, serial: int, acct=None, addr=None, res="failed", op="PAM:authentication"):
    parts = [f"op={op}"]
    if acct is not None:
        parts.append(f"acct={acct}")
    if addr is not None:
        parts.append(f"addr={addr}")
    if res is not None:
        parts.append(f"res={res}")
    msg = " ".join(parts)
    return f"type=USER_AUTH msg=audit({epoch:.3f}:{serial}): pid=1000 uid=0 msg='{msg}'"


def test_linux_auditd_all_scenarios_and_dedupe(client, app):
    headers = _auth(app, "analyst-auditd-full")
    base = 1798344000.0

    lines = [
        # 1. Isolated failed login (Needs Review, NOT Suspicious)
        _audit_line(base + 1, 1001, acct="alice", addr="198.51.100.10", res="failed"),
        # 2. Repeated failed logins (5 distinct failures within 5 min -> CBS-AUTH-SEQ-001 Suspicious)
        _audit_line(base + 10, 1002, acct="root", addr="203.0.113.50", res="failed"),
        _audit_line(base + 20, 1003, acct="root", addr="203.0.113.50", res="failed"),
        # Duplicate of 1003 must NOT be double-counted!
        _audit_line(base + 20, 1003, acct="root", addr="203.0.113.50", res="failed"),
        _audit_line(base + 30, 1004, acct="root", addr="203.0.113.50", res="failed"),
        _audit_line(base + 40, 1005, acct="root", addr="203.0.113.50", res="failed"),
        _audit_line(base + 50, 1006, acct="root", addr="203.0.113.50", res="failed"),
        # 3. Failed-then-successful login (after >= 3 failures within 10 min -> CBS-AUTH-SEQ-002)
        _audit_line(base + 60, 1007, acct="root", addr="203.0.113.50", res="success"),
        # 4. Successful login without prior failures -> Not Fully Evaluated
        _audit_line(base + 70, 1008, acct="bob", addr="192.0.2.20", res="success"),
        # 5. Failed logins from DIFFERENT source IPs -> no burst
        _audit_line(base + 80, 1009, acct="carol", addr="192.0.2.31", res="failed"),
        _audit_line(base + 90, 1010, acct="carol", addr="192.0.2.32", res="failed"),
        _audit_line(base + 100, 1011, acct="carol", addr="192.0.2.33", res="failed"),
        # 6. Failed logins involving DIFFERENT usernames (same IP) -> CBS-AUTH-SEQ-003 spray
        _audit_line(base + 110, 1012, acct="u1", addr="198.51.100.99", res="failed"),
        _audit_line(base + 120, 1013, acct="u2", addr="198.51.100.99", res="failed"),
        _audit_line(base + 130, 1014, acct="u3", addr="198.51.100.99", res="failed"),
        # 7. Missing source IP -> no stateful burst grouping
        _audit_line(base + 140, 1015, acct="dave", addr=None, res="failed"),
        _audit_line(base + 145, 1016, acct="dave", addr=None, res="failed"),
        _audit_line(base + 150, 1017, acct="dave", addr=None, res="failed"),
        # 8. Invalid/unknown authentication result -> 0 rule matches
        _audit_line(base + 160, 1018, acct="eve", addr="192.0.2.55", res="unknown_status"),
        # 9. Invalid account op -> CBS-AUDITD-003 (Needs Review)
        _audit_line(base + 170, 1019, acct="ghost", addr="192.0.2.77", res="failed", op="PAM:invalid_user"),
    ]

    payload = ("\n".join(lines) + "\n").encode("utf-8")
    res = client.post(
        "/api/v1/log-analysis/jobs",
        data={"file": (io.BytesIO(payload), "auditd_full_suite.log")},
        content_type="multipart/form-data",
        headers=headers,
    )
    assert res.status_code == 201
    job = res.get_json()["data"]
    job_id = job["id"]
    assert job["detected_format"] == "linux_auditd"
    assert job["summary"]["ml_supported"] is False

    events = client.get(f"/api/v1/log-analysis/jobs/{job_id}/events?limit=100", headers=headers).get_json()["data"]
    by_eid = {}
    for e in events:
        by_eid.setdefault(e["event_id"], e)

    for ev in events:
        assert ev["ml_prediction"] == "Model Unavailable"
        assert ev["anomaly_score"] is None

    # 1. Isolated failure matches CBS-AUDITD-001 -> Suspicious (retaining actual low severity)
    assert by_eid["1001"]["normalised_event"]["detection_classification"] == "Suspicious"
    assert by_eid["1001"]["normalised_event"]["severity"] == "low"
    assert by_eid["1001"]["normalised_event"]["evaluation_status"] == "rule_only_completed"

    # 2. 4th distinct failure (1005) must NOT trigger 5-failure burst (duplicate 1003 ignored!)
    assert "CBS-AUTH-SEQ-001" not in [rm["rule_code"] for rm in by_eid["1005"]["normalised_event"]["rule_matches"]]
    # 5th distinct failure (1006) MUST trigger CBS-AUTH-SEQ-001
    assert by_eid["1006"]["normalised_event"]["detection_classification"] == "Suspicious"
    assert "CBS-AUTH-SEQ-001" in [rm["rule_code"] for rm in by_eid["1006"]["normalised_event"]["rule_matches"]]

    # 3. Failed-then-success (1007) -> CBS-AUTH-SEQ-002 Suspicious
    assert by_eid["1007"]["normalised_event"]["detection_classification"] == "Suspicious"
    assert "CBS-AUTH-SEQ-002" in [rm["rule_code"] for rm in by_eid["1007"]["normalised_event"]["rule_matches"]]

    # 4. Success without prior failures & zero rule matches -> Normal (deterministic rules completed)
    assert by_eid["1008"]["normalised_event"]["detection_classification"] == "Normal"
    assert by_eid["1008"]["normalised_event"]["evaluation_status"] == "rule_only_completed"

    # 5. Different source IPs -> no CBS-AUTH-SEQ-001
    for eid in ("1009", "1010", "1011"):
        assert "CBS-AUTH-SEQ-001" not in [rm["rule_code"] for rm in by_eid[eid]["normalised_event"]["rule_matches"]]

    # 6. Same IP, 3 distinct users -> CBS-AUTH-SEQ-003 (spray) on 1014
    assert "CBS-AUTH-SEQ-003" in [rm["rule_code"] for rm in by_eid["1014"]["normalised_event"]["rule_matches"]]

    # 7. Missing source IP -> no stateful burst
    for eid in ("1015", "1016", "1017"):
        assert "CBS-AUTH-SEQ-001" not in [rm["rule_code"] for rm in by_eid[eid]["normalised_event"]["rule_matches"]]

    # 8. Unknown auth result -> 0 rule matches
    assert by_eid["1018"]["normalised_event"]["rule_matches"] == []

    # 9. Invalid account op -> CBS-AUDITD-003 (Needs Review)
    assert "CBS-AUDITD-003" in [rm["rule_code"] for rm in by_eid["1019"]["normalised_event"]["rule_matches"]]
