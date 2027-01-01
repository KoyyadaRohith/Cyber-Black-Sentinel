# PHASE 02B — AIT-LDS Russell Mitchell Linux Auditd Validation Report

## 1. Source & Archive
- **Archive:** `C:\Users\koyya\Downloads\russellmitchell.zip` (untouched, outside OneDrive)
- **Simulation Period (`dataset.yaml`):** `2022-01-21T00:00:00` to `2022-01-25T00:00:00`
- **SHA-256:** `2da85d89764afa4ea3aa2b7565d246ccba25681866a516ddd151834089b5ab4c`
- **Extraction Performed:** None (streamed directly from ZIP in memory)

## 2. Entry Sizes
| Entry | Compressed | Uncompressed |
|---|---:|---:|
| `dataset.yaml` | 0.00 MB | 97 bytes |
| `gather/internal_share/logs/audit/audit.log` | 0.01 MB | 130,164 bytes (0.12 MB) |
| `gather/intranet_server/logs/audit/audit.log` | 0.02 MB | 420,842 bytes (0.40 MB) |
| `labels/internal_share/logs/audit/audit.log` | 0.00 MB | 376 bytes |
| `labels/intranet_server/logs/audit/audit.log` | 0.00 MB | 2,397 bytes |

## 3. Host-by-Host Validation Results
| Metric | `internal_share` | `intranet_server` |
|---|---:|---:|
| Total original audit lines | 732 | 2,316 |
| Parsed OK (Phase 01 parser) | **732 / 732 (100%)** | **2,316 / 2,316 (100%)** |
| Parse errors | 0 | 0 |
| Grouped events | 724 | 2,308 |
| Duplicate raw lines | 0 | 0 |
| Outside simulation period | 0 | 0 |
| Label entries | 2 | 9 |
| Duplicate / unmatched labels | 0 / 0 | 0 / 0 |
| Auth-relevant events | 424 | 1,222 |
| Auth results | `Successful`: 424 (`Failed`: **0**) | `Successful`: 1,222 (`Failed`: **0**) |
| Labeled attack auth events | **0** (`SERVICE_START`/`SERVICE_STOP` only) | **6** (`escalate` / `attacker_change_user`) |
| Missing `source_ip` | **732 / 732 (100%)** | **2,295 / 2,316 (99.1%)** |
| Unique `source_ip` | 0 | 1 |
| Unique usernames | 2 | 4 |
| Missing `username` | 8 | 8 |

## 4. Training Suitability Decision
**Verdict: `NOT SUITABLE` alone for Linux SSH authentication ML training (Phase 03).**

- **Phase 01 Parser Compatibility:** **PASS** — `3,048 / 3,048` real AIT-LDS lines parsed cleanly with zero errors.
- **Label Quality:** **PASS** — `11 / 11` JSONL line-number labels matched cleanly inside the simulation window.
- **SSH Auth / Failure Coverage:** **FAIL** — `0` failed logins, `0` SSH brute-force attacks, `0` password spraying, `99.1%–100%` missing `source_ip`, and only `6` labeled privilege-escalation auth events.
- **Recommendation:** Do **not** train a Linux authentication classifier solely on `russellmitchell.zip`. Check the remaining AIT-LDS v2 scenarios that include Hydra SSH/service brute-force attacks, or combine with a labeled SSH authentication / `auth.log` dataset (or BETH for syscall/privilege-escalation coverage).
