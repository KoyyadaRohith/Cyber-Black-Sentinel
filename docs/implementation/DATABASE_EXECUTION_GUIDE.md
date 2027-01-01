# Database Execution Guide  Cyber Black Sentinel (V1.0)

**Target:** Existing Supabase Project (`iichtnknxqobtvfhxtls`) → **SQL Editor** (Manual Execution by Project Owner)

## Strict Execution Sequence
Run one script at a time in exact order:
1. `backend/migrations/00_DATABASE_PREFLIGHT.sql` (Run each query block individually; confirm `public` schema is clean after your manual reset).
2. `backend/migrations/01_CORE_SCHEMA.sql` (Creates 13 tables + `private` schema).
3. `backend/migrations/02_RELATIONSHIPS_AND_CONSTRAINTS.sql` (Adds 14 composite ownership FKs with `pg_constraint` guards).
4. `backend/migrations/03_INDEXES_AND_FUNCTIONS.sql` (Adds 14 indexes, `updated_at` triggers, `CBS-000001` sequence, and `auth.users` profile trigger).
5. `backend/migrations/04_RLS_POLICIES.sql` (Enables RLS and creates owner-scoped policies).
6. `backend/migrations/05_DATABASE_GRANTS.sql` (Revokes `anon`/`PUBLIC`, grants least-privilege `authenticated`).
7. `backend/migrations/06_STORAGE_POLICY_SETUP.sql` (Creates private `security-logs` & `security-reports` buckets + folder-prefix RLS).
8. `backend/migrations/07_DATABASE_VERIFICATION.sql` (Run each verification block individually).
