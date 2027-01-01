"""Feature engineering for Zeek JSONL network telemetry logs."""

import ipaddress
from typing import List
import numpy as np
import pandas as pd

ZEEK_NUMERIC_FEATURES: List[str] = [
    "hour_of_day",
    "day_of_week",
    "inter_event_seconds",
    "source_port",
    "destination_port",
    "is_well_known_dst_port",
    "is_internal_orig",
    "is_internal_resp",
    "duration",
    "orig_bytes",
    "resp_bytes",
    "orig_pkts",
    "resp_pkts",
    "bytes_ratio",
    "history_len",
]

ZEEK_CATEGORICAL_FEATURES: List[str] = [
    "stream_cat",
    "protocol_cat",
    "service_cat",
    "conn_state_cat",
]

ZEEK_FEATURE_ORDER: List[str] = ZEEK_NUMERIC_FEATURES + ZEEK_CATEGORICAL_FEATURES


def _is_private_ip(val: str) -> float:
    if not val:
        return 0.0
    try:
        return 1.0 if ipaddress.ip_address(val).is_private else 0.0
    except ValueError:
        return 0.0


def extract_zeek_features(df: pd.DataFrame) -> pd.DataFrame:
    """Extract deterministic, inference-reproducible features from cleaned Zeek logs."""
    if df.empty:
        return pd.DataFrame(columns=ZEEK_FEATURE_ORDER)

    out = pd.DataFrame(index=df.index)

    ts = pd.to_datetime(df.get("event_timestamp"), utc=True, errors="coerce")
    out["hour_of_day"] = ts.dt.hour.fillna(-1).astype(float)
    out["day_of_week"] = ts.dt.day_of_week.fillna(-1).astype(float)
    ts_sorted_diff = ts.sort_values().diff().dt.total_seconds().reindex(df.index).fillna(0.0)
    out["inter_event_seconds"] = np.clip(ts_sorted_diff.astype(float), 0.0, 3600.0)

    src_p = pd.to_numeric(df.get("source_port"), errors="coerce").fillna(-1.0)
    dst_p = pd.to_numeric(df.get("destination_port"), errors="coerce").fillna(-1.0)
    out["source_port"] = src_p.astype(float)
    out["destination_port"] = dst_p.astype(float)
    out["is_well_known_dst_port"] = ((dst_p >= 0) & (dst_p <= 1023)).astype(float)

    src_ip = df["source_ip"].fillna("").astype(str) if "source_ip" in df else pd.Series("", index=df.index)
    dst_ip = df["destination_ip"].fillna("").astype(str) if "destination_ip" in df else pd.Series("", index=df.index)
    out["is_internal_orig"] = src_ip.apply(_is_private_ip).astype(float)
    out["is_internal_resp"] = dst_ip.apply(_is_private_ip).astype(float)

    duration = pd.to_numeric(df.get("extra_duration"), errors="coerce").fillna(0.0)
    orig_b = pd.to_numeric(df.get("extra_orig_bytes"), errors="coerce").fillna(0.0)
    resp_b = pd.to_numeric(df.get("extra_resp_bytes"), errors="coerce").fillna(0.0)
    orig_p = pd.to_numeric(df.get("extra_orig_pkts"), errors="coerce").fillna(0.0)
    resp_p = pd.to_numeric(df.get("extra_resp_pkts"), errors="coerce").fillna(0.0)

    out["duration"] = np.clip(duration.astype(float), 0.0, 86400.0)
    out["orig_bytes"] = np.log1p(np.maximum(orig_b.astype(float), 0.0))
    out["resp_bytes"] = np.log1p(np.maximum(resp_b.astype(float), 0.0))
    out["orig_pkts"] = np.log1p(np.maximum(orig_p.astype(float), 0.0))
    out["resp_pkts"] = np.log1p(np.maximum(resp_p.astype(float), 0.0))
    out["bytes_ratio"] = (orig_b + 1.0) / (resp_b + 1.0)

    hist = df["extra_history"].fillna("").astype(str) if "extra_history" in df else pd.Series("", index=df.index)
    out["history_len"] = hist.str.len().astype(float)

    out["stream_cat"] = df["extra_stream"].fillna("unknown").astype(str) if "extra_stream" in df else "unknown"
    out["protocol_cat"] = df["protocol"].fillna("unknown").astype(str) if "protocol" in df else "unknown"
    out["service_cat"] = df["extra_service"].fillna("unknown").astype(str) if "extra_service" in df else "unknown"
    out["conn_state_cat"] = df["extra_conn_state"].fillna("unknown").astype(str) if "extra_conn_state" in df else "unknown"

    return out[ZEEK_FEATURE_ORDER]
