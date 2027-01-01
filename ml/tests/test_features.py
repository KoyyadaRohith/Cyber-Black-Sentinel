"""Unit tests for feature engineering consistency and absence of label leakage."""

from ml.feature_engineering.windows_features import (
    WINDOWS_FEATURE_ORDER,
    extract_windows_features,
)
from ml.feature_engineering.zeek_features import (
    ZEEK_FEATURE_ORDER,
    extract_zeek_features,
)
from ml.preprocessing.cleaning.cleaner import clean_normalized_records
from ml.preprocessing.parsers.registry import parse_lines


def test_windows_feature_order_and_no_leakage():
    lines = [
        '{"EventID": 4688, "Channel": "Security", "EventTime": "2020-08-06 02:26:33", "CommandLine": "powershell -enc AAA"}',
        '{"EventID": 1, "Channel": "Microsoft-Windows-Sysmon/Operational"}',
    ]
    df, _ = clean_normalized_records(parse_lines(lines).records, deduplicate=False)
    feats = extract_windows_features(df)

    assert list(feats.columns) == WINDOWS_FEATURE_ORDER
    assert "label" not in feats.columns
    assert feats.isna().sum().sum() == 0


def test_zeek_feature_order_and_no_leakage():
    lines = [
        '{"@stream": "conn", "ts": 1588205199.82, "id_orig_h": "10.0.1.6", "id_orig_p": 50000, "id_resp_h": "8.8.8.8", "id_resp_p": 53, "proto": "udp", "duration": 0.01}'
    ]
    df, _ = clean_normalized_records(parse_lines(lines).records, deduplicate=False)
    feats = extract_zeek_features(df)

    assert list(feats.columns) == ZEEK_FEATURE_ORDER
    assert "label" not in feats.columns
    assert feats.loc[0, "is_internal_orig"] == 1.0
    assert feats.loc[0, "is_internal_resp"] == 0.0
