# Feature Specification  Cyber Black Sentinel (V1.0)

**Package:** `ml/feature_engineering/`  
**Design Rule:** Separate feature pipelines per log family; zero target/label leakage; 100% reproducible at inference time.

---

## 1. Family 1: `windows_event_jsonl` (`windows_features.py`, 17 Features)

- **Numeric (14):** `hour_of_day`, `day_of_week`, `has_command_line`, `cmd_length`, `cmd_arg_count`, `cmd_entropy` (Shannon entropy), `cmd_special_char_ratio`, `has_process`, `has_parent_process`, `has_network_fields`, `is_system_user`, `has_granted_access`, `message_length`, `inter_event_seconds` (clipped `[0, 3600]`).
- **Categorical (3):** `event_id_cat`, `channel_cat`, `event_type_cat` (encoded via `OneHotEncoder(handle_unknown="ignore")`).

---

## 2. Family 2: `zeek_jsonl` (`zeek_features.py`, 19 Features)

- **Numeric (15):** `hour_of_day`, `day_of_week`, `inter_event_seconds`, `source_port`, `destination_port`, `is_well_known_dst_port`, `is_internal_orig`, `is_internal_resp`, `duration` (clipped `[0, 86400]`), `orig_bytes` (`log1p`), `resp_bytes` (`log1p`), `orig_pkts` (`log1p`), `resp_pkts` (`log1p`), `bytes_ratio`, `history_len`.
- **Categorical (4):** `stream_cat`, `protocol_cat`, `service_cat`, `conn_state_cat`.

---

## 3. Excluded Features (Leakage & Fairness Safeguards)
- Raw IP addresses, usernames, hostnames, file paths, and dataset tags/filenames are **excluded** from model features so the model does not memorize lab hostnames or treat raw IPs/usernames as inherently anomalous.
- Unavailable external threat-intelligence fields (WHOIS, VirusTotal, AbuseIPDB) are **never** included in ML features.
