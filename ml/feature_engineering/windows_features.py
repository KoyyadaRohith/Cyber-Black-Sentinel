"""Feature engineering for Windows Event / Sysmon JSONL logs."""

import math
from typing import List
import numpy as np
import pandas as pd

WINDOWS_NUMERIC_FEATURES: List[str] = [
    "hour_of_day",
    "day_of_week",
    "has_command_line",
    "cmd_length",
    "cmd_arg_count",
    "cmd_entropy",
    "cmd_special_char_ratio",
    "has_process",
    "has_parent_process",
    "has_network_fields",
    "is_system_user",
    "has_granted_access",
    "message_length",
    "inter_event_seconds",
]

WINDOWS_CATEGORICAL_FEATURES: List[str] = [
    "event_id_cat",
    "channel_cat",
    "event_type_cat",
]

WINDOWS_FEATURE_ORDER: List[str] = WINDOWS_NUMERIC_FEATURES + WINDOWS_CATEGORICAL_FEATURES


def _shannon_entropy(text: str) -> float:
    if not text:
        return 0.0
    length = len(text)
    counts = {}
    for ch in text:
        counts[ch] = counts.get(ch, 0) + 1
    return -sum((c / length) * math.log2(c / length) for c in counts.values())


def _special_char_ratio(text: str) -> float:
    if not text:
        return 0.0
    special = sum(1 for ch in text if not ch.isalnum() and not ch.isspace())
    return special / len(text)


def extract_windows_features(df: pd.DataFrame) -> pd.DataFrame:
    """Extract deterministic, inference-reproducible features from cleaned Windows logs."""
    if df.empty:
        return pd.DataFrame(columns=WINDOWS_FEATURE_ORDER)

    out = pd.DataFrame(index=df.index)

    ts = pd.to_datetime(df.get("event_timestamp"), utc=True, errors="coerce")
    out["hour_of_day"] = ts.dt.hour.fillna(-1).astype(float)
    out["day_of_week"] = ts.dt.day_of_week.fillna(-1).astype(float)

    # Inter-event time in seconds within the analysed batch
    ts_sorted_diff = ts.sort_values().diff().dt.total_seconds().reindex(df.index).fillna(0.0)
    out["inter_event_seconds"] = np.clip(ts_sorted_diff.astype(float), 0.0, 3600.0)

    cmd = df["command_line"].fillna("").astype(str) if "command_line" in df else pd.Series("", index=df.index)
    out["has_command_line"] = (cmd.str.len() > 0).astype(float)
    out["cmd_length"] = cmd.str.len().astype(float)
    out["cmd_arg_count"] = cmd.apply(lambda s: len(s.split()) if s else 0).astype(float)
    out["cmd_entropy"] = cmd.apply(_shannon_entropy).astype(float)
    out["cmd_special_char_ratio"] = cmd.apply(_special_char_ratio).astype(float)

    proc = df["process_name"].fillna("").astype(str) if "process_name" in df else pd.Series("", index=df.index)
    pproc = df["parent_process"].fillna("").astype(str) if "parent_process" in df else pd.Series("", index=df.index)
    out["has_process"] = (proc.str.len() > 0).astype(float)
    out["has_parent_process"] = (pproc.str.len() > 0).astype(float)

    src_ip = df["source_ip"].fillna("").astype(str) if "source_ip" in df else pd.Series("", index=df.index)
    dst_ip = df["destination_ip"].fillna("").astype(str) if "destination_ip" in df else pd.Series("", index=df.index)
    out["has_network_fields"] = ((src_ip.str.len() > 0) | (dst_ip.str.len() > 0)).astype(float)

    user = df["username"].fillna("").astype(str).str.upper() if "username" in df else pd.Series("", index=df.index)
    out["is_system_user"] = user.str.contains("SYSTEM|LOCAL SERVICE|NETWORK SERVICE", regex=True).astype(float)

    granted = df["extra_granted_access"].fillna("").astype(str) if "extra_granted_access" in df else pd.Series("", index=df.index)
    out["has_granted_access"] = (granted.str.len() > 0).astype(float)

    msg_len = pd.to_numeric(df.get("extra_message_length"), errors="coerce").fillna(0.0)
    out["message_length"] = msg_len.astype(float)

    # Categorical features (bounded strings; unknown categories handled by OneHotEncoder)
    out["event_id_cat"] = df["event_id"].fillna("unknown").astype(str) if "event_id" in df else "unknown"
    out["channel_cat"] = df["event_source"].fillna("unknown").astype(str) if "event_source" in df else "unknown"
    out["event_type_cat"] = df["event_type"].fillna("unknown").astype(str) if "event_type" in df else "unknown"

    return out[WINDOWS_FEATURE_ORDER]
