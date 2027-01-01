"""Deterministic rule-based, Sigma YAML subset, and stateful auth-sequence detection service."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
import yaml

# Stateful Linux auditd authentication sequence detector parameters
AUTH_FAILURE_BURST_THRESHOLD = 5    # Minimum failed attempts per (source_ip, username) within 5m window
AUTH_WINDOW_SECONDS = 300           # 5-minute rolling window for repeated failures
AUTH_FAIL_THEN_SUCCESS_MIN = 3      # Minimum failed attempts before a success within 10m window
AUTH_FAIL_THEN_SUCCESS_WINDOW = 600 # 10-minute rolling window for failed-then-successful sequence
SPRAY_IP_THRESHOLD = 3              # Minimum failed attempts from same source_ip across distinct users
SPRAY_MIN_DISTINCT_USERS = 2
SPRAY_WINDOW_SECONDS = 1800         # 30-minute rolling window

PRIVILEGED_USERNAMES = {"root", "0", "admin", "administrator"}

SUPPORTED_SIGMA_FEATURES = {
    "fields": [
        "event_id",
        "event_type",
        "username",
        "source_ip",
        "process_name",
        "parent_process",
        "command_line",
        "event_source",
        "protocol",
        "destination_port",
        "extra.res",
        "extra.success",
        "extra.op",
    ],
    "modifiers": ["equals (default)", "contains", "endswith", "startswith"],
    "condition_forms": ["selection (all fields ANDed)", "selection with list values (ORed)"],
    "unsupported": [
        "1 of selection* / all of them wildcards",
        "regex (|re) and base64offset modifiers",
    ],
}

BUILTIN_SIGMA_YAML_RULES: List[str] = [
    """
id: CBS-SIGMA-001
title: Encoded PowerShell Execution Hint
status: experimental
level: high
detection:
  selection:
    command_line|contains:
      - "-enc"
      - "-encodedcommand"
  condition: selection
""",
    """
id: CBS-SIGMA-002
title: Suspicious Command Shell Discovery Utility
status: experimental
level: medium
detection:
  selection:
    process_name|endswith:
      - "\\\\whoami.exe"
      - "\\\\net.exe"
      - "\\\\nltest.exe"
  condition: selection
""",
    """
id: CBS-SIGMA-003
title: Windows Process Creation Event (4688) with Command Prompt
status: experimental
level: low
detection:
  selection:
    event_id: "4688"
    command_line|contains: "cmd.exe"
  condition: selection
""",
    """
id: CBS-SIGMA-004
title: SMB Lateral Movement Port 445 Connection
status: experimental
level: medium
detection:
  selection:
    destination_port: 445
  condition: selection
""",
    """
id: CBS-AUDITD-001
title: Linux Auditd Failed Authentication Attempt
status: experimental
level: low
classification: Suspicious
detection:
  selection:
    event_source: "linux_auditd"
    event_type: "USER_AUTH"
    extra.res: "failed"
  condition: selection
""",
    """
id: CBS-AUDITD-002
title: Linux Auditd Privileged Account Authentication Failure
status: experimental
level: medium
classification: Suspicious
detection:
  selection:
    event_source: "linux_auditd"
    event_type: "USER_AUTH"
    extra.res: "failed"
    username:
      - "root"
      - "0"
      - "admin"
      - "administrator"
  condition: selection
""",
    """
id: CBS-AUDITD-003
title: Linux Auditd Invalid or Unknown User Authentication
status: experimental
level: medium
classification: Suspicious
detection:
  selection:
    event_source: "linux_auditd"
    event_type: "USER_AUTH"
    extra.op|contains: "invalid"
  condition: selection
""",
]


def _get_record_field(rec: Dict[str, Any], field_name: str) -> Any:
    """Safely retrieve top-level or dotted extra.* fields from a normalized record."""
    if field_name.startswith("extra."):
        extra = rec.get("extra")
        if not isinstance(extra, dict):
            return None
        return extra.get(field_name[len("extra."):])
    return rec.get(field_name)


def _match_field(actual: Any, expected: Any, modifier: str) -> bool:
    if actual is None:
        return False
    actual_str = str(actual).lower()
    expected_values = expected if isinstance(expected, list) else [expected]
    for exp in expected_values:
        exp_str = str(exp).lower()
        if modifier == "contains" and exp_str in actual_str:
            return True
        if modifier == "endswith" and actual_str.endswith(exp_str):
            return True
        if modifier == "startswith" and actual_str.startswith(exp_str):
            return True
        if modifier == "equals" and actual_str == exp_str:
            return True
    return False


def _to_epoch_and_iso(val: Any) -> Tuple[Optional[float], Optional[str]]:
    if val is None or val == "":
        return None, None
    if isinstance(val, (int, float)):
        try:
            epoch = float(val)
            return epoch, datetime.fromtimestamp(epoch, tz=timezone.utc).isoformat()
        except (OSError, OverflowError, ValueError):
            return None, None
    text = str(val).strip()
    try:
        epoch = float(text)
        return epoch, datetime.fromtimestamp(epoch, tz=timezone.utc).isoformat()
    except ValueError:
        pass
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(text)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.timestamp(), dt.isoformat()
    except ValueError:
        return None, None


def _classify_auth_outcome(rec: Dict[str, Any]) -> Optional[str]:
    """Return 'failed', 'success', or None (unknown/invalid) for a USER_AUTH record."""
    extra = rec.get("extra") if isinstance(rec.get("extra"), dict) else {}
    res = str(extra.get("res") or "").strip().lower()
    if res in ("failed", "fail", "failure"):
        return "failed"
    if res in ("success", "succeeded", "ok"):
        return "success"
    succ = str(extra.get("success") or "").strip().lower()
    if succ == "no":
        return "failed"
    if succ == "yes":
        return "success"
    return None


def _classify_auth_event(rec: Dict[str, Any]) -> Tuple[Optional[str], Optional[str]]:
    """Return (family, outcome) for supported auth events while keeping Windows & Linux separate.

    - ('linux_auditd', 'failed' | 'success') for Linux auditd USER_AUTH
    - ('windows', 'failed' | 'success') for Windows Event ID 4625 / 4624
    - (None, None) for unsupported event types
    """
    src = str(rec.get("event_source") or "").strip().lower()
    ev_type = str(rec.get("event_type") or "").strip().upper()
    ev_id = str(rec.get("event_id") or "").strip()

    if src == "linux_auditd" and ev_type == "USER_AUTH":
        outcome = _classify_auth_outcome(rec)
        return ("linux_auditd", outcome) if outcome in ("failed", "success") else (None, None)

    if ev_id == "4625":
        return ("windows", "failed")
    if ev_id == "4624":
        return ("windows", "success")
    return (None, None)


class DetectionService:
    """Evaluates built-in Sigma-subset YAML rules and stateful auth sequences independently from ML."""

    @staticmethod
    def load_builtin_rules() -> List[Dict[str, Any]]:
        rules = []
        for raw_yaml in BUILTIN_SIGMA_YAML_RULES:
            parsed = yaml.safe_load(raw_yaml)
            if isinstance(parsed, dict) and "id" in parsed and "detection" in parsed:
                rules.append(parsed)
        return rules

    @staticmethod
    def evaluate_stateful_auth_patterns(
        normalized_records: List[Dict[str, Any]],
        failure_threshold: int = AUTH_FAILURE_BURST_THRESHOLD,
        window_seconds: int = AUTH_WINDOW_SECONDS,
    ) -> List[Dict[str, Any]]:
        """Detect repeated failed logins, failed-then-success, and password spraying.

        Supports Linux auditd USER_AUTH and Windows Event IDs 4624/4625 using exact
        documented thresholds, while keeping Windows and Linux strictly separated.
        Missing source_ip, username, or timestamp records are never grouped.
        """
        grouped: Dict[Tuple[str, str, str], List[Dict[str, Any]]] = {}
        seen_event_keys = set()
        for rec in normalized_records:
            family, outcome = _classify_auth_event(rec)
            if not family or outcome not in ("failed", "success"):
                continue
            src_ip = str(rec.get("source_ip") or "").strip()
            user = str(rec.get("username") or "").strip()
            if not src_ip or not user:
                # Never group events missing source_ip or username
                continue
            epoch, iso_ts = _to_epoch_and_iso(rec.get("event_timestamp"))
            if epoch is None:
                continue
            if family == "linux_auditd":
                dedupe_key = (family, str(rec.get("event_id") or ""), round(epoch, 3), src_ip.lower(), user.lower(), outcome)
            else:
                dedupe_key = (family, str(rec.get("event_id") or ""), round(epoch, 3), src_ip.lower(), user.lower(), outcome, str(rec.get("record_index") or ""))
            if dedupe_key in seen_event_keys:
                continue
            seen_event_keys.add(dedupe_key)
            grouped.setdefault((family, src_ip.lower(), user.lower()), []).append(
                {
                    "rec": rec,
                    "family": family,
                    "outcome": outcome,
                    "epoch": epoch,
                    "iso_ts": iso_ts,
                    "source_ip": src_ip,
                    "username": user,
                }
            )

        matches: List[Dict[str, Any]] = []
        for (family, _ip_key, _user_key), items in grouped.items():
            items.sort(key=lambda x: (x["epoch"], str(x["rec"].get("event_id") or ""), int(x["rec"].get("record_index") or 0)))
            failures: List[Dict[str, Any]] = []
            seq_failures: List[Dict[str, Any]] = []
            burst_reported_indices = set()
            ev_label = "USER_AUTH" if family == "linux_auditd" else "Windows Auth"

            for item in items:
                # Drop failures outside their respective rolling time windows
                failures = [f for f in failures if (item["epoch"] - f["epoch"]) <= window_seconds]
                seq_failures = [f for f in seq_failures if (item["epoch"] - f["epoch"]) <= AUTH_FAIL_THEN_SUCCESS_WINDOW]

                if item["outcome"] == "failed":
                    failures.append(item)
                    seq_failures.append(item)
                    if len(failures) >= failure_threshold:
                        rec_idx = item["rec"].get("record_index")
                        if rec_idx not in burst_reported_indices:
                            burst_reported_indices.add(rec_idx)
                            rel_ids = [
                                str(f["rec"].get("event_id") or f["rec"].get("record_index"))
                                for f in failures
                            ]
                            rel_indices = [
                                f["rec"].get("record_index")
                                for f in failures
                                if f["rec"].get("record_index") is not None
                            ]
                            sev = "High" if item["username"].lower() in PRIVILEGED_USERNAMES else "Medium"
                            matches.append(
                                {
                                    "record_index": rec_idx,
                                    "rule_code": "CBS-AUTH-SEQ-001",
                                    "rule_title": "Repeated Failed Authentication Attempts",
                                    "severity": sev,
                                    "recommended_classification": "Suspicious",
                                    "reason": (
                                        f"{len(failures)} failed {ev_label} attempts from {item['source_ip']} "
                                        f"for user '{item['username']}' within {window_seconds}s "
                                        f"(threshold: {failure_threshold})."
                                    ),
                                    "matched_evidence": {
                                        "pattern_type": "repeated_failed_logins",
                                        "event_family": family,
                                        "source_ip": item["source_ip"],
                                        "username": item["username"],
                                        "attempt_count": len(failures),
                                        "threshold": failure_threshold,
                                        "window_seconds": window_seconds,
                                        "related_event_ids": rel_ids,
                                        "related_record_indices": rel_indices,
                                        "first_seen": failures[0]["iso_ts"],
                                        "last_seen": item["iso_ts"],
                                    },
                                }
                            )
                elif item["outcome"] == "success" and len(seq_failures) >= AUTH_FAIL_THEN_SUCCESS_MIN:
                    rel_ids = [
                        str(f["rec"].get("event_id") or f["rec"].get("record_index"))
                        for f in seq_failures
                    ] + [str(item["rec"].get("event_id") or item["rec"].get("record_index"))]
                    rel_indices = [
                        f["rec"].get("record_index")
                        for f in seq_failures
                        if f["rec"].get("record_index") is not None
                    ] + ([item["rec"].get("record_index")] if item["rec"].get("record_index") is not None else [])
                    matches.append(
                        {
                            "record_index": item["rec"].get("record_index"),
                            "rule_code": "CBS-AUTH-SEQ-002",
                            "rule_title": "Failed Authentication Followed by Successful Login",
                            "severity": "High",
                            "recommended_classification": "Suspicious",
                            "reason": (
                                f"Successful {ev_label} for user '{item['username']}' from {item['source_ip']} "
                                f"after {len(seq_failures)} failed attempt(s) within {AUTH_FAIL_THEN_SUCCESS_WINDOW}s."
                            ),
                            "matched_evidence": {
                                "pattern_type": "failed_then_success",
                                "event_family": family,
                                "source_ip": item["source_ip"],
                                "username": item["username"],
                                "failed_attempt_count": len(seq_failures),
                                "attempt_count": len(seq_failures) + 1,
                                "window_seconds": AUTH_FAIL_THEN_SUCCESS_WINDOW,
                                "related_event_ids": rel_ids,
                                "related_record_indices": rel_indices,
                                "first_seen": seq_failures[0]["iso_ts"],
                                "last_seen": item["iso_ts"],
                            },
                        }
                    )
                    # Reset failure buffers after correlated success sequence
                    failures = []
                    seq_failures = []

        # Same-IP multi-user authentication spray (CBS-AUTH-SEQ-003), kept strictly per event family
        by_ip: Dict[Tuple[str, str], List[Dict[str, Any]]] = {}
        for rec in normalized_records:
            family, outcome = _classify_auth_event(rec)
            if not family or outcome != "failed":
                continue
            src_ip = str(rec.get("source_ip") or "").strip()
            user = str(rec.get("username") or "").strip()
            if not src_ip or not user:
                continue
            epoch, iso_ts = _to_epoch_and_iso(rec.get("event_timestamp"))
            if epoch is None:
                continue
            by_ip.setdefault((family, src_ip.lower()), []).append(
                {
                    "rec": rec,
                    "family": family,
                    "epoch": epoch,
                    "iso_ts": iso_ts,
                    "source_ip": src_ip,
                    "username": user,
                }
            )

        for (family, _ip_key), ip_items in by_ip.items():
            ip_items.sort(key=lambda x: (x["epoch"], str(x["rec"].get("event_id") or ""), int(x["rec"].get("record_index") or 0)))
            ev_label = "USER_AUTH" if family == "linux_auditd" else "Windows Auth"
            win: List[Dict[str, Any]] = []
            for item in ip_items:
                win = [w for w in win if (item["epoch"] - w["epoch"]) <= SPRAY_WINDOW_SECONDS]
                win.append(item)
                distinct_users = sorted({w["username"].lower() for w in win})
                if len(win) >= SPRAY_IP_THRESHOLD and len(distinct_users) >= SPRAY_MIN_DISTINCT_USERS:
                    rel_ids = [
                        str(w["rec"].get("event_id") or w["rec"].get("record_index"))
                        for w in win
                    ]
                    rel_indices = [
                        w["rec"].get("record_index")
                        for w in win
                        if w["rec"].get("record_index") is not None
                    ]
                    matches.append(
                        {
                            "record_index": item["rec"].get("record_index"),
                            "rule_code": "CBS-AUTH-SEQ-003",
                            "rule_title": "Multi-User Failed Authentication From Same Source IP",
                            "severity": "High",
                            "recommended_classification": "Suspicious",
                            "reason": (
                                f"{len(win)} failed {ev_label} attempts from {item['source_ip']} "
                                f"across {len(distinct_users)} distinct usernames within {SPRAY_WINDOW_SECONDS}s."
                            ),
                            "matched_evidence": {
                                "pattern_type": "same_ip_multi_user_spray",
                                "event_family": family,
                                "source_ip": item["source_ip"],
                                "username": item["username"],
                                "targeted_usernames": distinct_users,
                                "attempt_count": len(win),
                                "window_seconds": SPRAY_WINDOW_SECONDS,
                                "related_event_ids": rel_ids,
                                "related_record_indices": rel_indices,
                                "first_seen": win[0]["iso_ts"],
                                "last_seen": item["iso_ts"],
                            },
                        }
                    )

        return matches

    @staticmethod
    def evaluate_events(normalized_records: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Evaluate supported Sigma-subset rules and stateful auth sequences independently from ML."""
        rules = DetectionService.load_builtin_rules()
        matches: List[Dict[str, Any]] = []

        for rec in normalized_records:
            for rule in rules:
                selection = rule.get("detection", {}).get("selection", {})
                if not selection:
                    continue
                matched_fields: Dict[str, Any] = {}
                all_matched = True
                for key, expected in selection.items():
                    if "|" in key:
                        field_name, modifier = key.split("|", 1)
                    else:
                        field_name, modifier = key, "equals"

                    if field_name not in SUPPORTED_SIGMA_FEATURES["fields"] or modifier not in (
                        "equals",
                        "contains",
                        "endswith",
                        "startswith",
                    ):
                        all_matched = False
                        break

                    actual_val = _get_record_field(rec, field_name)
                    if not _match_field(actual_val, expected, modifier):
                        all_matched = False
                        break
                    matched_fields[field_name] = actual_val

                if all_matched:
                    rec_cls = str(rule.get("classification") or "Suspicious")
                    matches.append(
                        {
                            "record_index": rec.get("record_index"),
                            "rule_code": rule["id"],
                            "rule_title": rule["title"],
                            "severity": str(rule.get("level", "medium")).capitalize(),
                            "recommended_classification": rec_cls,
                            "reason": f"Matched deterministic rule: {rule['title']} ({rule['id']}).",
                            "matched_evidence": {
                                **matched_fields,
                                "source_ip": rec.get("source_ip"),
                                "username": rec.get("username"),
                                "related_event_ids": [str(rec.get("event_id") or rec.get("record_index"))],
                            },
                        }
                    )

        matches.extend(DetectionService.evaluate_stateful_auth_patterns(normalized_records))
        return matches
