"""Causal Linux-native authentication feature preparation (Phase 01).

Prepares clean, strictly causal features from normalized Linux auditd records
for future ML training WITHOUT fabricating Windows/AD fields such as
`auth_type` or `logon_type`, and WITHOUT any future-event leakage.
"""

from collections import defaultdict, deque
from typing import Any, Deque, Dict, List, Optional, Tuple

PRIVILEGED_USERS = frozenset({"root", "0", "admin", "administrator"})
AUTH_EVENT_TYPES = frozenset({"USER_AUTH", "USER_LOGIN", "USER_START", "USER_END", "CRED_ACQ", "CRED_DISP"})


def _to_float_ts(val: Any) -> Optional[float]:
    if val is None or val == "":
        return None
    try:
        return float(val)
    except (TypeError, ValueError):
        return None


def extract_linux_auditd_features(
    records: List[Dict[str, Any]],
    *,
    window_seconds: int = 300,
    fail_then_success_window_seconds: int = 600,
) -> List[Dict[str, Any]]:
    """Compute strictly causal Linux-native authentication features.

    Processes records chronologically and uses ONLY events strictly earlier
    (`prev_ts < curr_ts`) when computing rolling behavioural features.
    Missing source IPs or usernames are never grouped together.
    """
    indexed = []
    for pos, rec in enumerate(records):
        ts = _to_float_ts(rec.get("event_timestamp"))
        indexed.append((ts if ts is not None else float("inf"), pos, rec))

    # Stable chronological sort; records without timestamp stay at end in original order
    indexed.sort(key=lambda item: (item[0], item[1]))

    # Rolling histories keyed strictly by valid non-empty identities
    src_history: Dict[str, Deque[Tuple[float, bool, bool, Optional[str]]]] = defaultdict(deque)
    user_ip_history: Dict[str, Deque[Tuple[float, str]]] = defaultdict(deque)
    pair_fail_history: Dict[Tuple[str, str], Deque[float]] = defaultdict(deque)
    last_src_ts: Dict[str, float] = {}

    results: List[Optional[Dict[str, Any]]] = [None] * len(records)

    for ts_val, orig_pos, rec in indexed:
        has_ts = ts_val != float("inf")
        ts = ts_val if has_ts else None

        extra = rec.get("extra") if isinstance(rec.get("extra"), dict) else {}
        event_type = str(rec.get("event_type") or "").upper() or None
        is_auth_event = 1 if event_type in AUTH_EVENT_TYPES else 0

        username = str(rec.get("username") or "").strip() or None
        source_ip = str(rec.get("source_ip") or "").strip() or None
        res_low = str(extra.get("res") or "").strip().lower()
        succ_low = str(extra.get("success") or "").strip().lower()

        is_auth_failure = 1 if (res_low == "failed" or succ_low == "no") else 0
        is_auth_success = 1 if (res_low == "success" or succ_low == "yes") else 0
        is_privileged = 1 if (username and username.lower() in PRIVILEGED_USERS) else 0

        src_auth_count = 0
        src_failed_count = 0
        src_success_count = 0
        src_unique_users = 0
        user_unique_src_ips = 0
        time_since_last_src: Optional[float] = None
        prior_fail_then_success = 0

        # Evaluate strictly against PRIOR events (never include current event!)
        if has_ts and source_ip:
            hist = src_history[source_ip]
            cutoff = ts - window_seconds
            while hist and hist[0][0] < cutoff:
                hist.popleft()
            users_seen = set()
            for _, was_fail, was_succ, u in hist:
                src_auth_count += 1
                if was_fail:
                    src_failed_count += 1
                if was_succ:
                    src_success_count += 1
                if u:
                    users_seen.add(u)
            src_unique_users = len(users_seen)
            if source_ip in last_src_ts:
                time_since_last_src = round(max(0.0, ts - last_src_ts[source_ip]), 3)

        if has_ts and username:
            uhist = user_ip_history[username]
            cutoff = ts - window_seconds
            while uhist and uhist[0][0] < cutoff:
                uhist.popleft()
            user_unique_src_ips = len({ip for _, ip in uhist})

        if has_ts and source_ip and username and is_auth_success:
            pf = pair_fail_history[(source_ip, username)]
            f_cutoff = ts - fail_then_success_window_seconds
            while pf and pf[0] < f_cutoff:
                pf.popleft()
            if len(pf) > 0:
                prior_fail_then_success = 1

        results[orig_pos] = {
            "record_index": rec.get("record_index", orig_pos + 1),
            "event_id": rec.get("event_id"),
            "event_timestamp": ts,
            "event_type": event_type,
            "is_auth_event": is_auth_event,
            "is_auth_failure": is_auth_failure,
            "is_auth_success": is_auth_success,
            "is_privileged_user": is_privileged,
            "username": username,
            "uid": extra.get("uid"),
            "auid": extra.get("auid"),
            "source_ip": source_ip,
            "executable": rec.get("process_name"),
            "terminal": extra.get("terminal"),
            "pid": extra.get("pid"),
            "has_source_ip": 1 if source_ip else 0,
            "has_username": 1 if username else 0,
            "has_auth_result": 1 if (is_auth_failure or is_auth_success) else 0,
            "src_auth_count_300s": src_auth_count,
            "src_failed_auth_count_300s": src_failed_count,
            "src_success_auth_count_300s": src_success_count,
            "src_unique_users_300s": src_unique_users,
            "user_unique_src_ips_300s": user_unique_src_ips,
            "time_since_last_src_auth": time_since_last_src,
            "prior_fail_then_success": prior_fail_then_success,
        }

        # Update rolling histories AFTER scoring current event (strictly causal)
        if has_ts and source_ip:
            src_history[source_ip].append((ts, bool(is_auth_failure), bool(is_auth_success), username))
            last_src_ts[source_ip] = ts
        if has_ts and username and source_ip:
            user_ip_history[username].append((ts, source_ip))
        if has_ts and source_ip and username and is_auth_failure:
            pair_fail_history[(source_ip, username)].append(ts)

    return [r for r in results if r is not None]
