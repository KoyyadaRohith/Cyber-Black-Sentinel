-- =============================================================================
-- Cyber Black Sentinel V1.0 - 00_DATABASE_PREFLIGHT.sql
-- Type: READ-ONLY PREFLIGHT INSPECTION (Non-Destructive)
-- Execution: Run each query block individually in Supabase Dashboard -> SQL Editor
--            BEFORE running 01_CORE_SCHEMA.sql through 06_STORAGE_POLICY_SETUP.sql.
-- =============================================================================

-- 1. Existing public tables
SELECT table_schema, table_name, table_type
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

-- 2. Existing constraints (PK, FK, UNIQUE, CHECK)
SELECT tc.table_name, tc.constraint_name, tc.constraint_type, kcu.column_name
FROM information_schema.table_constraints tc
LEFT JOIN information_schema.key_column_usage kcu
  ON tc.constraint_name = kcu.constraint_name AND tc.constraint_schema = kcu.constraint_schema
WHERE tc.constraint_schema = 'public'
ORDER BY tc.table_name, tc.constraint_type, tc.constraint_name;

-- 3. Existing indexes
SELECT schemaname, tablename, indexname
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

-- 4. Existing RLS status (uses pg_class + pg_namespace)
SELECT n.nspname AS schemaname, c.relname AS tablename,
       c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS force_rls
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
ORDER BY c.relname;

-- 5. Existing RLS & Storage policies
SELECT schemaname, tablename, policyname, roles, cmd
FROM pg_policies
WHERE schemaname IN ('public', 'storage')
ORDER BY schemaname, tablename, policyname;

-- 6. Existing triggers & custom functions
SELECT event_object_schema, event_object_table, trigger_name
FROM information_schema.triggers
WHERE event_object_schema IN ('public', 'auth')
ORDER BY event_object_schema, event_object_table, trigger_name;

SELECT routine_schema, routine_name, routine_type
FROM information_schema.routines
WHERE routine_schema IN ('public', 'private')
ORDER BY routine_schema, routine_name;

-- 7. Existing Storage buckets
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
ORDER BY name;
