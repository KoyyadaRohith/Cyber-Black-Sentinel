"""Unit tests for Isolation Forest training, serialization, and inference."""

import json
import os
import joblib
import numpy as np

from ml.feature_engineering.windows_features import (
    WINDOWS_CATEGORICAL_FEATURES,
    WINDOWS_NUMERIC_FEATURES,
    extract_windows_features,
)
from ml.inference import ANOMALY_DISCLAIMER, SentinelAnomalyPredictor
from ml.preprocessing.cleaning.cleaner import clean_normalized_records
from ml.preprocessing.parsers.registry import parse_lines
from ml.training.train_isolation_forest import build_isolation_forest_pipeline


def test_small_fixture_training_serialization_and_inference(tmp_path):
    lines = [
        f'{{"EventID": {4688 if i % 2 == 0 else 4624}, "Channel": "Security", "EventTime": "2020-08-06 02:26:{i % 60:02d}", "CommandLine": "cmd.exe /c whoami"}}'
        for i in range(30)
    ]
    df, _ = clean_normalized_records(parse_lines(lines).records, deduplicate=False)
    feats = extract_windows_features(df)

    pipe = build_isolation_forest_pipeline(
        WINDOWS_NUMERIC_FEATURES,
        WINDOWS_CATEGORICAL_FEATURES,
        contamination=0.1,
        n_estimators=20,
        random_state=42,
    )
    pipe.fit(feats)
    scores = pipe.decision_function(feats)

    model_file = "windows_event_jsonl_pipeline.joblib"
    joblib.dump(pipe, tmp_path / model_file)
    meta = {
        "families": {
            "windows_event_jsonl": {
                "artifact_file": model_file,
                "thresholds": {
                    "p05_medium_anomaly": float(np.percentile(scores, 5)),
                    "p01_high_anomaly": float(np.percentile(scores, 1)),
                },
            }
        }
    }
    with open(tmp_path / "model_metadata.json", "w", encoding="utf-8") as fh:
        json.dump(meta, fh)

    predictor = SentinelAnomalyPredictor(artifacts_dir=str(tmp_path))
    # Include an unseen EventID and CommandLine to verify unknown category handling
    test_lines = [
        '{"EventID": 99999, "Channel": "CustomUnknownChannel", "CommandLine": "unseen_binary.exe --weird-flag 12345"}'
    ]
    out = predictor.predict_from_lines(test_lines)

    assert out["ml_supported"] is True
    assert out["detected_format"] == "windows_event_jsonl"
    assert out["disclaimer"] == ANOMALY_DISCLAIMER
    assert len(out["predictions"]) == 1
    assert isinstance(out["predictions"][0]["anomaly_score"], float)
    assert out["predictions"][0]["priority_tier"] in ("Low", "Medium", "High")
