"""Unit tests for data quality checks and cleaning."""

import pandas as pd

from ml.preprocessing.cleaning.cleaner import clean_normalized_records
from ml.preprocessing.parsers.registry import parse_lines


def test_cleaning_dedup_and_validation():
    lines = [
        '{"EventID": 1, "Channel": "Security", "EventTime": "2020-08-06 02:26:33", "SourceIp": "10.0.0.5", "SourcePort": 4444}',
        '{"EventID": 1, "Channel": "Security", "EventTime": "2020-08-06 02:26:33", "SourceIp": "10.0.0.5", "SourcePort": 4444}',
        '{"EventID": 3, "Channel": "Security", "EventTime": "not-a-timestamp", "SourceIp": "999.999.1.1", "SourcePort": 70000}',
    ]
    parsed = parse_lines(lines)
    df, report = clean_normalized_records(parsed.records, deduplicate=True)

    assert report.input_count == 3
    assert report.duplicates_removed == 1
    assert report.output_count == 2
    assert report.invalid_timestamps == 1
    assert report.invalid_ips_cleared == 1
    assert report.invalid_ports_cleared == 1
    assert pd.isna(df.iloc[1]["source_ip"])
