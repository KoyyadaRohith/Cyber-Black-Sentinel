-- =============================================================================
-- Cyber Black Sentinel V1.0 - 06_STORAGE_POLICY_SETUP.sql
-- Type: PRIVATE STORAGE BUCKETS & OWNER-SCOPED OBJECT RLS (Idempotent)
-- Prerequisites: 05_DATABASE_GRANTS.sql executed.
-- Execution Order: Step 6 of 7.
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('security-logs', 'security-logs', false, 26214400, ARRAY['application/json', 'application/x-ndjson', 'text/plain', 'application/octet-stream']),
    ('security-reports', 'security-reports', false, 26214400, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='cbs_storage_logs_select_own') THEN
        CREATE POLICY "cbs_storage_logs_select_own" ON storage.objects FOR SELECT TO authenticated
            USING (bucket_id = 'security-logs' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='cbs_storage_logs_insert_own') THEN
        CREATE POLICY "cbs_storage_logs_insert_own" ON storage.objects FOR INSERT TO authenticated
            WITH CHECK (bucket_id = 'security-logs' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='cbs_storage_logs_delete_own') THEN
        CREATE POLICY "cbs_storage_logs_delete_own" ON storage.objects FOR DELETE TO authenticated
            USING (bucket_id = 'security-logs' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='cbs_storage_reports_select_own') THEN
        CREATE POLICY "cbs_storage_reports_select_own" ON storage.objects FOR SELECT TO authenticated
            USING (bucket_id = 'security-reports' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='cbs_storage_reports_insert_own') THEN
        CREATE POLICY "cbs_storage_reports_insert_own" ON storage.objects FOR INSERT TO authenticated
            WITH CHECK (bucket_id = 'security-reports' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='cbs_storage_reports_update_own') THEN
        CREATE POLICY "cbs_storage_reports_update_own" ON storage.objects FOR UPDATE TO authenticated
            USING (bucket_id = 'security-reports' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)
            WITH CHECK (bucket_id = 'security-reports' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='cbs_storage_reports_delete_own') THEN
        CREATE POLICY "cbs_storage_reports_delete_own" ON storage.objects FOR DELETE TO authenticated
            USING (bucket_id = 'security-reports' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
    END IF;
END
$$;
