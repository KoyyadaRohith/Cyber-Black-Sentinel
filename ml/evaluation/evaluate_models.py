"""Generate unsupervised anomaly-score evaluation plots and metrics summary."""

import json
import os
from typing import Any, Dict, Tuple

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np


def generate_evaluation_outputs(
    training_output: Dict[str, Any],
    plots_dir: str = os.path.join("ml", "evaluation", "plots"),
    artifacts_dir: str = os.path.join("ml", "artifacts"),
) -> Dict[str, Any]:
    """Save distribution histograms and evaluation_metrics.json."""
    os.makedirs(plots_dir, exist_ok=True)
    metadata = training_output["metadata"]
    scores_map: Dict[str, Tuple[np.ndarray, np.ndarray]] = training_output["scores"]

    eval_summary: Dict[str, Any] = {
        "generated_at_utc": metadata["generated_at_utc"],
        "learning_paradigm": metadata["learning_paradigm"],
        "families": {},
    }

    for family, (train_s, holdout_s) in scores_map.items():
        fam_meta = metadata["families"][family]
        p05 = fam_meta["thresholds"]["p05_medium_anomaly"]
        p01 = fam_meta["thresholds"]["p01_high_anomaly"]

        fig, ax = plt.subplots(figsize=(8, 4.5))
        ax.hist(train_s, bins=40, alpha=0.65, density=True, label="Train Split", color="#2563eb")
        ax.hist(holdout_s, bins=40, alpha=0.55, density=True, label="Unseen-Scenario Holdout", color="#0f172a")
        ax.axvline(p05, color="#d97706", linestyle="--", linewidth=1.5, label=f"p05 Threshold ({p05:.3f})")
        ax.axvline(p01, color="#dc2626", linestyle=":", linewidth=1.5, label=f"p01 Threshold ({p01:.3f})")
        ax.set_title(f"{family} – Isolation Forest Anomaly Score Distribution")
        ax.set_xlabel("Decision Function Score (lower = more anomalous)")
        ax.set_ylabel("Density")
        ax.legend()
        fig.tight_layout()

        plot_path = os.path.join(plots_dir, f"{family}_score_distribution.png")
        fig.savefig(plot_path, dpi=150)
        plt.close(fig)

        eval_summary["families"][family] = {
            "train_distribution": fam_meta["train_score_distribution"],
            "holdout_distribution": fam_meta["holdout_score_distribution"],
            "stability": fam_meta["stability"],
            "contamination_sensitivity": fam_meta["contamination_sensitivity_holdout_flagged_pct"],
            "plot_path": plot_path,
        }

    with open(os.path.join(artifacts_dir, "evaluation_metrics.json"), "w", encoding="utf-8") as fh:
        json.dump(eval_summary, fh, indent=2)

    return eval_summary
