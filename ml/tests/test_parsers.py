"""Unit tests for automatic format detection and modular log parsers."""

from ml.preprocessing.parsers.detector import detect_format_from_lines
from ml.preprocessing.parsers.registry import parse_lines


def test_windows_event_jsonl_parsing():
    lines = [
        '{"EventID": 4688, "Channel": "Security", "Hostname": "dc01.corp.local", "EventTime": "2020-08-06 02:26:33", "CommandLine": "whoami.exe", "SubjectUserName": "SYSTEM"}',
        '{"EventID": 1, "Channel": "Microsoft-Windows-Sysmon/Operational", "@timestamp": "2020-08-06T02:26:35Z", "Image": "C:\\\\Windows\\\\System32\\\\cmd.exe"}',
    ]
    res = parse_lines(lines)
    assert res.detected_format == "windows_event_jsonl"
    assert res.parsed_count == 2
    assert res.malformed_count == 0
    assert res.records[0]["event_id"] == "4688"
    assert res.records[0]["label"] is None
    assert res.records[1]["process_name"].endswith("cmd.exe")


def test_zeek_jsonl_parsing():
    lines = [
        '{"@stream": "conn", "@system": "sensor1", "ts": 1588205199.82, "uid": "C123", "id_orig_h": "10.0.1.6", "id_orig_p": 54243, "id_resp_h": "10.0.0.4", "id_resp_p": 53, "proto": "udp", "service": "dns", "duration": 0.002}'
    ]
    res = parse_lines(lines)
    assert res.detected_format == "zeek_jsonl"
    assert res.parsed_count == 1
    assert res.records[0]["source_ip"] == "10.0.1.6"
    assert res.records[0]["destination_port"] == 53


def test_linux_auditd_parsing():
    lines = [
        'type=SYSCALL msg=audit(1604996384.965:93777): arch=c000003e syscall=59 success=yes exit=0 ppid=29002 pid=2168 uid=1000 exe="/usr/bin/dd"'
    ]
    res = parse_lines(lines)
    assert res.detected_format == "linux_auditd"
    assert res.parsed_count == 1
    assert res.records[0]["event_id"] == "93777"
    assert res.records[0]["process_name"] == "/usr/bin/dd"


def test_empty_and_unsupported_inputs():
    empty_res = parse_lines(["", "   "])
    assert empty_res.detected_format == "unsupported"
    assert empty_res.parsed_count == 0

    unk_res = parse_lines(["random plain text without structure"])
    assert unk_res.detected_format == "unsupported"
    assert len(unk_res.errors) > 0


def test_malformed_record_handling():
    lines = [
        '{"EventID": 4624, "Channel": "Security", "EventTime": "2020-08-06 02:26:33"}',
        '{"EventID": 4624, broken json',
    ]
    res = parse_lines(lines)
    assert res.detected_format == "windows_event_jsonl"
    assert res.parsed_count == 1
    assert res.malformed_count == 1
    assert detect_format_from_lines(lines) == "windows_event_jsonl"
