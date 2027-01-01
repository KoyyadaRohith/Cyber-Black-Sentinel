-- =============================================================================
-- Cyber Black Sentinel V1.0 - Post-Migration Database Verification Queries
-- =============================================================================

-- A. Verify all 13 expected public tables exist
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

-- B. Verify columns & data types
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;

-- C. Verify primary keys & foreign keys
SELECT tc.table_name, tc.constraint_name, tc.constraint_type, kcu.column_name,
       ccu.table_name AS referenced_table
FROM information_schema.table_constraints tc
LEFT JOIN information_schema.key_column_usage kcu
  ON tc.constraint_name = kcu.constraint_name AND tc.constraint_schema = kcu.constraint_schema
LEFT JOIN information_schema.constraint_column_usage ccu
  ON tc.constraint_name = ccu.constraint_name AND tc.constraint_schema = ccu.constraint_schema
WHERE tc.constraint_schema = 'public'
ORDER BY tc.table_name, tc.constraint_type;

-- D. Verify indexes
SELECT tablename, indexname FROM pg_indexes WHERE schemaname = 'public' ORDER BY tablename, indexname;

-- E. Verify RLS is enabled on all 13 tables
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;

-- F. Verify RLS policies
SELECT schemaname, tablename, policyname, roles, cmd FROM pg_policies
WHERE schemaname IN ('public', 'storage') AND policyname LIKE 'cbs_%'
ORDER BY schemaname, tablename, policyname;

-- G. Verify least-privilege grants (anon should have 0 table grants)
SELECT table_name, grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated')
ORDER BY table_name, grantee, privilege_type;

-- H. Verify triggers (updated_at, incident sequence, auth user signup)
SELECT event_object_schema, event_object_table, trigger_name
FROM information_schema.triggers
WHERE trigger_name LIKE 'trg_cbs_%'
ORDER BY event_object_table, trigger_name;

-- I. Verify private Storage buckets (both must have public = false)
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id IN ('security-logs', 'security-reports');
