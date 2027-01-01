# Model Evaluation Report  Cyber Black Sentinel (V1.0)

**Evaluation Paradigm:** Unsupervised Score Distribution, Seed Stability, Sensitivity & Unseen-Scenario Behavior  
*(Supervised metrics such as precision, recall, F1-score, and malicious-class accuracy are intentionally omitted because no verified record-level ground-truth labels exist in the OTRF dataset.)*

---

## 1. Anomaly Score Distributions (`decision_function`, lower = more anomalous)

| Family | Split | Count | Mean | Std | Min | p01 | p05 | p50 | Max | Flagged % at Train p05 |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`windows_event_jsonl`** | Train | 14,675 | 0.0272 | 0.0181 | -0.1190 | -0.0833 | 0.0000 | 0.0303 | 0.0767 | 5.15% |
| **`windows_event_jsonl`** | Holdout | 3,251 | 0.0247 | 0.0162 | -0.1197 | -0.0679 | 0.0076 | 0.0255 | 0.0655 | 2.95% |
| **`zeek_jsonl`** | Train | 1,728 | 0.1166 | 0.0543 | -0.0934 | -0.0648 | 0.0000 | 0.1370 | 0.1574 | 5.03% |
| **`zeek_jsonl`** | Holdout | 2,529 | 0.0386 | 0.0477 | -0.1067 | -0.0606 | -0.0273 | 0.0174 | 0.1210 | 21.67% |

### Interpretation
- **`windows_event_jsonl`:** Train and unseen-scenario holdout distributions align closely (mean `0.0272` vs `0.0247`), with `2.95%` of unseen-scenario events flagged at the training `p05` thresholddemonstrating controlled alert volume for analyst prioritization.
- **`zeek_jsonl`:** Unseen-scenario holdout (`2,529` records from 2 held-out campaign archives) shows a noticeable distribution shift (`21.67%` flagged at train `p05`), reflecting genuine network traffic differences across distinct attack scenarios and a smaller training sample (`1,728` records). Analysts should treat Zeek anomaly flags as relative priority rankings within a capture rather than absolute threat verdicts.

---

## 2. Stability & Contamination Sensitivity (on Unseen Holdout)

| Metric | `windows_event_jsonl` | `zeek_jsonl` |
| :--- | :---: | :---: |
| Spearman Rank Correlation (Seed 42 vs 7) | 0.7085 | 0.8818 |
| Spearman Rank Correlation (Seed 42 vs 123) | 0.8366 | 0.8971 |
| Top-5% Flagged Jaccard Overlap (Seed 42 vs 7) | 0.2981 | 0.6346 |
| Top-5% Flagged Jaccard Overlap (Seed 42 vs 123) | 0.2361 | 0.5644 |
| Holdout Flagged % (`contamination=0.02` / `0.05` / `0.10`) | 1.35% / 2.95% / 6.89% | 2.06% / 21.67% / 51.21% |

---

## 3. Evaluation Plots & Limitations
- Plots saved to `ml/evaluation/plots/windows_event_jsonl_score_distribution.png` and `ml/evaluation/plots/zeek_jsonl_score_distribution.png`.
- **Key Limitations:** (1) Unsupervised anomaly ≠ malicious (rare benign admin activity can score low, and stealthy attacks mimicking normal volume can score high); (2) Zeek model shows scenario-shift sensitivity due to limited training archives; (3) Must be paired with deterministic Sigma/rule detections in Phase 4 Log Analysis.
