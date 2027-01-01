-- =============================================================================
-- Cyber Black Sentinel V1.0 - 07_DATABASE_VERIFICATION.sql
-- Type: READ-ONLY POST-SETUP VERIFICATION & ROLLBACK-SAFE RLS TEST TEMPLATE
-- Execution Order: Step 7 of 7 (run each query block individually in SQL Editor).
-- =============================================================================

-- 1. Verify all 13 public tables exist
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'profiles', 'analysis_jobs', 'log_events', 'detection_findings',
    'sigma_rules', 'rule_matches', 'threat_investigations',
    'threat_indicators', 'threat_intel_lookups', 'incidents',
    'incident_evidence', 'security_reports', 'security_report_sources'
  )
ORDER BY table_name;

-- 2. Verify detection_findings uses finding_source (not detection_type)
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'detection_findings'
ORDER BY ordinal_position;

-- 3. Verify RLS enabled on all 13 tables
SELECT c.relname AS tablename, c.relrowsecurity AS rls_enabled
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
ORDER BY c.relname;

-- 4. Verify least-privilege grants (anon must have 0 rows)
SELECT table_name, grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated')
ORDER BY table_name, grantee, privilege_type;

-- 5. Verify triggers
SELECT event_object_schema, event_object_table, trigger_name
FROM information_schema.triggers
WHERE trigger_name LIKE 'trg_cbs_%'
ORDER BY event_object_table, trigger_name;

-- 6. Verify private Storage buckets (both must have public = false)
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id IN ('security-logs', 'security-reports');

-- 7. Rollback-safe Cross-User RLS Verification Template (replace UUIDs with 2 test auth.users)
-- BEGIN;
-- SET LOCAL ROLE authenticated;
-- SELECT set_config('request.jwt.claim.sub', '<USER_A_UUID>', true);
-- INSERT INTO public.incidents (user_id, title, description, severity, source_module)
-- VALUES ('<USER_A_UUID>', 'RLS Test A', 'Owned by A', 'medium', 'manual');
-- SELECT set_config('request.jwt.claim.sub', '<USER_B_UUID>', true);
-- SELECT count(*) FROM public.incidents WHERE user_id = '<USER_A_UUID>'; -- Expect 0
-- ROLLBACK;
