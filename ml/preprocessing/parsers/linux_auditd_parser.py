"""Parser and event-grouping utilities for Linux auditd plain-text key-value logs."""

import ipaddress
import re
from typing import Any, Dict, List, Optional, Tuple

from ml.preprocessing.parsers.schema import make_base_record

SUPPORTED_AUDITD_EVENT_TYPES = frozenset(
    {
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
)

_AUDIT_HEADER_RE = re.compile(
    r"^type=(?P<rec_type>[A-Z0-9_]+)\s+msg=audit\((?P<epoch>\d+(?:\.\d+)?):(?P<serial>\d+)\):\s*(?P<rest>.*)$"
)
_KV_RE = re.compile(r'([A-Za-z0-9_]+)=("(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|\S+)')


def _clean_val(val: Optional[str]) -> Optional[str]:
    if val is None:
        return None
    cleaned = val.strip().strip('"').strip("'")
    if not cleaned or cleaned in ("?", "(null)", "none", "unset"):
        return None
    return cleaned


def _valid_ip(val: Optional[str]) -> Optional[str]:
    cleaned = _clean_val(val)
    if not cleaned:
        return None
    try:
        return str(ipaddress.ip_address(cleaned))
    except ValueError:
        return None


def _valid_port(val: Optional[str]) -> Optional[int]:
    cleaned = _clean_val(val)
    if cleaned and cleaned.isdigit():
        p = int(cleaned)
        if 0 <= p <= 65535:
            return p
    return None


def parse_linux_auditd_line(line: str, record_index: Optional[int] = None) -> Dict[str, Any]:
    """Parse a single Linux auditd line into the normalized event schema.

    Never fabricates missing fields or Windows-specific AD fields (auth_type, logon_type).
    """
    match = _AUDIT_HEADER_RE.match(line.strip())
    if not match:
        raise ValueError("Line does not match Linux auditd format.")

    rec_type = match.group("rec_type")
    epoch = float(match.group("epoch"))
    serial = match.group("serial")
    rest = match.group("rest")

    kv: Dict[str, str] = {}
    for k, v in _KV_RE.findall(rest):
        kv[k] = v.strip('"').strip("'")

    # Unwrap nested single-quoted msg='op=... acct=... hostname=... addr=... res=...'
    nested_msg = kv.get("msg")
    if nested_msg and "=" in nested_msg:
        for k, v in _KV_RE.findall(nested_msg):
            kv.setdefault(k, v.strip('"').strip("'"))

    # Build command line from cmd=... or EXECVE a0/a1/... arguments
    command_line = _clean_val(kv.get("cmd"))
    if not command_line and rec_type == "EXECVE":
        arg_keys = sorted(
            (k for k in kv if re.fullmatch(r"a\d+", k)),
            key=lambda k: int(k[1:]),
        )
        if arg_keys:
            command_line = " ".join(kv[k] for k in arg_keys if _clean_val(kv[k]))

    hostname = (
        _clean_val(kv.get("hostname"))
        or _clean_val(kv.get("node"))
        or _clean_val(kv.get("host"))
    )
    source_ip = (
        _valid_ip(kv.get("addr"))
        or _valid_ip(kv.get("src"))
        or _valid_ip(kv.get("saddr"))
        or _valid_ip(kv.get("rhost"))
    )
    source_port = _valid_port(kv.get("sport")) or _valid_port(kv.get("src_port"))
    destination_ip = (
        _valid_ip(kv.get("dst"))
        or _valid_ip(kv.get("daddr"))
        or _valid_ip(kv.get("dest"))
        or _valid_ip(kv.get("dst_ip"))
        or _valid_ip(kv.get("dest_ip"))
        or _valid_ip(kv.get("destination_ip"))
        or _valid_ip(kv.get("laddr"))
        or _valid_ip(kv.get("local_addr"))
    )
    destination_ip_source = "explicit_record_field" if destination_ip else None
    destination_port = (
        _valid_port(kv.get("dport"))
        or _valid_port(kv.get("dest_port"))
        or _valid_port(kv.get("port"))
    )
    protocol = _clean_val(kv.get("proto")) or _clean_val(kv.get("protocol"))
    username = (
        _clean_val(kv.get("acct"))
        or _clean_val(kv.get("user"))
        or _clean_val(kv.get("uid"))
        or _clean_val(kv.get("auid"))
    )
    process_name = _clean_val(kv.get("exe")) or _clean_val(kv.get("comm"))

    res_low = (_clean_val(kv.get("res")) or "").lower()
    succ_low = (_clean_val(kv.get("success")) or "").lower()
    if res_low == "failed" or succ_low == "no":
        auth_result: Optional[str] = "Failed"
    elif res_low == "success" or succ_low == "yes":
        auth_result = "Successful"
    else:
        auth_result = None

    rec = make_base_record("linux_auditd", raw_event=line.strip(), record_index=record_index)
    rec["event_timestamp"] = epoch
    rec["event_id"] = serial
    rec["event_source"] = "linux_auditd"
    rec["event_type"] = rec_type
    rec["host"] = hostname
    rec["source_ip"] = source_ip
    rec["source_port"] = source_port
    rec["destination_ip"] = destination_ip
    rec["destination_port"] = destination_port
    rec["protocol"] = protocol
    rec["username"] = username
    rec["process_name"] = process_name
    rec["command_line"] = command_line
    rec["extra"] = {
        "syscall": _clean_val(kv.get("syscall")),
        "arch": _clean_val(kv.get("arch")),
        "success": _clean_val(kv.get("success")),
        "exit": _clean_val(kv.get("exit")),
        "pid": _clean_val(kv.get("pid")),
        "ppid": _clean_val(kv.get("ppid")),
        "auid": _clean_val(kv.get("auid")),
        "uid": _clean_val(kv.get("uid")),
        "euid": _clean_val(kv.get("euid")),
        "ses": _clean_val(kv.get("ses")),
        "op": _clean_val(kv.get("op")),
        "res": _clean_val(kv.get("res")),
        "auth_result": auth_result,
        "terminal": _clean_val(kv.get("terminal")),
        "grantors": _clean_val(kv.get("grantors")),
        "unit": _clean_val(kv.get("unit")),
        "cwd": _clean_val(kv.get("cwd")),
        "destination_ip_source": destination_ip_source,
        "supported_event_type": rec_type in SUPPORTED_AUDITD_EVENT_TYPES,
    }
    return rec


def group_auditd_records(records: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Group multi-record Linux auditd events sharing exact (event_timestamp, event_id).

    - Preserves every individual raw line inside `extra["raw_records"]`.
    - Never merges unrelated events (records without both timestamp and event_id stay separate).
    - Never fabricates missing fields.
    """
    grouped: List[Dict[str, Any]] = []
    by_key: Dict[Tuple[float, str], Dict[str, Any]] = {}

    merge_fields = (
        "host",
        "source_ip",
        "source_port",
        "destination_ip",
        "destination_port",
        "protocol",
        "username",
        "process_name",
        "command_line",
    )

    for rec in records:
        ts = rec.get("event_timestamp")
        serial = rec.get("event_id")
        if ts is None or not serial:
            grouped.append(dict(rec))
            continue

        key = (float(ts), str(serial))
        if key not in by_key:
            merged = dict(rec)
            extra = dict(rec.get("extra") or {})
            extra["raw_records"] = [rec.get("raw_event")]
            extra["event_types"] = [rec.get("event_type")]
            merged["extra"] = extra
            by_key[key] = merged
            grouped.append(merged)
            continue

        target = by_key[key]
        t_extra = target["extra"]
        r_extra = rec.get("extra") or {}

        raw_line = rec.get("raw_event")
        if raw_line and raw_line not in t_extra["raw_records"]:
            t_extra["raw_records"].append(raw_line)
        r_type = rec.get("event_type")
        if r_type and r_type not in t_extra["event_types"]:
            t_extra["event_types"].append(r_type)

        for field in merge_fields:
            if not target.get(field) and rec.get(field):
                target[field] = rec[field]

        for ek, ev in r_extra.items():
            if ek in ("raw_records", "event_types"):
                continue
            if t_extra.get(ek) is None and ev is not None:
                t_extra[ek] = ev

    # Re-index cleanly starting at 1
    for i, item in enumerate(grouped, start=1):
        item["record_index"] = i
    return grouped


_INVALID_SESSIONS = frozenset({"", "0", "4294967295", "unset", "none", "?"})


def enrich_auditd_destinations(
    records: List[Dict[str, Any]],
    *,
    monitored_host_ip: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Enrich missing `destination_ip` on Linux auditd records without fabricating values.

    Strict priority order (never copies `source_ip` / `addr` into `destination_ip`):
    1. Explicit destination field already on the record (`explicit_record_field`).
    2. Explicit destination IP on another record sharing exact `(event_timestamp, event_id)` (`related_audit_event`).
    3. Explicit destination IP on network telemetry sharing the same valid audit `ses` (`related_session_telemetry`).
    4. Trusted monitored-host IP supplied by collector/job metadata (`monitored_host_metadata`).
    5. Otherwise keep `destination_ip = None` and `destination_ip_source = None`.
    """
    by_event: Dict[Tuple[float, str], str] = {}
    by_session: Dict[str, str] = {}

    # Pass 1: collect only genuine, validated destination IPs
    for rec in records:
        dst = _valid_ip(rec.get("destination_ip"))
        if not dst:
            continue
        ts = rec.get("event_timestamp")
        serial = rec.get("event_id")
        if ts is not None and serial:
            by_event.setdefault((float(ts), str(serial)), dst)
        extra = rec.get("extra") if isinstance(rec.get("extra"), dict) else {}
        ses = str(extra.get("ses") or "").strip().lower()
        if ses and ses not in _INVALID_SESSIONS:
            by_session.setdefault(ses, dst)

    trusted_host_ip = _valid_ip(monitored_host_ip)

    # Pass 2: enrich strictly missing destination_ip values with provenance tracking
    for rec in records:
        extra = rec.setdefault("extra", {})
        existing = _valid_ip(rec.get("destination_ip"))
        if existing:
            rec["destination_ip"] = existing
            extra.setdefault("destination_ip_source", "explicit_record_field")
            continue

        # Ensure any invalid string stored in destination_ip is cleared
        rec["destination_ip"] = None
        enriched: Optional[str] = None
        source: Optional[str] = None

        ts = rec.get("event_timestamp")
        serial = rec.get("event_id")
        if ts is not None and serial and (float(ts), str(serial)) in by_event:
            enriched = by_event[(float(ts), str(serial))]
            source = "related_audit_event"
        else:
            ses = str(extra.get("ses") or "").strip().lower()
            if ses and ses not in _INVALID_SESSIONS and ses in by_session:
                enriched = by_session[ses]
                source = "related_session_telemetry"
            elif trusted_host_ip:
                enriched = trusted_host_ip
                source = "monitored_host_metadata"

        if enriched:
            rec["destination_ip"] = enriched
            extra["destination_ip_source"] = source
        else:
            extra["destination_ip_source"] = None

    return records
