# Linux Auditd Data Quality Report (Phase 02)

## 1. Local Training Data Status
- **Real labeled Linux auditd SSH authentication records available locally:** `0`
- **Synthetic regression dataset audited (excluded from training):** `cyber_black_sentinel_20ip_authentication_logset_v2.log`

## 2. Quality Audit — Synthetic Regression File (Reference Only)
| Metric | Value |
|---|---:|
| Total lines | 57 |
| Successfully parsed | 57 / 57 (100%) |
| Malformed records | 0 |
| Grouped events | 57 (distinct serials `10001`–`10057`) |
| Unique IPs | 20 (19 IPv4 + 1 IPv6 `2a06:4880::19`) |
| Unique usernames | 19 |
| Event types | `USER_AUTH` only (57) |
| Auth results | `Failed`: 33, `Successful`: 24 |
| Missing `hostname` | 57 / 57 (`hostname=?` in source) |
| Missing `destination_ip` | 57 / 57 (absent in source) |
| Duplicate records | 0 |
| Invalid timestamps | 0 |

## 3. Quality Gate for Future External Imports
Any dataset imported into `ml/datasets/linux_auditd/raw/` must pass:
1. SHA-256 checksum recorded in `metadata/manifest.json`.
2. Zero overwriting of original raw files.
3. Parsed using `ml/preprocessing/parsers/linux_auditd_parser.py` + `group_auditd_records()`.
4. Distinct hosts, users, timestamps, and both `NORMAL` and `SUSPICIOUS` event types verified.
5. Uncertain / malformed records logged and excluded from clean training splits.
