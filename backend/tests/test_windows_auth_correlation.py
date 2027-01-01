"""Comprehensive tests for Windows authentication stateful correlation rules."""

from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
sys.path.insert(0, str(ROOT))

from app.services.detection_service import DetectionService


def _win_rec(idx, ev_id, ts, ip="198.51.100.10", user="alice"):
    return {
        "record_index": idx,
        "event_source": "Security",
        "event_id": str(ev_id),
        "event_timestamp": ts,
        "source_ip": ip,
        "username": user,
    }


def test_1_isolated_4625_no_match():
    assert DetectionService.evaluate_stateful_auth_patterns([_win_rec(1, 4625, "2027-01-01T00:00:00Z")]) == []


def test_2_four_failures_within_300s_no_burst():
    recs = [_win_rec(i, 4625, f"2027-01-01T00:0{i}:00Z") for i in range(1, 5)]
    matches = DetectionService.evaluate_stateful_auth_patterns(recs)
    assert not any(m["rule_code"] == "CBS-AUTH-SEQ-001" for m in matches)


def test_3_five_failures_within_300s_triggers_seq_001_with_backlinks():
    recs = [_win_rec(i, 4625, f"2027-01-01T00:00:{i*10:02d}Z") for i in range(1, 6)]
    matches = DetectionService.evaluate_stateful_auth_patterns(recs)
    seq1 = [m for m in matches if m["rule_code"] == "CBS-AUTH-SEQ-001"]
    assert len(seq1) == 1
    assert seq1[0]["severity"] == "Medium"
    assert seq1[0]["matched_evidence"]["related_record_indices"] == [1, 2, 3, 4, 5]

    priv_recs = [_win_rec(i, 4625, f"2027-01-01T00:00:{i*10:02d}Z", user="admin") for i in range(1, 6)]
    priv_seq1 = [m for m in DetectionService.evaluate_stateful_auth_patterns(priv_recs) if m["rule_code"] == "CBS-AUTH-SEQ-001"]
    assert priv_seq1[0]["severity"] == "High"


def test_4_five_failures_outside_300s_no_burst():
    recs = [_win_rec(i, 4625, f"2027-01-01T00:{(i-1)*2:02d}:00Z") for i in range(1, 6)]
    matches = DetectionService.evaluate_stateful_auth_patterns(recs)
    assert not any(m["rule_code"] == "CBS-AUTH-SEQ-001" for m in matches)


def test_5_three_failures_then_4624_success_within_600s():
    recs = [
        _win_rec(1, 4625, "2027-01-01T00:00:00Z"),
        _win_rec(2, 4625, "2027-01-01T00:01:00Z"),
        _win_rec(3, 4625, "2027-01-01T00:02:00Z"),
        _win_rec(4, 4624, "2027-01-01T00:03:00Z"),
    ]
    seq2 = [m for m in DetectionService.evaluate_stateful_auth_patterns(recs) if m["rule_code"] == "CBS-AUTH-SEQ-002"]
    assert len(seq2) == 1
    assert seq2[0]["severity"] == "High"
    assert seq2[0]["matched_evidence"]["related_record_indices"] == [1, 2, 3, 4]


def test_6_three_failures_without_success_no_seq_002():
    recs = [_win_rec(i, 4625, f"2027-01-01T00:0{i}:00Z") for i in range(1, 4)]
    assert not any(m["rule_code"] == "CBS-AUTH-SEQ-002" for m in DetectionService.evaluate_stateful_auth_patterns(recs))


def test_7_three_failures_two_users_triggers_spray():
    recs = [
        _win_rec(1, 4625, "2027-01-01T00:00:00Z", user="alice"),
        _win_rec(2, 4625, "2027-01-01T00:05:00Z", user="bob"),
        _win_rec(3, 4625, "2027-01-01T00:10:00Z", user="alice"),
    ]
    seq3 = [m for m in DetectionService.evaluate_stateful_auth_patterns(recs) if m["rule_code"] == "CBS-AUTH-SEQ-003"]
    assert len(seq3) == 1
    assert seq3[0]["severity"] == "High"
    assert seq3[0]["matched_evidence"]["targeted_usernames"] == ["alice", "bob"]


def test_8_three_failures_single_user_no_spray():
    recs = [_win_rec(i, 4625, f"2027-01-01T00:0{i}:00Z", user="alice") for i in range(1, 4)]
    assert not any(m["rule_code"] == "CBS-AUTH-SEQ-003" for m in DetectionService.evaluate_stateful_auth_patterns(recs))


def test_9_missing_ip_or_username_excluded():
    recs = [_win_rec(i, 4625, f"2027-01-01T00:00:{i*5:02d}Z", ip=None) for i in range(1, 7)]
    assert DetectionService.evaluate_stateful_auth_patterns(recs) == []
    recs2 = [_win_rec(i, 4625, f"2027-01-01T00:00:{i*5:02d}Z", user=None) for i in range(1, 7)]
    assert DetectionService.evaluate_stateful_auth_patterns(recs2) == []


def test_10_out_of_order_timestamps_sorted_correctly():
    recs = [
        _win_rec(4, 4624, "2027-01-01T00:03:00Z"),
        _win_rec(2, 4625, "2027-01-01T00:01:00Z"),
        _win_rec(1, 4625, "2027-01-01T00:00:00Z"),
        _win_rec(3, 4625, "2027-01-01T00:02:00Z"),
    ]
    seq2 = [m for m in DetectionService.evaluate_stateful_auth_patterns(recs) if m["rule_code"] == "CBS-AUTH-SEQ-002"]
    assert len(seq2) == 1
    assert seq2[0]["record_index"] == 4


def test_11_windows_and_linux_never_cross_correlate():
    recs = [
        _win_rec(1, 4625, "2027-01-01T00:00:00Z", ip="203.0.113.5", user="alice"),
        _win_rec(2, 4625, "2027-01-01T00:01:00Z", ip="203.0.113.5", user="alice"),
        {
            "record_index": 3,
            "event_source": "linux_auditd",
            "event_type": "USER_AUTH",
            "event_id": "900",
            "event_timestamp": "2027-01-01T00:02:00Z",
            "source_ip": "203.0.113.5",
            "username": "alice",
            "extra": {"res": "failed"},
        },
        _win_rec(4, 4624, "2027-01-01T00:03:00Z", ip="203.0.113.5", user="alice"),
    ]
    assert not any(m["rule_code"] == "CBS-AUTH-SEQ-002" for m in DetectionService.evaluate_stateful_auth_patterns(recs))
