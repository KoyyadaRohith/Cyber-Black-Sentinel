# Backend Database Migrations  Manual Setup Package (V1.0)

**Status:** **READY FOR MANUAL DATABASE SETUP** (Scripts are for manual execution by the project owner in Supabase Dashboard → SQL Editor).

## Execution Order
1. `00_DATABASE_PREFLIGHT.sql`  Read-only inspection before making changes.
2. `01_CORE_SCHEMA.sql`  13 approved tables (`finding_source` used consistently).
3. `02_RELATIONSHIPS_AND_CONSTRAINTS.sql`  Composite `(id, user_id)` foreign keys (idempotent).
4. `03_INDEXES_AND_FUNCTIONS.sql`  14 indexes, `updated_at`, `CBS-000001` sequence, `auth.users` profile trigger.
5. `04_RLS_POLICIES.sql`  Owner-scoped RLS on all 13 tables.
6. `05_DATABASE_GRANTS.sql`  Revokes `anon`/`PUBLIC`, grants least-privilege `authenticated`.
7. `06_STORAGE_POLICY_SETUP.sql`  Private `security-logs` & `security-reports` buckets + folder-prefix RLS.
8. `07_DATABASE_VERIFICATION.sql`  Post-setup validation & rollback-safe RLS test template.

## Archive
Previous Phase 4 draft/superseded SQL attempts (including `001_initial_schema.sql`) are archived in `archive/legacy-phase4-attempts/` and must **not** be executed.
