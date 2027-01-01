"""Parser for structured CSV security logs."""

import csv
import io
from typing import Any, Dict, List, Optional

from ml.preprocessing.parsers.schema import ParseResult, make_base_record

_COLUMN_ALIASES = {
    "event_timestamp": ("event_timestamp", "timestamp", "eventtime", "event_time", "time", "datetime", "date", "ts", "created_at", "log_time"),
    "event_source": ("event_source", "source", "channel", "log_source", "service", "app"),
    "event_type": ("event_type", "type", "action", "event", "category", "activity", "status"),
    "event_id": ("event_id", "eventid", "id", "code", "rule_id"),
    "host": ("hostname", "host", "computer", "device", "server", "machine"),
    "username": ("username", "user", "account", "acct", "src_user", "actor", "subject"),
    "source_ip": ("source_ip", "src_ip", "src", "srcip", "client_ip", "remote_ip", "ip", "ip_address"),
    "destination_ip": ("destination_ip", "dst_ip", "dest_ip", "dst", "dstip", "target_ip"),
    "source_port": ("source_port", "src_port", "sport", "srcport"),
    "destination_port": ("destination_port", "dst_port", "dest_port", "dport", "dstport"),
    "protocol": ("protocol", "proto", "transport"),
    "process_name": ("process_name", "process", "exe", "image", "program"),
    "command_line": ("command_line", "cmdline", "command", "cmd"),
}

_KNOWN_HEADERS = {alias for aliases in _COLUMN_ALIASES.values() for alias in aliases}


def _safe_int(val: Any) -> Optional[int]:
    if val is None or str(val).strip() == "":
        return None
    try:
        return int(float(str(val).strip()))
    except ValueError:
        return None


def looks_like_csv_log(lines: List[str]) -> bool:
    """Return True if non-empty lines look like a CSV log with a header row."""
    non_empty = [l.strip() for l in lines if l.strip()]
    if len(non_empty) < 2:
        return False
    first = non_empty[0]
    if first.startswith("{") or first.startswith("type=") or "," not in first:
        return False
    try:
        headers = next(csv.reader([first]), [])
    except csv.Error:
        return False
    cleaned = [h.lstrip("\ufeff").strip().lower().replace(" ", "_") for h in headers if h.strip()]
    if len(cleaned) < 2:
        return False
    return any(h in _KNOWN_HEADERS for h in cleaned)


def parse_csv_lines(lines: List[str], max_errors: int = 50) -> ParseResult:
    """Parse structured CSV lines into normalized event records."""
    result = ParseResult(detected_format="csv_log", total_lines=len(lines))
    non_empty_text = "\n".join(l for l in lines if l.strip())
    if not non_empty_text:
        result.empty_lines = len(lines)
        result.errors.append("CSV file is empty.")
        return result

    reader = csv.DictReader(io.StringIO(non_empty_text))
    if not reader.fieldnames:
        result.errors.append("CSV file is missing a header row.")
        return result

    for idx, row in enumerate(reader, start=1):
        if not row or all((v is None or not str(v).strip()) for v in row.values()):
            result.empty_lines += 1
            continue
        try:
            lowered = {
                str(k).lstrip("\ufeff").strip().lower().replace(" ", "_"): (str(v).strip() if v is not None else "")
                for k, v in row.items()
                if k is not None
            }

            def _pick(field: str) -> Optional[str]:
                for alias in _COLUMN_ALIASES[field]:
                    val = lowered.get(alias)
                    if val:
                        return val
                if field == "event_timestamp":
                    for k, v in lowered.items():
                        if v and ("timestamp" in k or k.endswith("_time") or k.endswith("_date") or k.startswith("utc")):
                            return v
                return None

            mapped_keys = {alias for aliases in _COLUMN_ALIASES.values() for alias in aliases}
            extra_fields = {k: v for k, v in lowered.items() if k not in mapped_keys and v != ""}

            rec = make_base_record("csv_log", raw_event=dict(row), record_index=idx)
            rec["event_timestamp"] = _pick("event_timestamp")
            rec["event_source"] = _pick("event_source") or "csv_log"
            rec["event_type"] = _pick("event_type")
            rec["event_id"] = _pick("event_id")
            rec["host"] = _pick("host")
            rec["username"] = _pick("username")
            rec["source_ip"] = _pick("source_ip")
            rec["destination_ip"] = _pick("destination_ip")
            rec["source_port"] = _safe_int(_pick("source_port"))
            rec["destination_port"] = _safe_int(_pick("destination_port"))
            rec["protocol"] = _pick("protocol")
            rec["process_name"] = _pick("process_name")
            rec["command_line"] = _pick("command_line")
            rec["extra"] = extra_fields
            result.records.append(rec)
            result.parsed_count += 1
        except Exception as exc:
            result.malformed_count += 1
            if len(result.errors) < max_errors:
                result.errors.append(f"Row {idx}: {exc}")

    return result
