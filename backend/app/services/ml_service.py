"""Backend ML integration service wrapping Phase 3 SentinelAnomalyPredictor."""

import os
import sys
import threading
from typing import Any, Dict, List
from flask import current_app

_PREDICTOR_LOCK = threading.Lock()

_PROJECT_ROOT = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "..")
)
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)

from ml.inference import ANOMALY_DISCLAIMER, SentinelAnomalyPredictor  # noqa: E402
from ml.preprocessing.parsers.registry import parse_lines  # noqa: E402


class MLService:
    """Loads Phase 3 Isolation Forest artifacts once per app and scores logs."""

    @staticmethod
    def get_predictor() -> SentinelAnomalyPredictor:
        predictor = current_app.extensions.get("ml_predictor")
        if predictor is not None:
            return predictor
        with _PREDICTOR_LOCK:
            predictor = current_app.extensions.get("ml_predictor")
            if predictor is None:
                artifacts_dir = current_app.config.get("ML_ARTIFACTS_DIR")
                predictor = SentinelAnomalyPredictor(artifacts_dir=artifacts_dir)
                current_app.extensions["ml_predictor"] = predictor
        return predictor

    @staticmethod
    def parse_and_score(lines: List[str]) -> Dict[str, Any]:
        """Parse lines via Phase 3 parser and run family-matched ML anomaly scoring."""
        parse_res = parse_lines(lines)
        fmt = parse_res.detected_format
        if fmt == "unsupported" or not parse_res.records:
            return {
                "detected_format": fmt,
                "ml_supported": False,
                "model_family": None,
                "model_version": None,
                "parse_result": parse_res,
                "predictions": [],
                "anomalous_count": 0,
                "normal_count": 0,
                "limitation": "Unsupported or empty log format.",
                "disclaimer": ANOMALY_DISCLAIMER,
            }

        predictor = MLService.get_predictor()
        if fmt not in predictor.pipelines:
            predictions = [
                {
                    "record_index": rec.get("record_index", idx + 1),
                    "anomaly_status": "Model Unavailable",
                    "priority_tier": "Info",
                    "anomaly_score": None,
                }
                for idx, rec in enumerate(parse_res.records)
            ]
            return {
                "detected_format": fmt,
                "ml_supported": False,
                "model_family": None,
                "model_version": None,
                "parse_result": parse_res,
                "predictions": predictions,
                "anomalous_count": 0,
                "normal_count": 0,
                "limitation": f"No trained ML model is available for '{fmt}' in V1.0; parsed records and rule checks are preserved.",
                "disclaimer": ANOMALY_DISCLAIMER,
            }

        scored = predictor.predict_from_parsed(parse_res)
        fam_meta = predictor.metadata.get("families", {}).get(fmt, {})
        # Map Phase 3 labels cleanly to approved backend labels
        mapped_preds = []
        anomalous_count = 0
        for pred in scored["predictions"]:
            raw_status = pred["anomaly_status"]
            if "Anomalous" in raw_status:
                label = "Anomalous – Review Recommended"
                anomalous_count += 1
            else:
                label = "Normal Baseline"
            mapped_preds.append(
                {
                    "record_index": pred["record_index"],
                    "anomaly_status": label,
                    "priority_tier": pred["priority_tier"],
                    "anomaly_score": pred["anomaly_score"],
                }
            )

        return {
            "detected_format": fmt,
            "ml_supported": True,
            "model_family": fmt,
            "model_version": fam_meta.get("model_version", "1.0.0"),
            "parse_result": parse_res,
            "predictions": mapped_preds,
            "anomalous_count": anomalous_count,
            "normal_count": len(mapped_preds) - anomalous_count,
            "limitation": None,
            "disclaimer": ANOMALY_DISCLAIMER,
        }
