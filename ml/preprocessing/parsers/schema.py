"""Normalized event schema and parsing result structures."""

from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

SCHEMA_VERSION = "1.0.0"

SUPPORTED_FORMATS = (
    "windows_event_jsonl",
    "zeek_jsonl",
    "linux_auditd",
    "csv_log",
)


@dataclass
class ParseResult:
    """Container for parsed log records and processing statistics."""

    detected_format: str
    schema_version: str = SCHEMA_VERSION
    records: List[Dict[str, Any]] = field(default_factory=list)
    total_lines: int = 0
    empty_lines: int = 0
    parsed_count: int = 0
    malformed_count: int = 0
    errors: List[str] = field(default_factory=list)


def make_base_record(
    source_format: str,
    raw_event: Any,
    record_index: Optional[int] = None,
) -> Dict[str, Any]:
    """Create a normalized event dictionary with nullable standard fields."""
    return {
        "schema_version": SCHEMA_VERSION,
        "source_format": source_format,
        "record_index": record_index,
        "event_timestamp": None,
        "event_id": None,
        "host": None,
        "username": None,
        "event_source": None,
        "event_type": None,
        "process_name": None,
        "parent_process": None,
        "command_line": None,
        "source_ip": None,
        "destination_ip": None,
        "source_port": None,
        "destination_port": None,
        "protocol": None,
        "raw_event": raw_event,
        "label": None,  # Preserved as None unless verified ground-truth exists
        "extra": {},
    }
