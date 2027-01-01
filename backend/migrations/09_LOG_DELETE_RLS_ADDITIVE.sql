-- =============================================================================
-- Cyber Black Sentinel - 09_LOG_DELETE_RLS_ADDITIVE.sql
-- Type: ADDITIVE RLS POLICIES (Idempotent, Owner-Scoped)
-- Purpose: Enable authenticated owners to delete their own log sets
--          (analysis_jobs, log_events, detection_findings, rule_matches).
-- =============================================================================

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['analysis_jobs', 'log_events', 'detection_findings', 'rule_matches'] LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'public' AND tablename = tbl AND policyname = 'cbs_' || tbl || '_delete_own'
        ) THEN
            EXECUTE format(
                'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()))',
                'cbs_' || tbl || '_delete_own',
                tbl
            );
        END IF;
    END LOOP;
END
$$;

GRANT DELETE ON public.analysis_jobs, public.log_events, public.detection_findings, public.rule_matches TO authenticated;
