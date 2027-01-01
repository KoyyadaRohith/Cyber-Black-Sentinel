# Supabase Database Setup Guide  Cyber Black Sentinel (V1.0)

## Safe Execution Sequence (Supabase Dashboard → SQL Editor)

1. **Step 1  Run Read-Only Audit:** Execute `backend/migrations/AUDIT_EXISTING_DATABASE.sql` and inspect output for any existing table/bucket/trigger conflicts.
2. **Step 2  Backup:** Take a schema/data snapshot in Supabase Dashboard before applying changes.
3. **Step 3  Apply Modular Migrations in Order (after owner review):**
   1. `backend/migrations/001_core_schema.sql` (13 tables + `private` schema)
   2. `backend/migrations/002_constraints_and_indexes.sql` (composite ownership FKs + indexes)
   3. `backend/migrations/003_functions_and_triggers.sql` (`updated_at`, `CBS-000001` sequence, `auth.users` profile trigger)
   4. `backend/migrations/004_row_level_security.sql` (RLS + least-privilege grants)
   5. `backend/migrations/005_storage_buckets_and_policies.sql` (`security-logs` & `security-reports` private buckets + object RLS)
   *(Alternatively, `CYBER_BLACK_SENTINEL_COMPLETE_DATABASE.sql` provides the consolidated script for clean review.)*
4. **Step 4  Verify Setup:** Run `backend/migrations/VERIFY_DATABASE_SETUP.sql`.
5. **Step 5  Run RLS Tests:** Run `backend/migrations/RLS_SECURITY_TESTS.sql` (uses `ROLLBACK`).
