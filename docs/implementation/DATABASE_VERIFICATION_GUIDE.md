# Database Verification Guide  Cyber Black Sentinel (V1.0)

After executing `01_CORE_SCHEMA.sql` through `06_STORAGE_POLICY_SETUP.sql`, run each block of `backend/migrations/07_DATABASE_VERIFICATION.sql` individually in Supabase SQL Editor:

1. **Table Count:** Query 1 must return all **13** table names.
2. **Column Check:** Query 2 must show `finding_source` (and **not** `detection_type`) on `detection_findings`.
3. **RLS Enabled:** Query 3 must show `rls_enabled = true` on all 13 tables.
4. **Least-Privilege Grants:** Query 4 must show **0 rows** for `anon`.
5. **Triggers:** Query 5 must show all 7 `trg_cbs_*` triggers.
6. **Private Storage:** Query 6 must show `security-logs` and `security-reports` both with `public = false`.
7. **Cross-User Isolation:** Run Block 7 (`BEGIN; ... ROLLBACK;`) with two test `auth.users` UUIDs to confirm User B sees `0` rows of User A's records.
