# Database Requirements & Proposed V1.0 Schema  Cyber Black Sentinel

**Document Status:** Phase 1  Proposed Database Architecture  
**Important Note:** The existing Supabase project could not be audited live during Phase 1 (access unavailable). No tables, migrations, or RLS policies have been created or modified. This document defines the **proposed V1.0 relational schema** to be reconciled against the existing Supabase database before Phase 2 migrations.

---

## 1. Design Principles

1. **Preserve Existing Supabase Project:** Reuse existing `auth.users` and any compatible existing tables/buckets after live audit.
2. **Row Level Security (RLS):** Every user-owned table must include `user_id uuid references auth.users(id)` and RLS policies restricting `SELECT`, `INSERT`, `UPDATE`, `DELETE` to `auth.uid() = user_id` (unless shared team roles are later introduced).
3. **Non-Destructive Evidence References:** Deleting an incident must never cascade-delete `analysis_jobs`, `log_events`, `threat_intel_lookups`, or `security_reports`.

---

## 2. Proposed Entity-Relationship Diagram

```mermaid
erDiagram
    profiles ||--o{ analysis_jobs : owns
    profiles ||--o{ threat_intel_lookups : performs
    profiles ||--o{ incidents : manages
    profiles ||--o{ security_reports : owns
    analysis_jobs ||--o{ log_events : contains
    log_events ||--o{ detection_findings : produces
    sigma_rules ||--o{ rule_matches : triggers
    log_events ||--o{ rule_matches : matches
    incidents ||--o{ incident_evidence : links
```

---

## 3. Proposed Table Specifications

### 3.1 `profiles`
- `id` (uuid, PK, FK → `auth.users.id`)
- `full_name` (text)
- `role` (text, default `'analyst'`)
- `created_at` (timestamptz)

### 3.2 `analysis_jobs`
- `id` (uuid, PK)
- `user_id` (uuid, FK → `auth.users.id`, indexed)
- `original_filename` (text)
- `detected_format` (text)
- `storage_path` (text  Supabase Storage path to preserved raw log)
- `status` (text: `pending`, `processing`, `completed`, `failed`)
- `total_records` (integer)
- `normal_count` (integer)
- `suspicious_count` (integer)
- `malicious_count` (integer)
- `extracted_iocs` (jsonb)
- `summary_metadata` (jsonb  observations, limitations)
- `error_message` (text, nullable)
- `created_at` (timestamptz)
- `completed_at` (timestamptz, nullable)

### 3.3 `log_events`
- `id` (uuid, PK)
- `job_id` (uuid, FK → `analysis_jobs.id`, indexed)
- `user_id` (uuid, FK → `auth.users.id`)
- `record_index` (integer  line/record number in original file)
- `event_timestamp` (timestamptz, nullable)
- `event_id` (text, nullable)
- `source_info` (text)
- `normalized_data` (jsonb)
- `raw_excerpt` (text)
- `ml_prediction` (text: `Normal`, `Suspicious`, `Potentially Malicious`)
- `ml_confidence` (numeric, nullable)
- `severity` (text)
- `detection_reason` (text)

### 3.4 `detection_findings`
- `id` (uuid, PK)
- `job_id` (uuid, FK → `analysis_jobs.id`)
- `event_id` (uuid, FK → `log_events.id`)
- `user_id` (uuid, FK → `auth.users.id`)
- `classification` (text: `Suspicious`, `Potentially Malicious`)
- `severity` (text)
- `summary` (text)
- `extracted_iocs` (jsonb)
- `created_at` (timestamptz)

### 3.5 `sigma_rules` & `rule_matches`
- **`sigma_rules`:** `id` (uuid, PK), `rule_code` (text), `title` (text), `severity` (text), `yaml_content` (text), `is_active` (boolean), `created_at` (timestamptz).
- **`rule_matches`:** `id` (uuid, PK), `job_id` (uuid, FK), `event_id` (uuid, FK), `rule_id` (uuid, FK → `sigma_rules.id`), `matched_fields` (jsonb), `created_at` (timestamptz).

### 3.6 `threat_intel_lookups`
- `id` (uuid, PK)
- `user_id` (uuid, FK → `auth.users.id`, indexed)
- `ioc_value` (text, indexed)
- `ioc_type` (text: `ip`, `domain`, `url`, `hash`)
- `source_module` (text: `manual`, `log_analysis`, `decode`, `pdf_import`)
- `whois_result` (jsonb, nullable)
- `whois_status` (text)
- `virustotal_result` (jsonb, nullable)
- `virustotal_status` (text)
- `abuseipdb_result` (jsonb, nullable)
- `abuseipdb_status` (text)
- `overall_summary` (jsonb, nullable)
- `created_at` (timestamptz)

### 3.7 `incidents` & `incident_evidence`
- **`incidents`:** `id` (uuid, PK), `incident_code` (text, unique auto-generated e.g. `INC-YYYYMMDD-XXXX`), `user_id` (uuid, FK → `auth.users.id`), `title` (text), `description` (text), `severity` (text), `status` (text: `Open`, `Investigating`, `Resolved`), `source_module` (text), `created_at` (timestamptz), `updated_at` (timestamptz).
- **`incident_evidence`:** `id` (uuid, PK), `incident_id` (uuid, FK → `incidents.id` ON DELETE CASCADE), `evidence_type` (text: `analysis_job`, `log_event`, `finding`, `threat_lookup`, `decode_export`, `report`), `reference_id` (uuid  soft/non-cascading reference so deleting an incident never deletes source evidence), `notes` (text), `created_at` (timestamptz).

### 3.8 `security_reports`
- `id` (uuid, PK)
- `user_id` (uuid, FK → `auth.users.id`, indexed)
- `title` (text)
- `report_type` (text  e.g., `analysis_summary`, `complete_logs`, `filtered_findings`, `whois_pdf`, `vt_pdf`, `abuseipdb_pdf`, `all_tools_pdf`, `overall_investigation`, `incident_pdf`, `overall_security`, `custom_filtered`, `consolidated_summary`, `uploaded_pdf`)
- `source_module` (text)
- `origin` (text: `generated`, `uploaded`)
- `category` (text)
- `storage_path` (text)
- `metadata` (jsonb  filters applied, source document IDs, limitations)
- `created_at` (timestamptz)

---

## 4. Proposed Storage Buckets

- **`raw-logs`:** Private bucket storing original uploaded log files, scoped by `<user_id>/<job_id>/<filename>`.
- **`security-reports`:** Private bucket storing all generated and uploaded PDFs, scoped by `<user_id>/<report_id>/<filename>`.
