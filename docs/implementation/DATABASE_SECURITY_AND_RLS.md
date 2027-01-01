# Database Security & Row Level Security  Cyber Black Sentinel (V1.0)

- **RLS Enforcement (`04_RLS_POLICIES.sql`):** Enabled on all 13 tables. Every user-owned table uses `user_id = (SELECT auth.uid())` scoped `TO authenticated` (with both `USING` and `WITH CHECK` on `UPDATE`). `sigma_rules` allows `SELECT` only where `is_enabled = TRUE`.
- **Least-Privilege Grants (`05_DATABASE_GRANTS.sql`):** Revokes all `anon` and `PUBLIC` privileges; grants only required `SELECT`/`INSERT`/`UPDATE`/`DELETE` per table to `authenticated`.
- **Private Storage (`06_STORAGE_POLICY_SETUP.sql`):** `security-logs` and `security-reports` are private (`public = false`, 25 MB limit, strict MIME allowlists) with folder-prefix `(storage.foldername(name))[1] = (SELECT auth.uid())::text` policies.
- **Flask JWT Forwarding:** Flask verifies Supabase Bearer JWTs via JWKS/HS256/`/auth/v1/user` and forwards the user's JWT per request (zero shared mutable client state, zero service-role bypasses).
