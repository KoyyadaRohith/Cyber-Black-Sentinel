"""Reproducible data-quality checks and cleaning for normalized log records."""

from dataclasses import dataclass, field
from datetime import datetime, timezone
import ipaddress
from typing import Any, Dict, List, Optional, Tuple
import pandas as pd


@dataclass
class CleaningReport:
    """Explicit audit log of cleaning operations (never silently drops records)."""

    input_count: int = 0
    output_count: int = 0
    duplicates_removed: int = 0
    invalid_timestamps: int = 0
    invalid_ips_cleared: int = 0
    invalid_ports_cleared: int = 0
    notes: List[str] = field(default_factory=list)


def parse_timestamp_utc(value: Any) -> Optional[pd.Timestamp]:
    """Parse ISO strings, Windows event timestamps, or Unix epoch numbers to UTC."""
    if value is None or value == "":
        return None
    if isinstance(value, (int, float)):
        try:
            return pd.Timestamp(datetime.fromtimestamp(float(value), tz=timezone.utc))
        except (ValueError, OSError, OverflowError):
            return None
    try:
        ts = pd.to_datetime(str(value), utc=True, errors="coerce")
        if pd.isna(ts):
            return None
        return ts
    except Exception:
        return None


def validate_ip(value: Any) -> Optional[str]:
    """Return canonical IP string if valid IPv4/IPv6, else None."""
    if value is None or value == "":
        return None
    try:
        return str(ipaddress.ip_address(str(value).strip()))
    except ValueError:
        return None


def validate_port(value: Any) -> Optional[int]:
    """Return integer port in [0, 65535] if valid, else None."""
    if value is None or value == "":
        return None
    try:
        port = int(value)
        return port if 0 <= port <= 65535 else None
    except (TypeError, ValueError):
        return None


def clean_normalized_records(
    records: List[Dict[str, Any]],
    deduplicate: bool = True,
) -> Tuple[pd.DataFrame, CleaningReport]:
    """Clean normalized records into a DataFrame with an explicit CleaningReport."""
    report = CleaningReport(input_count=len(records))
    if not records:
        return pd.DataFrame(), report

    cleaned_rows: List[Dict[str, Any]] = []
    seen_fingerprints = set()

    for rec in records:
        ts = parse_timestamp_utc(rec.get("event_timestamp"))
        if rec.get("event_timestamp") not in (None, "") and ts is None:
            report.invalid_timestamps += 1

        src_ip = validate_ip(rec.get("source_ip"))
        if rec.get("source_ip") not in (None, "") and src_ip is None:
            report.invalid_ips_cleared += 1

        dst_ip = validate_ip(rec.get("destination_ip"))
        if rec.get("destination_ip") not in (None, "") and dst_ip is None:
            report.invalid_ips_cleared += 1

        src_port = validate_port(rec.get("source_port"))
        if rec.get("source_port") not in (None, "") and src_port is None:
            report.invalid_ports_cleared += 1

        dst_port = validate_port(rec.get("destination_port"))
        if rec.get("destination_port") not in (None, "") and dst_port is None:
            report.invalid_ports_cleared += 1

        extra = rec.get("extra") or {}
        row = {
            "source_format": rec.get("source_format"),
            "record_index": rec.get("record_index"),
            "event_timestamp": ts,
            "event_id": rec.get("event_id"),
            "host": rec.get("host"),
            "username": rec.get("username"),
            "event_source": rec.get("event_source"),
            "event_type": rec.get("event_type"),
            "process_name": rec.get("process_name"),
            "parent_process": rec.get("parent_process"),
            "command_line": rec.get("command_line"),
            "source_ip": src_ip,
            "destination_ip": dst_ip,
            "source_port": src_port,
            "destination_port": dst_port,
            "protocol": rec.get("protocol"),
            "label": rec.get("label"),
        }
        for k, v in extra.items():
            row[f"extra_{k}"] = v

        if deduplicate:
            fp = (
                row["source_format"],
                str(row["event_timestamp"]),
                row["event_id"],
                row["host"],
                row["process_name"],
                row["command_line"],
                row["source_ip"],
                row["destination_ip"],
                row["source_port"],
                row["destination_port"],
            )
            if fp in seen_fingerprints:
                report.duplicates_removed += 1
                continue
            seen_fingerprints.add(fp)

        cleaned_rows.append(row)

    df = pd.DataFrame(cleaned_rows)
    report.output_count = len(df)
    if report.duplicates_removed:
        report.notes.append(
            f"Removed {report.duplicates_removed} exact-fingerprint duplicate records."
        )
    if report.invalid_timestamps:
        report.notes.append(
            f"Cleared {report.invalid_timestamps} unparseable timestamps to NaT."
        )
    return df, report
