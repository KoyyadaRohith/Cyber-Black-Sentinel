"""Inference interface for Cyber Black Sentinel Flask backend integration."""

import json
import os
from typing import Any, Dict, List

import joblib
import pandas as pd

from ml.feature_engineering.windows_features import extract_windows_features
from ml.feature_engineering.zeek_features import extract_zeek_features
from ml.preprocessing.cleaning.cleaner import clean_normalized_records
from ml.preprocessing.parsers.registry import parse_lines

ANOMALY_DISCLAIMER = (
    "Unsupervised Isolation Forest anomaly score for analyst prioritization; "
    "not a verified malicious classification or Sigma rule match."
)


class SentinelAnomalyPredictor:
    """Loads serialized per-family Isolation Forest pipelines for runtime inference."""

    def __init__(self, artifacts_dir: str = os.path.join("ml", "artifacts")) -> None:
        self.artifacts_dir = artifacts_dir
        meta_path = os.path.join(artifacts_dir, "model_metadata.json")
        if not os.path.exists(meta_path):
            raise FileNotFoundError(f"Model metadata not found at {meta_path}")

        with open(meta_path, "r", encoding="utf-8") as fh:
            self.metadata = json.load(fh)

        self.pipelines: Dict[str, Any] = {}
        self.thresholds: Dict[str, Dict[str, float]] = {}

        for family, fam_meta in self.metadata.get("families", {}).items():
            model_file = os.path.join(artifacts_dir, fam_meta["artifact_file"])
            if os.path.exists(model_file):
                self.pipelines[family] = joblib.load(model_file)
                self.thresholds[family] = fam_meta["thresholds"]

    def predict_from_lines(self, lines: List[str]) -> Dict[str, Any]:
        """Auto-detect format, parse, clean, extract features, and score anomalies."""
        parse_res = parse_lines(lines)
        return self.predict_from_parsed(parse_res)

    def predict_from_parsed(self, parse_res: Any) -> Dict[str, Any]:
        """Run cleaning, feature extraction, and anomaly scoring on an already-parsed result.

        Eliminates duplicate parsing when callers have already executed `parse_lines()`.
        Zero changes to model artifacts, thresholds, feature schemas, or scoring math.
        """
        fmt = parse_res.detected_format

        if fmt == "unsupported" or not parse_res.records:
            return {
                "detected_format": fmt,
                "ml_supported": False,
                "total_parsed": parse_res.parsed_count,
                "malformed_count": parse_res.malformed_count,
                "predictions": [],
                "message": "Unsupported or empty log input.",
                "disclaimer": ANOMALY_DISCLAIMER,
            }

        if fmt not in self.pipelines:
            return {
                "detected_format": fmt,
                "ml_supported": False,
                "total_parsed": parse_res.parsed_count,
                "malformed_count": parse_res.malformed_count,
                "predictions": [
                    {
                        "record_index": rec.get("record_index"),
                        "anomaly_status": "Not Scored (No ML Model for Format)",
                        "priority_tier": "Info",
                        "anomaly_score": None,
                        "raw_event": rec.get("raw_event"),
                    }
                    for rec in parse_res.records
                ],
                "message": f"Format '{fmt}' parsed successfully; no ML model trained for this family in V1.0.",
                "disclaimer": ANOMALY_DISCLAIMER,
            }

        cleaned_df, clean_report = clean_normalized_records(parse_res.records, deduplicate=False)
        if fmt == "windows_event_jsonl":
            features = extract_windows_features(cleaned_df)
        elif fmt == "zeek_jsonl":
            features = extract_zeek_features(cleaned_df)
        else:
            raise ValueError(f"Unsupported ML family: {fmt}")

        pipe = self.pipelines[fmt]
        scores = pipe.decision_function(features)
        p05 = self.thresholds[fmt]["p05_medium_anomaly"]
        p01 = self.thresholds[fmt]["p01_high_anomaly"]

        predictions = []
        anomalous_count = 0
        for idx, (rec, score) in enumerate(zip(parse_res.records, scores)):
            s = float(score)
            if s <= p01:
                status = "Anomalous (High Priority Review)"
                tier = "High"
                anomalous_count += 1
            elif s <= p05:
                status = "Anomalous (Review Recommended)"
                tier = "Medium"
                anomalous_count += 1
            else:
                status = "Normal Baseline"
                tier = "Low"

            predictions.append(
                {
                    "record_index": rec.get("record_index", idx + 1),
                    "event_timestamp": rec.get("event_timestamp"),
                    "event_id": rec.get("event_id"),
                    "host": rec.get("host"),
                    "anomaly_status": status,
                    "priority_tier": tier,
                    "anomaly_score": round(s, 6),
                    "raw_event": rec.get("raw_event"),
                }
            )

        return {
            "detected_format": fmt,
            "ml_supported": True,
            "model_family": fmt,
            "total_parsed": parse_res.parsed_count,
            "malformed_count": parse_res.malformed_count,
            "anomalous_count": anomalous_count,
            "normal_baseline_count": parse_res.parsed_count - anomalous_count,
            "cleaning_notes": clean_report.notes,
            "predictions": predictions,
            "disclaimer": ANOMALY_DISCLAIMER,
        }
