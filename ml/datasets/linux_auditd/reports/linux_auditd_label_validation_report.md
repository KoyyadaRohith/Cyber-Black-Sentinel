# Linux Auditd Label Validation Report (Phase 02)

## 1. Labelling Policy
Training labels are restricted strictly to two classes:
- `NORMAL`
- `SUSPICIOUS`

Rules enforced:
- Do **not** label every failed login as malicious.
- Do **not** label every successful login as normal.
- Do **not** auto-generate training labels from Sentinel's current deterministic rules (`CBS-AUDITD-*` / `CBS-AUTH-SEQ-*`) and then claim rule agreement proves ML accuracy (circular validation).
- Preserve uncertain / ambiguous ground truth separately in `labels/uncertain/` rather than forcing into `NORMAL` or `SUSPICIOUS`.

## 2. Current Label Counts
| Split | `NORMAL` | `SUSPICIOUS` | Uncertain / Excluded |
|---|---:|---:|---:|
| Training | 0 | 0 | 0 |
| Validation | 0 | 0 | 0 |
| Independent Test | 0 | 0 | 0 |

## 3. Synthetic 57-Record Test File Disposition
- File: `cyber_black_sentinel_20ip_authentication_logset_v2.log`
- Rule-based output: `36 Suspicious` / `21 Normal`
- **Disposition:** Excluded from ML ground-truth labels and independent test metrics. Retained strictly as a **parser & deterministic rule regression fixture**.
