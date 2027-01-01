# Linux auditd Log Analysis Detection Audit

**Date:** 2026-12-27  
**Scope:** Read-only root-cause investigation of why uploaded `linux_auditd` logs display:
- **ML Prediction:** `Model Unavailable`
- **Anomaly Score:** `—`
- **Detection Result:** `Not Fully Evaluated`
- **Severity:** `Informational`

No application code, ML models, thresholds, or database schemas were modified during this audit.

---

## 1. Executive Summary

The observed output is **accurate and intentional** given the current parser and rule engine capabilities — **not** a UI rendering bug or data loss:

1. **No trained ML model exists for `linux_auditd`** (only `windows_event_jsonl` and `zeek_jsonl` have Isolation Forest artifacts).
2. **All 4 built-in Sigma YAML rules target Windows or SMB port 445** — zero rules match Linux `auditd` events.
3. **The rule engine has no access to key Linux `auditd` fields** (`event_type`, `source_ip`, `username`, `extra.res`, `extra.success`, `extra.op`).
4. **The rule engine is strictly single-event stateless** — it explicitly does not support `timeframe`, aggregation, or repeated failed-login counting.
5. Because neither a rule match nor an ML prediction occurred, `LogService` honestly assigns `Not Fully Evaluated` and `informational` severity.

---

## 2. Detailed Findings by Area

### 2.1 Linux auditd Parser Field Extraction
**File:** `ml/preprocessing/parsers/linux_auditd_parser.py`

| Field | How It Is Extracted | Notes / Limitations |
|---|---|---|
| `event_timestamp` | Regex `audit(<epoch>:<serial>)` → float, converted to ISO-8601 UTC in `LogService._normalize_timestamp()` | Working as expected. |
| `event_id` | Audit serial number (`serial`) | Unique sequence number per audit record — **not** a semantic event type ID like Windows `4688`. |
| `event_source` | Hardcoded `"linux_auditd"` | Working as expected. |
| `event_type` | `type=<REC_TYPE>` (e.g., `USER_AUTH`, `USER_CMD`, `EXECVE`, `USER_LOGOUT`) | Extracted correctly on normalized record. |
| `host` | `hostname` → fallback `node` | Cleaned via `_clean_val()`; `?`, `(null)`, `none`, `unset` become `None`. |
| `source_ip` | `addr` → fallback `src`, validated via `ipaddress.ip_address()` | Rejects invalid values/hostnames/`?`. Works when `addr` is present inside nested `msg='...'`. |
| `username` | `acct` → fallback `uid` → fallback `auid` | Nested `msg='...'` is unwrapped first. If `acct` is absent (e.g., some `USER_CMD`/`USER_LOGOUT` lines), falls back to numeric UID (`"0"`, `"1000"`). |
| `process_name` | `exe` → fallback `comm` | Extracted correctly. |
| `command_line` | `cmd` → or joined `EXECVE` `a0`, `a1`, ... | Extracted correctly. |
| `destination_ip`, `destination_port`, `protocol` | Not present in standard `auditd` auth/exec lines | Remain `None`. |

**Minor Parser Note:**  
Because `_KV_RE` uses `(".*?"|\'.*?\'|\S+)` and nested `msg='...'` is unwrapped with `kv.setdefault(...)`, outer keys take precedence over nested `msg` keys. This works for standard `auditd` records, though escaped quotes inside `msg` are not unescaped.

### 2.2 Authentication Success / Failure Extraction
**File:** `ml/preprocessing/parsers/linux_auditd_parser.py` (lines 79–91)

The parser **does extract** authentication and syscall outcome values:
- `extra["res"]` — PAM/user-space result (e.g., `success` / `failed` on `USER_AUTH`, `USER_CMD`).
- `extra["success"]` — kernel syscall result (e.g., `yes` / `no` on `SYSCALL`).
- `extra["op"]` — operation name (e.g., `PAM:authentication`).
- `extra["exit"]`, `extra["syscall"]`, `extra["uid"]`, `extra["auid"]`, `extra["pid"]`, `extra["ppid"]`, `extra["terminal"]`.

**Gap:** None of these outcome fields are promoted to top-level normalized fields, and none are readable by `DetectionService`.

### 2.3 ML Model Availability
**File:** `backend/app/services/ml_service.py` (lines 50–70)

```python
if fmt not in predictor.pipelines:
    predictions = [
        {
            "record_index": rec.get("record_index", idx + 1),
            "anomaly_status": "Model Unavailable",
            "priority_tier": "Info",
            "anomaly_score": None,
        }
        ...
    ]
```

- Trained Isolation Forest pipelines exist **only** for `windows_event_jsonl` (17 features) and `zeek_jsonl` (19 features).
- `linux_auditd` is intentionally reported as `Model Unavailable` with `anomaly_score: None` (`—` in UI) and `ml_supported: False`. No fake predictions are generated.

### 2.4 Built-In Rule Compatibility with Linux auditd
**File:** `backend/app/services/detection_service.py` (lines 6–64)

| Rule ID | Title | Target Field / Value | Matches `linux_auditd`? |
|---|---|---|---|
| `CBS-SIGMA-001` | Encoded PowerShell Execution Hint | `command_line\|contains`: `"-enc"`, `"-encodedcommand"` | No (Windows PowerShell) |
| `CBS-SIGMA-002` | Suspicious Command Shell Discovery Utility | `process_name\|endswith`: `\whoami.exe`, `\net.exe`, `\nltest.exe` | No (Windows executables) |
| `CBS-SIGMA-003` | Windows Process Creation (4688) with cmd.exe | `event_id: "4688"` + `command_line\|contains: "cmd.exe"` | No (Windows EventID 4688) |
| `CBS-SIGMA-004` | SMB Lateral Movement Port 445 Connection | `destination_port: 445` | No (`destination_port` is `None` in `auditd`) |

**Supported Sigma Fields (`SUPPORTED_SIGMA_FEATURES["fields"]`):**  
`event_id`, `process_name`, `parent_process`, `command_line`, `event_source`, `protocol`, `destination_port`

Missing from `SUPPORTED_SIGMA_FEATURES["fields"]`:
- `event_type` (cannot match `USER_AUTH`, `USER_CMD`, `EXECVE`, etc.)
- `username` (cannot detect root/privileged auth)
- `source_ip`
- `extra.*` (`extra.res`, `extra.success`, `extra.op`, `extra.uid`, `extra.auid`)

### 2.5 Why Repeated Authentication Events Do Not Trigger Rules
**File:** `backend/app/services/detection_service.py` (lines 11–15, 96–140)

`DetectionService.evaluate_events()` is strictly **stateless and single-event**:
- Loops `for rec in normalized_records:` and evaluates each record in isolation.
- Does **not** track counts per `(source_ip, username)`, sliding time windows, or failure-followed-by-success sequences.
- `SUPPORTED_SIGMA_FEATURES["unsupported"]` explicitly lists:
  - `"timeframe / aggregation / near operators"`
  - `"1 of selection* / all of them wildcards"`
  - `"regex (|re) and base64offset modifiers"`

As a result, even 5+ consecutive `USER_AUTH` events with `res=failed` from the same IP in 5 seconds produce **0 rule matches**.

### 2.6 Why Detection Result Is `Not Fully Evaluated` & Severity Is `Informational`
**File:** `backend/app/services/log_service.py` (lines 112–138)

```python
elif ml_unavailable:
    classification = "Not Fully Evaluated"
    detection_source = "none"
    detection_reason = "No compatible ML model is available for this log format; rule checks completed with no matches."
    cls_counts["not_fully_evaluated"] += 1
```

Severity starts at `"informational"` and only increases if:
- `has_rules` is `True` (max rule severity), OR
- `ml_is_anomalous` is `True` (model `priority_tier`).

Since both are `False` on `linux_auditd` today, every record accurately receives `Not Fully Evaluated` and `Informational`. Public IP addresses alone are **not** used to mark events as `Suspicious`.

---

## 3. Summary of Exact Root Causes

1. **No ML model trained for `linux_auditd`** → `Model Unavailable`, `Anomaly Score: —`.
2. **Zero Linux `auditd` rules in `BUILTIN_SIGMA_YAML_RULES`** → `0` rule matches.
3. **Rule engine cannot inspect `event_type`, `username`, `extra.res`, `extra.success`, or `extra.op`** → cannot evaluate auth success/failure even on single events.
4. **No frequency/windowed aggregation in `DetectionService`** → cannot detect repeated failed authentication bursts or failed-then-succeeded sequences.
5. **Honest fallback classification** → `Not Fully Evaluated` / `Informational` whenever rules don't match and ML is unavailable.

---

## 4. Recommended Fixes (Awaiting Project-Owner Approval)

| Priority | Proposed Change | Files | Schema / ML Impact |
|---|---|---|---|
| **1 (Low Risk)** | Extend `DetectionService` field lookup to support `event_type`, `username`, `source_ip`, and dotted `extra.*` keys (e.g., `extra.res`, `extra.success`, `extra.op`). | `backend/app/services/detection_service.py` | None |
| **2 (Low Risk)** | Add deterministic, documented Linux `auditd` rules: e.g., single failed `USER_AUTH` (`extra.res == "failed"` → `Low`), suspicious `EXECVE` commands where verified (without flagging benign `/usr/bin/dd` or normal logins). | `backend/app/services/detection_service.py` | None |
| **3 (Medium Value)** | Add a separate, transparent **stateful sequence/frequency detector** (NOT falsely labelled as Sigma) for: (a) repeated `USER_AUTH` failures (`>= 3`–`5` within a window per `source_ip` or `username` → `Medium`/`High`), and (b) failed logins followed by `res=success` from the same `source_ip`/`username`. | `backend/app/services/detection_service.py` | None |
| **4 (Optional UX)** | Keep `ML Prediction: Model Unavailable` and `Anomaly Score: —` clearly honest; when a rule triggers on a `linux_auditd` record, `LogService` already elevates it to `Suspicious` with rule severity. | Already handled in `log_service.py` | None |

---

## 5. Non-Changes Confirmed

- No ML models trained or modified.
- No thresholds changed.
- No fake predictions or anomaly scores generated.
- No database schema or RLS changes made.
- Public IPs are **not** automatically classified as `Suspicious`.

**Status:** Audit complete. Stopped and awaiting project-owner approval before implementing any changes.
