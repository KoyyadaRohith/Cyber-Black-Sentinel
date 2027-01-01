# Database Schema Reconciliation Report  Cyber Black Sentinel (V1.0)

**Date:** 2026-12-15  
**Status:** **RECONCILED AGAINST CONFIRMED LIVE TABLES – PENDING QUERIES B–K OUTPUTS & OWNER APPROVAL**

---

## 1. Confirmed Live Database State

- **Existing `public` Tables (13/13 Present, Confirmed by Owner):**
  `profiles`, `analysis_jobs`, `log_events`, `detection_findings`, `sigma_rules`, `rule_matches`, `threat_investigations`, `threat_indicators`, `threat_intel_lookups`, `incidents`, `incident_evidence`, `security_reports`, `security_report_sources`.
- **Confirmed Column Finding:** `public.detection_findings` uses **`finding_source`** (not `detection_type`), matching the approved 13-table architecture (`001_core_schema.sql`).
- **Confirmed Extensions (Query L):** `pg_stat_statements` (`1.11`), `pgcrypto` (`1.3`), `plpgsql` (`1.0`), `supabase_vault` (`0.3.2`), `uuid-ossp` (`1.1`).
- **Confirmed Table Grants (Query G):** All 13 tables currently have only Supabase's default `REFERENCES`, `TRIGGER`, `TRUNCATE` grants for `anon` and `authenticated` (no `SELECT`/`INSERT`/`UPDATE`/`DELETE` for `authenticated` yet). This confirms `004_row_level_security.sql` has **not** yet been applied.
- **Pending Live Audit Outputs (Not Yet Provided):** Exact outputs of Queries B (all columns/types/defaults), C (PK/FK/unique/check constraints), D (indexes), E/F (RLS/policies), H/I (Storage buckets/object policies), and J/K (triggers/functions). *No uninspected live metadata has been fabricated.*

---

## 2. Root Cause of `ERROR 42703: column "detection_type" does not exist`

- **Exact Source:** Legacy Phase 4 draft `backend/migrations/001_initial_schema.sql` (now marked `DEPRECATED / SUPERSEDED DRAFT - DO NOT EXECUTE`):
  - **Line 59 (original):** `detection_type TEXT NOT NULL CHECK (detection_type IN ('ml_anomaly', 'rule_match', 'sigma_match'))`
  - **Line 152 (original):** `CREATE INDEX IF NOT EXISTS idx_detection_findings_job ON public.detection_findings(analysis_job_id, detection_type);`
- **All Other Migration Files (`001_core_schema.sql` – `005_storage_buckets_and_policies.sql`, `CYBER_BLACK_SENTINEL_COMPLETE_DATABASE.sql`, `VERIFY_DATABASE_SETUP.sql`, `RLS_SECURITY_TESTS.sql`):** Contain **zero** occurrences of `detection_type` and consistently use **`finding_source`**.
- **Conclusion:** `finding_source` is the correct approved column name. `001_initial_schema.sql` must **never** be executed; `001_core_schema.sql` and `CYBER_BLACK_SENTINEL_COMPLETE_DATABASE.sql` must **not** be re-executed since all 13 tables already exist.

---

## 3. Schema Reconciliation: Approved 13-Table Design vs. Phase 4 Flask Backend

While the live 13 tables match `001_core_schema.sql` (pending Query B confirmation), the Phase 4 Flask repositories/services (written earlier against the 10-table draft) have the following alignment items to update in backend Python code (not by altering the database):

| Entity | Live / Approved 13-Table Schema | Phase 4 Flask Code (To Align) |
| :--- | :--- | :--- |
| **`profiles`** | PK `user_id`, `display_name`, `avatar_url`, `created_at`, `updated_at` | `profile_repository.py` used `role` |
| **`analysis_jobs`** | `anomaly_count`, `rule_finding_count`, `summary`, `error_message`, lowercase `processing_status` | `log_service.py` used `anomalous_count`, `rule_match_count`, `summary_metadata`, `error_summary`, Title Case status |
| **`log_events`** | `ml_prediction`, `normalised_event`, `raw_event` | `log_service.py` used `anomaly_status`, `event_data` |
| **`detection_findings`** | `finding_source` (`ml_anomaly` \| `rule_based`), lowercase `severity` | `log_service.py` & `log_analysis.py` used `detection_type`, `source_type`, `status` |
| **`threat_*`** | 3 tables: `threat_investigations`, `threat_indicators`, `threat_intel_lookups` (lowercase `tool_name` / `lookup_status`) | `threat_investigation_service.py` used 1 table (`threat_intel_lookups`) |
| **`incidents`** | `CBS-000001` via DB trigger, lowercase `severity`/`status`/`source_module` | `incident_service.py` generated `INC-...` and Title Case enums |
| **`security_reports`** | `security_reports` + `security_report_sources`, lowercase `report_category` | `report_service.py` used Title Case categories |

---

## 4. Incremental & Non-Destructive Next Steps (Pending Owner Approval)

1. **Do NOT run `001_initial_schema.sql`, `001_core_schema.sql`, or `CYBER_BLACK_SENTINEL_COMPLETE_DATABASE.sql`.**
2. **Verify Existing Objects First:** Run `backend/migrations/VERIFY_DATABASE_SETUP.sql` sections **E, F, G, H, I** individually in Supabase SQL Editor to see which constraints (`002`), triggers (`003`), RLS policies (`004`), and Storage buckets (`005`) are already in place vs. missing.
3. **Apply Only Missing Incremental Objects:** Once Queries B–I confirm what is missing, apply only the missing statements from `002`–`005` (wrapped in `IF NOT EXISTS` checks) without dropping or altering existing data.
