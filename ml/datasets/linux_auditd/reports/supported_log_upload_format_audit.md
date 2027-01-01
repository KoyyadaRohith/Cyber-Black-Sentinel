# Supported Log Upload Format Audit (Cyber Black Sentinel)

**Date:** 2027-01-01
**Scope:** Investigation only — zero production code, ML artifacts, DB schemas, or RLS policies modified. No external TI calls made. No synthetic logsets created.

---

## 1. Root Cause of Rejected Upload (`Cyber_Black_Sentinel_Model_TI_Test_Logset.log`)

The file extension (`.log`) passed `LogService.process_upload()`, **but** backend format auto-detection in `ml/preprocessing/parsers/detector.py::detect_format_from_lines()` rejected it.

### Actual File Content (first 3 lines inspected read-only)
```text
timestamp=2027-01-01T01:00:00Z event_time=2027-01-01T01:00:00Z provider=Microsoft-Windows-Security-Auditing windows_event_id=4625 ... auth_type=NTLM logon_type=Network ... success_or_failure=Failure ...
```

### Exact Failure Conditions in `detector.py`
1. **Not JSONL:** Lines do **not** start with `{` and end with `}` (it is plain-text `key=value`), so both `zeek_jsonl` and `windows_event_jsonl` checks are skipped.
2. **Not Linux `auditd`:** Lines do **not** match `^type=[A-Z0-9_]+\s+msg=audit\(\d+(?:\.\d+)?:\d+\):`, so `linux_auditd` is skipped.
3. **Not CSV:** `looks_like_csv_log()` returns `False`.
4. **Result:** `detect_format_from_lines()` returns `None` → `registry.py::parse_lines()` returns `"unsupported"` with error `"Unsupported or empty log format; unable to auto-detect supported format."`.

### Secondary Schema Mismatches Found Inside the Rejected File
Even if converted to JSONL:
- `success_or_failure` uses **`"Failure"`** instead of **`"Fail"`** (the trained `pu_bagging_random_forest v1.0.0` feature schema expects `"Success"` or `"Fail"`).
- `event_time` is an ISO string rather than Unix epoch integer seconds (though `_to_epoch_int()` in `logx_threat_detection/service.py` can parse ISO-8601 UTC strings).
- Detection keys must include at least one PascalCase Windows key (`EventID`, `Channel`, `EventTime`, `SourceName`, or `TimeCreated`).

---

## 2. Officially Supported Upload Formats in Current Code

Accepted upload extension in `LogService.process_upload()`: **`.log` only** (`.csv`, `.json`, `.jsonl`, `.txt` are explicitly blocked in `backend/app/services/log_service.py`).

| Format Name | Detection Rule (`detector.py`) | Parser Function (`registry.py`) | Reaches Isolation Forest (`ml/inference.py`) | Reaches `pu_bagging_random_forest v1.0.0` (`LogXThreatDetectionService`) | Source & Destination IP Fields |
| --- | --- | --- | :---: | :---: | --- |
| **`windows_event_jsonl`** | JSON line `{...}` containing **any** of `EventID`, `Channel`, `EventTime`, `SourceName`, `TimeCreated` | `parse_windows_event_line` (`windows_parser.py`) | **Yes** | **Yes** *(when JSON also contains `event_time`, `auth_type`, `logon_type`, `auth_orientation`, `success_or_failure`)* | `SourceIp`/`IpAddress` → `source_ip`; `DestinationIp` → `destination_ip` |
| **`zeek_jsonl`** | JSON line `{...}` containing `@stream` AND (`ts` OR `uid`) | `parse_zeek_line` (`zeek_parser.py`) | **Yes** | **No** (lacks AD auth fields) | `id_orig_h` → `source_ip`; `id_resp_h` → `destination_ip` |
| **`linux_auditd`** | Regex `^type=[A-Z0-9_]+\s+msg=audit\(\d+(?:\.\d+)?:\d+\):` | `parse_linux_auditd_line` (`linux_auditd_parser.py`) | **No** (deterministic rules only) | **No** (lacks `auth_type`, `logon_type`) | `addr`/`src`/`saddr`/`rhost` → `source_ip`; `dst`/`daddr`/`dest`/`dst_ip`/`laddr` → `destination_ip` (never copies `addr`) |
| `csv_log` | `looks_like_csv_log()` | `parse_csv_lines` | **Blocked** in `LogService.process_upload()` | **No** | N/A |

---

## 3. Exact Accepted Examples (from Existing Unit Test Fixture `ml/tests/test_parsers.py`)

### `windows_event_jsonl`
```json
{"EventID": 4688, "Channel": "Security", "Hostname": "dc01.corp.local", "EventTime": "2020-08-06 02:26:33", "CommandLine": "whoami.exe", "SubjectUserName": "SYSTEM"}
```

### `zeek_jsonl`
```json
{"@stream": "conn", "@system": "sensor1", "ts": 1588205199.82, "uid": "C123", "id_orig_h": "10.0.1.6", "id_orig_p": 54243, "id_resp_h": "10.0.0.4", "id_resp_p": 53, "proto": "udp", "service": "dns", "duration": 0.002}
```

### `linux_auditd`
```text
type=SYSCALL msg=audit(1604996384.965:93777): arch=c000003e syscall=59 success=yes exit=0 ppid=29002 pid=2168 uid=1000 exe="/usr/bin/dd"
```

---

## 4. Model Input Compatibility (`pu_bagging_random_forest v1.0.0`)

From `ml/artifacts/logx_threat_detection/feature_schema_v1.0.0.json` and `backend/app/services/logx_threat_detection/auth_predictor.py`:
- **Original training dataset:** `dataset/processed/LANL/auth/auth_ml_sample.jsonl.gz` (Windows AD / LANL authentication records).
- **Mandatory raw fields (5):**
  1. `event_time` (non-negative integer Unix epoch seconds; ISO string also accepted by `_to_epoch_int()`).
  2. `auth_type` (non-empty string: `Kerberos`, `NTLM`, `Negotiate`, `MICROSOFT_AUTHENTICATION_PACKAGE_V1_0`, etc.).
  3. `logon_type` (non-empty string: `Network`, `Interactive`, `RemoteInteractive`, `Batch`, `Service`, `Unlock`, `NewCredentials`, `CachedInteractive`, etc.).
  4. `auth_orientation` (non-empty string: `LogOn`, `LogOff`, `TGS`, `TGT`, `AuthMap`, `ScreenLock`, `ScreenUnlock`).
  5. `success_or_failure` (`"Success"` or **`"Fail"`** — **not** `"Failure"`).
- **15 raw engineered features → 40 transformed float32 features** (causal 300s window, strictly `< event_time`).
- **Threshold note:** `medium = 0.5`, `high = 0.9` (PU suspicion ranking score, not calibrated probability). Known-positive training samples are 100% `NTLM`.

---

## 5. Destination IP Handling (`windows_event_jsonl`)

- `windows_parser.py` maps:
  - `SourceIp` / `IpAddress` → `source_ip`
  - `DestinationIp` → `destination_ip`
- If `DestinationIp` is absent, `destination_ip` stays `None` (**never** copied from `SourceIp` / `IpAddress`).
- The entire original JSON object is preserved inside `raw_event` and passed directly to `_map_sentinel_event_to_auth_record()`.

---

## 6. Successful Existing Fixture Path

- **Smallest passing fixture in repo:** `ml/tests/test_parsers.py` (`test_windows_event_jsonl_parsing`, `test_zeek_jsonl_parsing`, `test_linux_auditd_parsing`).
- **Suitability for `pu_bagging_random_forest v1.0.0`:** The 2-line Windows fixture in `test_parsers.py` passes upload detection & parsing, **but** lacks `auth_type`, `logon_type`, `auth_orientation`, and `success_or_failure`, so it does **not** reach `pu_bagging_random_forest v1.0.0` without those genuine fields.

---

## 7. Recommended Format for Next Test Logset (`.log` File Containing JSONL)

To pass upload detection (`.log` extension + `windows_event_jsonl`), parse cleanly into **both** `source_ip` and `destination_ip`, **and** reach `pu_bagging_random_forest v1.0.0` without fabricating any fields, use **one JSON object per line** inside a `.log` file containing:
- **Detection & display keys:** `EventID`, `Channel`, `EventTime`, `Hostname`, `TargetUserName`, `SourceIp`, `DestinationIp`
- **LogX ML required keys (preserved in `raw_event`):** `event_time` (Unix epoch int), `auth_type`, `logon_type`, `auth_orientation`, `success_or_failure` (`"Success"` or **`"Fail"`**)

---

**STOP — Investigation complete. Waiting for your approval before generating another logset.**
