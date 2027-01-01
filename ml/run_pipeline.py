"""Reproducible end-to-end Phase 3 ML pipeline runner."""

import json
from ml.evaluation.evaluate_models import generate_evaluation_outputs
from ml.training.train_isolation_forest import run_training


def main() -> None:
    print("Running Phase 3 OTRF Isolation Forest pipeline...")
    training_output = run_training()
    eval_summary = generate_evaluation_outputs(training_output)
    print("Training and evaluation complete.")
    print(json.dumps(eval_summary, indent=2))


if __name__ == "__main__":
    main()
