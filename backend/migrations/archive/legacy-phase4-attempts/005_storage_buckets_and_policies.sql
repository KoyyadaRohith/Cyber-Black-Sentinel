-- =============================================================================
-- Cyber Black Sentinel V1.0 - Migration 005: Private Storage Buckets & Policies
-- STATUS: PENDING OWNER APPROVAL
-- =============================================================================

-- 1. Create private buckets (25 MB limit, explicit MIME allowlists)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('security-logs', 'security-logs', false, 26214400, ARRAY['application/json', 'application/x-ndjson', 'text/plain', 'application/octet-stream']),
    ('security-reports', 'security-reports', false, 26214400, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- 2. Owner-scoped storage.objects RLS policies (first folder segment must equal auth.uid())
CREATE POLICY "cbs_storage_logs_select_own" ON storage.objects
    FOR SELECT TO authenticated
    USING (bucket_id = 'security-logs' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "cbs_storage_logs_insert_own" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'security-logs' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "cbs_storage_logs_delete_own" ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'security-logs' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "cbs_storage_reports_select_own" ON storage.objects
    FOR SELECT TO authenticated
    USING (bucket_id = 'security-reports' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "cbs_storage_reports_insert_own" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'security-reports' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "cbs_storage_reports_update_own" ON storage.objects
    FOR UPDATE TO authenticated
    USING (bucket_id = 'security-reports' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)
    WITH CHECK (bucket_id = 'security-reports' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "cbs_storage_reports_delete_own" ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'security-reports' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
