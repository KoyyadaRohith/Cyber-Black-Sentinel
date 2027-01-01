# Logset Upload Contract (Cyber Black Sentinel)

**Purpose:** Exact field contract required for a logset to execute Sentinel's **existing trained ML model (`pu_bagging_random_forest v1.0.0`)** cleanly without fabricated fields.

---

## 1. Supported Upload File Format

- Accepted upload extension in Log Analysis API: **`.log`** (`.csv`, `.json`, `.jsonl`, `.txt` uploads are currently disabled by policy in `LogService.process_upload`).
- Note: LogX Threat Detection service (`LogXThreatDetectionService.run_on_analysis_job`) evaluates persisted `log_events` rows containing the required authentication fields below.

## 2. Required Fields for Trained ML Model (`pu_bagging_random_forest v1.0.0`)

Every record submitted to the ML inference engine **must** provide these 5 genuine fields:

| Field | Type | Required | Valid Examples / Constraints |
| --- | --- | :---: | --- |
| `event_time` | `int` (Unix epoch seconds) | **Yes** | Non-negative integer (e.g., `1798711200`) |
| `auth_type` | `str` | **Yes** | Non-empty: `Kerberos`, `NTLM`, `Negotiate`, `MICROSOFT_AUTHENTICATION_PACKAGE_V1_0` |
| `logon_type` | `str` | **Yes** | Non-empty: `Network`, `Interactive`, `RemoteInteractive`, `Batch`, `Service`, `Unlock`, `NewCredentials`, `CachedInteractive` |
| `auth_orientation` | `str` | **Yes** | Non-empty: `LogOn`, `LogOff`, `TGS`, `TGT`, `AuthMap`, `ScreenLock`, `ScreenUnlock` |
| `success_or_failure` | `str` | **Yes** | `Success` or `Fail` |

## 3. Optional Context & Enrichment Fields

| Field | Type | Purpose |
| --- | --- | --- |
| `record_id` | `str` | Unique record identifier (auto-assigned if omitted) |
| `source_computer` / `source_ip` | `str` | Remote source host / IPv4 or IPv6 (eligible for TI lookup if public) |
| `dest_computer` / `destination_ip` | `str` | Destination host / IPv4 or IPv6 (never copied from `source_ip`) |
| `source_user_domain` / `username` | `str` | Account identifier |

## 4. What Is **NOT** Compatible With the Current ML Model

- **Linux `auditd` `USER_AUTH` logs** lack `auth_type` and `logon_type`. They **cannot** be scored by `pu_bagging_random_forest v1.0.0` without inventing Windows AD fields (strictly forbidden).
- To support native ML scoring on Linux `auditd`, a **dedicated Linux-native model** must be trained on genuine Linux `auditd` features (`ml/feature_engineering/linux_auditd_features.py`) using a properly labeled host-level dataset (see Phase 02E).

## 5. Threat Intelligence Eligibility Rules

- Only **valid public IPv4 / IPv6** addresses from `source_ip` and `destination_ip` are queried against VirusTotal and AbuseIPDB.
- Private (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), loopback, link-local, multicast, and reserved addresses are skipped.
- Source IP and destination IP are always preserved independently and deduplicated before provider requests.
