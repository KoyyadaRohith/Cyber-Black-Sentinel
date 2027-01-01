# Supabase Database Audit  Cyber Black Sentinel (V1.0)

**Audit Status:** **PENDING LIVE SQL EDITOR EXECUTION BY PROJECT OWNER**  
**Target Project Reference:** `iichtnknxqobtvfhxtls`  
**Audit Script:** `backend/migrations/AUDIT_EXISTING_DATABASE.sql`

---

## 1. Current Verified Observations
- `GET /api/health/supabase` confirmed `supabase_configuration: "configured"`, `database: "connected"`, `storage: "available"`, `authentication: "configured"`.
- PostgREST `/rest/v1/` returned `HTTP 401` with the publishable key alone (expected when anonymous schema introspection is restricted).
- Storage `list_buckets()` with the publishable key returned `buckets: []`.
- Direct PostgreSQL / Dashboard SQL Editor access is not available from this workspace, so queries A–L in `AUDIT_EXISTING_DATABASE.sql` have been prepared for the owner to run in Supabase Dashboard → SQL Editor prior to migration approval.
- **SQL Compatibility Fix (2026-12-15):** Updated Query E in `AUDIT_EXISTING_DATABASE.sql` to query `pg_class` joined with `pg_namespace` (`relrowsecurity`, `relforcerowsecurity`) instead of `pg_tables.forcerowsecurity` (which does not exist in PostgreSQL `pg_tables`). *(Separate from the legacy `001_initial_schema.sql` `detection_type` migration error.)*

---

## 2. Verified Live Findings
- **Existing `public` Tables (Query A, confirmed 2026-12-15):** All 13 planned tables exist (`profiles`, `analysis_jobs`, `log_events`, `detection_findings`, `sigma_rules`, `rule_matches`, `threat_investigations`, `threat_indicators`, `threat_intel_lookups`, `incidents`, `incident_evidence`, `security_reports`, `security_report_sources`), and `detection_findings` uses `finding_source` (not `detection_type`).
- **Existing Table Grants (Query G, verified 2026-12-15):** On all 13 tables, both `anon` and `authenticated` currently have only `REFERENCES`, `TRIGGER`, `TRUNCATE` (default Supabase privileges). Neither `anon` nor `authenticated` has `SELECT`/`INSERT`/`UPDATE`/`DELETE` yet, confirming `004_row_level_security.sql` has not been executed.
- **Private Storage Buckets (Query 6 of `07_DATABASE_VERIFICATION.sql`, verified 2026-12-15):**
  - `security-logs`: `public = false`, `file_size_limit = 26214400` (25 MB), `allowed_mime_types = ["application/json", "application/x-ndjson", "text/plain", "application/octet-stream"]`.
  - `security-reports`: `public = false`, `file_size_limit = 26214400` (25 MB), `allowed_mime_types = ["application/pdf"]`.
- **Installed Extensions (Query L, verified 2026-12-15):**
  - `pg_stat_statements` (`1.11`), `pgcrypto` (`1.3`), `plpgsql` (`1.0`), `supabase_vault` (`0.3.2`), `uuid-ossp` (`1.1`).

## 3. Pending Audit Checklist (Run Individually in SQL Editor)
*(Note: Supabase SQL Editor displays only the last `SELECT` result when multiple statements run together.)*
- [x] Existing `public` tables (Query A  13/13 present)
- [ ] Existing columns, PKs, FKs, and indexes (Queries B–D)
- [ ] Existing RLS status & policies (Queries E–F)
- [x] Existing table grants (Query G  `004` not yet applied; `authenticated` lacks `SELECT`/`INSERT`/`UPDATE`/`DELETE`, `anon` still has default `TRUNCATE`)
- [ ] Existing Storage buckets and `storage.objects` policies (Queries H–I)
- [ ] Existing `auth.users` triggers and `public`/`private` functions (Queries J–K)
- [x] Installed extensions (Query L)
