# Log Parser Documentation  Cyber Black Sentinel (V1.0)

**Package:** `ml/preprocessing/parsers/`  
**Schema Version:** `1.0.0`

---

## 1. Supported Log Formats (Validated Against OTRF Dataset)

1. **`windows_event_jsonl`**: Windows Security, Sysmon, PowerShell, and System JSONL/NDJSON records.
2. **`zeek_jsonl`**: Zeek network telemetry JSONL records (`@stream` + `ts`/`uid`).
3. **`linux_auditd`**: Linux `auditd` plain-text key-value records (`type=<TYPE> msg=audit(<epoch>:<serial>): ...`).

*Automatic Detection:* `detect_format_from_lines()` inspects up to 20 non-empty lines and selects the matching parser automatically without manual log-source selection. Unsupported or empty inputs return `detected_format="unsupported"` with an explicit error message.

---

## 2. Normalized Event Schema (`SCHEMA_VERSION = "1.0.0"`)

Every parsed event preserves `raw_event` and `record_index` alongside nullable normalized fields:
`event_timestamp`, `event_id`, `host`, `username`, `event_source`, `event_type`, `process_name`, `parent_process`, `command_line`, `source_ip`, `destination_ip`, `source_port`, `destination_port`, `protocol`, `label` (always `None` unless verified ground truth exists), and `extra` (source-specific attributes).

---

## 3. Data Quality Cleaning (`ml/preprocessing/cleaning/cleaner.py`)

`clean_normalized_records()` produces an explicit `CleaningReport` (never silently drops records):
- Parses ISO, Windows, and Unix-epoch timestamps to UTC (`NaT` on failure, counted in `invalid_timestamps`).
- Validates IPv4/IPv6 addresses (`ipaddress.ip_address`) and ports (`0..65535`).
- Deduplicates exact-fingerprint records when enabled and reports `duplicates_removed`.
