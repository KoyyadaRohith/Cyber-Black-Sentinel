# Supabase Migration Plan  Cyber Black Sentinel (V1.0)

**Status:** **PREPARED / PENDING OWNER AUDIT & APPROVAL**

---

## 1. Migration Inventory

| Order | File | Purpose |
| :---: | :--- | :--- |
| Audit | `backend/migrations/AUDIT_EXISTING_DATABASE.sql` | Read-only inspection (Queries A–L) |
| 1 | `backend/migrations/001_core_schema.sql` | 13 tables in `public` + `private` schema |
| 2 | `backend/migrations/002_constraints_and_indexes.sql` | Composite `(id, user_id)` FKs & 14 performance indexes |
| 3 | `backend/migrations/003_functions_and_triggers.sql` | `cbs_set_updated_at()`, `CBS-000001` sequence, `cbs_handle_new_user()` |
| 4 | `backend/migrations/004_row_level_security.sql` | Enable RLS on all 13 tables, revoke `anon`, grant least-privilege `authenticated` |
| 5 | `backend/migrations/005_storage_buckets_and_policies.sql` | Private `security-logs` & `security-reports` buckets + folder-scoped RLS |
| Ref | `backend/migrations/CYBER_BLACK_SENTINEL_COMPLETE_DATABASE.sql` | Combined review/clean-install script |
| Verify | `backend/migrations/VERIFY_DATABASE_SETUP.sql` | Post-migration validation queries |
| Test | `backend/migrations/RLS_SECURITY_TESTS.sql` | Transaction-wrapped RLS & cross-user isolation tests |

*(Note: The earlier Phase 4 draft `backend/migrations/001_initial_schema.sql` was never executed and is superseded by `001_core_schema.sql` – `005_storage_buckets_and_policies.sql`.)*

## 2. Rollback Plan
- Every migration is additive; if rollback of newly created CBS V1.0 objects is needed:
  1. Drop `trg_cbs_*` triggers and `private.cbs_*` functions/sequence.
  2. Drop `cbs_*` RLS and Storage policies.
  3. Drop the 13 `public` tables in reverse dependency order (`security_report_sources`, `security_reports`, `incident_evidence`, `incidents`, `threat_intel_lookups`, `threat_indicators`, `threat_investigations`, `rule_matches`, `sigma_rules`, `detection_findings`, `log_events`, `analysis_jobs`, `profiles`).
