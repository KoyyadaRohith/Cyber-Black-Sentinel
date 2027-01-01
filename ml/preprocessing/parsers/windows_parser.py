"""Parser for OTRF Windows Event / Sysmon JSONL logs."""

import json
from typing import Any, Dict, Optional

from ml.preprocessing.parsers.schema import make_base_record


def _first_present(obj: Dict[str, Any], *keys: str) -> Any:
    for k in keys:
        if k in obj and obj[k] not in (None, ""):
            return obj[k]
    return None


_WINDOWS_EVENT_NAMES = {
    "4624": "Successful Logon",
    "4625": "Failed Logon",
    "4634": "Logoff",
    "4647": "User Initiated Logoff",
    "4648": "Explicit Credential Logon",
    "4688": "Process Creation",
}


def parse_windows_event_line(line: str, record_index: Optional[int] = None) -> Dict[str, Any]:
    """Parse a single Windows/Sysmon JSONL line into the normalized event schema."""
    obj = json.loads(line)
    if not isinstance(obj, dict):
        raise ValueError("Expected JSON object for Windows event record.")

    rec = make_base_record("windows_event_jsonl", raw_event=obj, record_index=record_index)
    rec["event_timestamp"] = _first_present(
        obj, "@timestamp", "EventTime", "UtcTime", "TimeCreated"
    )
    event_id = _first_present(obj, "EventID")
    rec["event_id"] = str(event_id) if event_id is not None else None
    rec["host"] = _first_present(obj, "Hostname", "Computer", "host")
    rec["username"] = _first_present(
        obj, "TargetUserName", "SubjectUserName", "User", "AccountName"
    )
    rec["event_source"] = _first_present(obj, "Channel", "SourceName")
    raw_event_type = _first_present(obj, "EventType", "Task", "Level")
    rec["event_type"] = raw_event_type if raw_event_type is not None else _WINDOWS_EVENT_NAMES.get(rec["event_id"])
    rec["process_name"] = _first_present(obj, "Image", "TargetImage", "ProcessName", "NewProcessName")
    rec["parent_process"] = _first_present(obj, "ParentImage", "SourceImage", "ParentProcessName")
    rec["command_line"] = _first_present(obj, "CommandLine", "ParentCommandLine")
    rec["source_ip"] = _first_present(obj, "SourceIp", "IpAddress")
    rec["destination_ip"] = _first_present(obj, "DestinationIp")
    rec["source_port"] = _first_present(obj, "SourcePort", "IpPort")
    rec["destination_port"] = _first_present(obj, "DestinationPort")
    rec["protocol"] = _first_present(obj, "Protocol")

    rec["extra"] = {
        "channel": obj.get("Channel"),
        "source_name": obj.get("SourceName"),
        "task": obj.get("Task"),
        "level": obj.get("Level") or obj.get("SeverityValue"),
        "keywords": obj.get("Keywords"),
        "process_id": obj.get("ProcessId") or obj.get("ExecutionProcessID"),
        "granted_access": obj.get("GrantedAccess"),
        "message_length": len(str(obj.get("Message", ""))),
    }
    return rec
