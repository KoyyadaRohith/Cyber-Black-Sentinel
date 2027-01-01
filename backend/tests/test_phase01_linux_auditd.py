"""Phase 01 unit & regression tests for Linux auditd parsing, grouping, and causal features."""

import pytest

from ml.feature_engineering.linux_auditd_features import extract_linux_auditd_features
from ml.preprocessing.parsers.linux_auditd_parser import (
    SUPPORTED_AUDITD_EVENT_TYPES,
    group_auditd_records,
    parse_linux_auditd_line,
)


def test_supported_event_types_and_extended_fields():
    expected_types = {
        "USER_AUTH",
        "USER_LOGIN",
        "USER_START",
        "USER_END",
        "USER_CMD",
        "EXECVE",
        "SYSCALL",
        "CRED_ACQ",
        "CRED_DISP",
        "ADD_USER",
        "DEL_USER",
    }
    assert expected_types.issubset(SUPPORTED_AUDITD_EVENT_TYPES)

    line = (
        'type=USER_AUTH msg=audit(1735552800.123:4201): pid=8123 ppid=1 uid=0 auid=1000 euid=0 ses=42 '
        'msg=\'op=PAM:authentication grantors=pam_unix acct="root" exe="/usr/sbin/sshd" '
        'hostname=srv-web-01 addr=2001:db8::42 sport=54321 terminal=ssh res=failed\''
    )
    rec = parse_linux_auditd_line(line, record_index=1)
    assert rec["event_type"] == "USER_AUTH"
    assert rec["event_id"] == "4201"
    assert rec["event_timestamp"] == pytest.approx(1735552800.123)
    assert rec["host"] == "srv-web-01"
    assert rec["username"] == "root"
    assert rec["source_ip"] == "2001:db8::42"  # IPv6 preserved
    assert rec["source_port"] == 54321
    assert rec["process_name"] == "/usr/sbin/sshd"
    assert rec["extra"]["pid"] == "8123"
    assert rec["extra"]["ppid"] == "1"
    assert rec["extra"]["uid"] == "0"
    assert rec["extra"]["auid"] == "1000"
    assert rec["extra"]["euid"] == "0"
    assert rec["extra"]["ses"] == "42"
    assert rec["extra"]["terminal"] == "ssh"
    assert rec["extra"]["res"] == "failed"
    assert rec["extra"]["auth_result"] == "Failed"
    assert rec["extra"]["supported_event_type"] is True
    # Must NEVER fabricate Windows AD fields
    assert "auth_type" not in rec
    assert "logon_type" not in rec


def test_execve_and_malformed_line_handling():
    execve_line = (
        'type=EXECVE msg=audit(1735552900.000:5001): argc=3 a0="sudo" a1="cat" a2="/etc/shadow"'
    )
    rec = parse_linux_auditd_line(execve_line, record_index=1)
    assert rec["event_type"] == "EXECVE"
    assert rec["command_line"] == "sudo cat /etc/shadow"

    with pytest.raises(ValueError):
        parse_linux_auditd_line("not a valid auditd record line")


def test_group_auditd_records_combines_same_serial_only():
    r1 = parse_linux_auditd_line(
        'type=SYSCALL msg=audit(1735553000.000:6001): arch=c000003e syscall=59 success=yes pid=999 uid=0 exe="/usr/bin/ls" terminal=pts/0',
        record_index=1,
    )
    r2 = parse_linux_auditd_line(
        'type=EXECVE msg=audit(1735553000.000:6001): argc=2 a0="ls" a1="-la"',
        record_index=2,
    )
    r3 = parse_linux_auditd_line(
        'type=USER_AUTH msg=audit(1735553005.000:6002): acct="alice" addr=198.51.100.7 res=success',
        record_index=3,
    )

    grouped = group_auditd_records([r1, r2, r3])
    assert len(grouped) == 2
    assert grouped[0]["event_id"] == "6001"
    assert grouped[0]["process_name"] == "/usr/bin/ls"
    assert grouped[0]["command_line"] == "ls -la"
    assert len(grouped[0]["extra"]["raw_records"]) == 2
    assert grouped[0]["extra"]["event_types"] == ["SYSCALL", "EXECVE"]
    assert grouped[1]["event_id"] == "6002"
    assert grouped[1]["username"] == "alice"


def test_causal_linux_auditd_features_no_future_leakage():
    records = [
        parse_linux_auditd_line(
            'type=USER_AUTH msg=audit(1735554000.000:1): acct="root" addr=203.0.113.10 res=failed',
            record_index=1,
        ),
        parse_linux_auditd_line(
            'type=USER_AUTH msg=audit(1735554030.000:2): acct="admin" addr=203.0.113.10 res=failed',
            record_index=2,
        ),
        parse_linux_auditd_line(
            'type=USER_AUTH msg=audit(1735554060.000:3): acct="root" addr=203.0.113.10 res=success',
            record_index=3,
        ),
        # Missing source IP must NOT group with prior events
        parse_linux_auditd_line(
            'type=USER_AUTH msg=audit(1735554090.000:4): acct="dave" res=failed',
            record_index=4,
        ),
    ]

    feats = extract_linux_auditd_features(records, window_seconds=300)
    assert len(feats) == 4

    # Event 1 sees zero prior events (strictly causal)
    assert feats[0]["src_auth_count_300s"] == 0
    assert feats[0]["src_failed_auth_count_300s"] == 0
    assert feats[0]["is_privileged_user"] == 1
    assert feats[0]["prior_fail_then_success"] == 0
    assert "auth_type" not in feats[0]
    assert "logon_type" not in feats[0]

    # Event 2 sees only event 1
    assert feats[1]["src_auth_count_300s"] == 1
    assert feats[1]["src_failed_auth_count_300s"] == 1
    assert feats[1]["src_unique_users_300s"] == 1
    assert feats[1]["time_since_last_src_auth"] == pytest.approx(30.0)

    # Event 3 sees prior failure for (203.0.113.10, root) -> prior_fail_then_success == 1
    assert feats[2]["src_auth_count_300s"] == 2
    assert feats[2]["src_unique_users_300s"] == 2
    assert feats[2]["prior_fail_then_success"] == 1

    # Event 4 has missing source_ip -> isolated
    assert feats[3]["has_source_ip"] == 0
    assert feats[3]["src_auth_count_300s"] == 0
