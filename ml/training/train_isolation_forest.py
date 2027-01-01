"""Train separate Isolation Forest anomaly-detection pipelines per log family."""

import json
import os
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import IsolationForest
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from ml.feature_engineering.windows_features import (
    WINDOWS_CATEGORICAL_FEATURES,
    WINDOWS_FEATURE_ORDER,
    WINDOWS_NUMERIC_FEATURES,
    extract_windows_features,
)
from ml.feature_engineering.zeek_features import (
    ZEEK_CATEGORICAL_FEATURES,
    ZEEK_FEATURE_ORDER,
    ZEEK_NUMERIC_FEATURES,
    extract_zeek_features,
)
from ml.preprocessing.cleaning.cleaner import clean_normalized_records
from ml.training.data_loader import (
    compute_dataset_fingerprint,
    load_otrf_windows_sample,
    load_otrf_zeek_sample,
)


def build_isolation_forest_pipeline(
    numeric_cols: List[str],
    categorical_cols: List[str],
    contamination: float = 0.05,
    n_estimators: int = 200,
    random_state: int = 42,
) -> Pipeline:
    """Build a reproducible preprocessing + IsolationForest pipeline."""
    preprocessor = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), numeric_cols),
            (
                "cat",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                categorical_cols,
            ),
        ],
        remainder="drop",
    )
    model = IsolationForest(
        n_estimators=n_estimators,
        contamination=contamination,
        random_state=random_state,
        n_jobs=-1,
    )
    return Pipeline([("preprocessor", preprocessor), ("model", model)])


def _split_by_source_archive(
    df: pd.DataFrame, holdout_ratio: float = 0.2
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """Group-aware split by source archive so unseen scenarios stay in holdout."""
    archives = sorted(df["extra_source_archive"].dropna().unique().tolist())
    if len(archives) < 2:
        # Fallback to deterministic chronological/index split
        split_idx = int(len(df) * (1.0 - holdout_ratio))
        return df.iloc[:split_idx].copy(), df.iloc[split_idx:].copy()

    n_holdout = max(1, int(round(len(archives) * holdout_ratio)))
    holdout_archives = set(archives[-n_holdout:])
    train_df = df[~df["extra_source_archive"].isin(holdout_archives)].copy()
    holdout_df = df[df["extra_source_archive"].isin(holdout_archives)].copy()
    return train_df, holdout_df


def _score_summary(scores: np.ndarray, threshold_p5: float) -> Dict[str, Any]:
    return {
        "count": int(len(scores)),
        "mean": float(np.mean(scores)),
        "std": float(np.std(scores)),
        "min": float(np.min(scores)),
        "p01": float(np.percentile(scores, 1)),
        "p05": float(np.percentile(scores, 5)),
        "p10": float(np.percentile(scores, 10)),
        "p50": float(np.percentile(scores, 50)),
        "p95": float(np.percentile(scores, 95)),
        "max": float(np.max(scores)),
        "flagged_pct_at_train_p05": float(np.mean(scores <= threshold_p5) * 100.0),
    }


def _train_single_family(
    family_name: str,
    records: List[Dict[str, Any]],
    source_files: List[str],
    extractor_fn: Callable[[pd.DataFrame], pd.DataFrame],
    numeric_cols: List[str],
    categorical_cols: List[str],
    feature_order: List[str],
    processed_dir: str,
    artifacts_dir: str,
) -> Dict[str, Any]:
    cleaned_df, clean_report = clean_normalized_records(records, deduplicate=True)
    train_df, holdout_df = _split_by_source_archive(cleaned_df, holdout_ratio=0.2)

    X_train = extractor_fn(train_df)
    X_holdout = extractor_fn(holdout_df)

    # Save processed feature snapshots (excluded from Git)
    os.makedirs(processed_dir, exist_ok=True)
    X_train.to_csv(os.path.join(processed_dir, f"{family_name}_train_features.csv"), index=False)
    X_holdout.to_csv(os.path.join(processed_dir, f"{family_name}_holdout_features.csv"), index=False)

    # Primary model (contamination=0.05, random_state=42)
    primary_pipe = build_isolation_forest_pipeline(
        numeric_cols, categorical_cols, contamination=0.05, n_estimators=200, random_state=42
    )
    primary_pipe.fit(X_train)

    train_scores = primary_pipe.decision_function(X_train)
    holdout_scores = primary_pipe.decision_function(X_holdout)

    p05_thresh = float(np.percentile(train_scores, 5))
    p01_thresh = float(np.percentile(train_scores, 1))

    # Stability check across seeds (42 vs 7 vs 123) on holdout
    seed_scores = {}
    seed_flags = {}
    for seed in (42, 7, 123):
        p = build_isolation_forest_pipeline(
            numeric_cols, categorical_cols, contamination=0.05, n_estimators=200, random_state=seed
        )
        p.fit(X_train)
        s = p.decision_function(X_holdout)
        seed_scores[seed] = s
        seed_flags[seed] = set(np.where(s <= np.percentile(s, 5))[0].tolist())

    # Spearman rank correlation & Jaccard overlap of top 5% flagged
    spearman_42_7 = float(pd.Series(seed_scores[42]).corr(pd.Series(seed_scores[7]), method="spearman"))
    spearman_42_123 = float(pd.Series(seed_scores[42]).corr(pd.Series(seed_scores[123]), method="spearman"))

    def _jaccard(a: set, b: set) -> float:
        return float(len(a & b) / len(a | b)) if (a | b) else 1.0

    jaccard_42_7 = _jaccard(seed_flags[42], seed_flags[7])
    jaccard_42_123 = _jaccard(seed_flags[42], seed_flags[123])

    # Contamination sensitivity check (0.02, 0.05, 0.10)
    contamination_rates = {}
    for contam in (0.02, 0.05, 0.10):
        pc = build_isolation_forest_pipeline(
            numeric_cols, categorical_cols, contamination=contam, n_estimators=200, random_state=42
        )
        pc.fit(X_train)
        preds_h = pc.predict(X_holdout)
        contamination_rates[str(contam)] = float(np.mean(preds_h == -1) * 100.0)

    # Save primary pipeline artifact
    os.makedirs(artifacts_dir, exist_ok=True)
    model_path = os.path.join(artifacts_dir, f"{family_name}_pipeline.joblib")
    joblib.dump(primary_pipe, model_path)

    return {
        "family": family_name,
        "model_type": "IsolationForest",
        "model_version": "1.0.0",
        "dataset_fingerprint": compute_dataset_fingerprint(source_files),
        "source_file_count": len(source_files),
        "cleaning_report": {
            "input_count": clean_report.input_count,
            "output_count": clean_report.output_count,
            "duplicates_removed": clean_report.duplicates_removed,
            "invalid_timestamps": clean_report.invalid_timestamps,
            "invalid_ips_cleared": clean_report.invalid_ips_cleared,
            "invalid_ports_cleared": clean_report.invalid_ports_cleared,
        },
        "split": {
            "method": "group_aware_by_source_archive",
            "train_records": int(len(train_df)),
            "holdout_records": int(len(holdout_df)),
            "train_archives": int(train_df["extra_source_archive"].nunique()),
            "holdout_archives": int(holdout_df["extra_source_archive"].nunique()),
        },
        "features": {
            "numeric": numeric_cols,
            "categorical": categorical_cols,
            "feature_order": feature_order,
        },
        "thresholds": {
            "p05_medium_anomaly": p05_thresh,
            "p01_high_anomaly": p01_thresh,
        },
        "train_score_distribution": _score_summary(train_scores, p05_thresh),
        "holdout_score_distribution": _score_summary(holdout_scores, p05_thresh),
        "stability": {
            "spearman_seed_42_vs_7": spearman_42_7,
            "spearman_seed_42_vs_123": spearman_42_123,
            "top5pct_jaccard_42_vs_7": jaccard_42_7,
            "top5pct_jaccard_42_vs_123": jaccard_42_123,
        },
        "contamination_sensitivity_holdout_flagged_pct": contamination_rates,
        "artifact_file": os.path.basename(model_path),
    }, train_scores, holdout_scores


def run_training(
    raw_datasets_dir: str = os.path.join("ml", "datasets", "raw", "Security-Datasets-master", "datasets"),
    processed_dir: str = os.path.join("ml", "datasets", "processed"),
    artifacts_dir: str = os.path.join("ml", "artifacts"),
) -> Dict[str, Any]:
    """Execute training for Windows Event JSONL and Zeek JSONL families."""
    win_records, win_files = load_otrf_windows_sample(raw_datasets_dir, max_files=45, max_lines_per_file=800)
    zeek_records, zeek_files = load_otrf_zeek_sample(raw_datasets_dir, max_lines_per_file=10000)

    win_meta, win_tr_s, win_ho_s = _train_single_family(
        "windows_event_jsonl",
        win_records,
        win_files,
        extract_windows_features,
        WINDOWS_NUMERIC_FEATURES,
        WINDOWS_CATEGORICAL_FEATURES,
        WINDOWS_FEATURE_ORDER,
        processed_dir,
        artifacts_dir,
    )

    zeek_meta, zeek_tr_s, zeek_ho_s = _train_single_family(
        "zeek_jsonl",
        zeek_records,
        zeek_files,
        extract_zeek_features,
        ZEEK_NUMERIC_FEATURES,
        ZEEK_CATEGORICAL_FEATURES,
        ZEEK_FEATURE_ORDER,
        processed_dir,
        artifacts_dir,
    )

    metadata = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "learning_paradigm": "unsupervised_anomaly_detection",
        "disclaimer": (
            "Unsupervised Isolation Forest anomaly scores support analyst prioritization "
            "and do not represent verified malicious labels or Sigma rule matches."
        ),
        "families": {
            "windows_event_jsonl": win_meta,
            "zeek_jsonl": zeek_meta,
        },
        "unsupported_for_ml_training": {
            "linux_auditd": "Only 2 small files (680 B and 714 B) present in OTRF; parser supported, ML training deferred until larger Linux dataset is provided."
        },
    }

    with open(os.path.join(artifacts_dir, "model_metadata.json"), "w", encoding="utf-8") as fh:
        json.dump(metadata, fh, indent=2)

    return {
        "metadata": metadata,
        "scores": {
            "windows_event_jsonl": (win_tr_s, win_ho_s),
            "zeek_jsonl": (zeek_tr_s, zeek_ho_s),
        },
    }
