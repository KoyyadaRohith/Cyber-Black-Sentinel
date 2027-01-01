"""Tests for safe Linux auditd destination_ip extraction and enrichment."""

from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
sys.path.insert(0, str(ROOT))

from ml.preprocessing.parsers.linux_auditd_parser import (
    enrich_auditd_destinations,
    parse_linux_auditd_line,
)


def test_user_auth_source_ip_never_copied_to_destination_ip():
    line = (
        'type=USER_AUTH msg=audit(1798711200.100:42): pid=1001 uid=0 auid=4294967295 '
        'ses=4294967295 msg=\'op=PAM:authentication acct="root" addr=124.110.45.66 res=failed\''
    )
    rec = parse_linux_auditd_line(line, record_index=1)
    enrich_auditd_destinations([rec])
    assert rec["source_ip"] == "124.110.45.66"
    assert rec["destination_ip"] is None
    assert rec["extra"]["destination_ip_source"] is None


def test_enrich_using_trusted_monitored_host_metadata():
    line = (
        'type=USER_AUTH msg=audit(1798711200.200:43): pid=1002 uid=0 auid=4294967295 '
        'ses=4294967295 msg=\'op=PAM:authentication acct="admin" addr=20.82.118.251 res=failed\''
    )
    rec = parse_linux_auditd_line(line, record_index=1)
    enrich_auditd_destinations([rec], monitored_host_ip="10.0.0.25")
    assert rec["source_ip"] == "20.82.118.251"
    assert rec["destination_ip"] == "10.0.0.25"
    assert rec["extra"]["destination_ip_source"] == "monitored_host_metadata"


def test_enrich_using_related_audit_event_same_timestamp_and_serial():
    auth_rec = parse_linux_auditd_line(
        'type=USER_AUTH msg=audit(1798711200.300:99): pid=1003 uid=0 auid=4294967295 '
        'ses=4294967295 msg=\'op=PAM:authentication acct="alice" addr=198.51.100.12 res=success\'',
        record_index=1,
    )
    net_rec = parse_linux_auditd_line(
        'type=SYSCALL msg=audit(1798711200.300:99): pid=1003 laddr=192.168.56.10 success=yes',
        record_index=2,
    )
    enrich_auditd_destinations([auth_rec, net_rec])
    assert auth_rec["source_ip"] == "198.51.100.12"
    assert auth_rec["destination_ip"] == "192.168.56.10"
    assert auth_rec["extra"]["destination_ip_source"] == "related_audit_event"
    assert net_rec["extra"]["destination_ip_source"] == "explicit_record_field"


def test_enrich_using_related_session_telemetry_ignores_unset_session():
    auth_rec = parse_linux_auditd_line(
        'type=USER_AUTH msg=audit(1798711201.000:101): pid=1100 uid=0 auid=1000 ses=77 '
        'msg=\'op=PAM:authentication acct="bob" addr=203.0.113.5 res=success\'',
        record_index=1,
    )
    sess_rec = parse_linux_auditd_line(
        'type=USER_LOGIN msg=audit(1798711202.000:102): pid=1100 uid=0 auid=1000 ses=77 '
        'msg=\'op=login acct="bob" daddr=10.20.30.40 res=success\'',
        record_index=2,
    )
    unset_rec = parse_linux_auditd_line(
        'type=USER_AUTH msg=audit(1798711203.000:103): pid=1200 uid=0 auid=4294967295 ses=4294967295 '
        'msg=\'op=PAM:authentication acct="root" addr=198.51.100.99 res=failed\'',
        record_index=3,
    )
    enrich_auditd_destinations([auth_rec, sess_rec, unset_rec])
    assert auth_rec["destination_ip"] == "10.20.30.40"
    assert auth_rec["extra"]["destination_ip_source"] == "related_session_telemetry"
    # Invalid/unset session 4294967295 must NEVER be correlated
    assert unset_rec["destination_ip"] is None
    assert unset_rec["extra"]["destination_ip_source"] is None


def test_invalid_destination_ip_rejected_and_cleared():
    rec = parse_linux_auditd_line(
        'type=USER_AUTH msg=audit(1798711205.000:200): pid=2000 daddr=999.999.1.1 '
        'addr=198.51.100.8 acct="devuser" res=failed',
        record_index=1,
    )
    assert rec["source_ip"] == "198.51.100.8"
    assert rec["destination_ip"] is None
    enrich_auditd_destinations([rec], monitored_host_ip="not-an-ip")
    assert rec["destination_ip"] is None
    assert rec["extra"]["destination_ip_source"] is None
