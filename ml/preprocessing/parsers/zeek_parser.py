"""Parser for Zeek JSONL network telemetry logs."""

import json
from typing import Any, Dict, Optional

from ml.preprocessing.parsers.schema import make_base_record


def parse_zeek_line(line: str, record_index: Optional[int] = None) -> Dict[str, Any]:
    """Parse a single Zeek JSONL line into the normalized event schema."""
    obj = json.loads(line)
    if not isinstance(obj, dict):
        raise ValueError("Expected JSON object for Zeek record.")

    rec = make_base_record("zeek_jsonl", raw_event=obj, record_index=record_index)
    rec["event_timestamp"] = obj.get("ts")
    rec["event_id"] = obj.get("uid")
    rec["host"] = obj.get("@system")
    rec["event_source"] = obj.get("@proc", "zeek")
    rec["event_type"] = obj.get("@stream")
    rec["source_ip"] = obj.get("id_orig_h")
    rec["destination_ip"] = obj.get("id_resp_h")
    rec["source_port"] = obj.get("id_orig_p")
    rec["destination_port"] = obj.get("id_resp_p")
    rec["protocol"] = obj.get("proto")

    rec["extra"] = {
        "stream": obj.get("@stream"),
        "service": obj.get("service"),
        "conn_state": obj.get("conn_state"),
        "history": obj.get("history"),
        "duration": obj.get("duration"),
        "orig_bytes": obj.get("orig_bytes"),
        "resp_bytes": obj.get("resp_bytes"),
        "orig_pkts": obj.get("orig_pkts"),
        "resp_pkts": obj.get("resp_pkts"),
        "orig_ip_bytes": obj.get("orig_ip_bytes"),
        "resp_ip_bytes": obj.get("resp_ip_bytes"),
        "missed_bytes": obj.get("missed_bytes"),
        "rtt": obj.get("rtt"),
    }
    return rec
