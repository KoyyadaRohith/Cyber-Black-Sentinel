-- =============================================================================
-- Cyber Black Sentinel V1.0 - 04_RLS_POLICIES.sql
-- Type: SECURITY / RLS POLICIES (Idempotent via pg_policies catalog checks)
-- Prerequisites: 01_CORE_SCHEMA.sql through 03_INDEXES_AND_FUNCTIONS.sql.
-- Execution Order: Step 4 of 7.
-- =============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analysis_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detection_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sigma_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rule_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threat_investigations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threat_indicators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threat_intel_lookups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_report_sources ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    tbl TEXT;
BEGIN
    -- profiles (SELECT, INSERT, UPDATE)
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='profiles' AND policyname='cbs_profiles_select_own') THEN
        CREATE POLICY "cbs_profiles_select_own" ON public.profiles FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='profiles' AND policyname='cbs_profiles_insert_own') THEN
        CREATE POLICY "cbs_profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='profiles' AND policyname='cbs_profiles_update_own') THEN
        CREATE POLICY "cbs_profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
    END IF;

    -- analysis_jobs (SELECT, INSERT, UPDATE)
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='analysis_jobs' AND policyname='cbs_jobs_select_own') THEN
        CREATE POLICY "cbs_jobs_select_own" ON public.analysis_jobs FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='analysis_jobs' AND policyname='cbs_jobs_insert_own') THEN
        CREATE POLICY "cbs_jobs_insert_own" ON public.analysis_jobs FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='analysis_jobs' AND policyname='cbs_jobs_update_own') THEN
        CREATE POLICY "cbs_jobs_update_own" ON public.analysis_jobs FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
    END IF;

    -- log_events, detection_findings, rule_matches (SELECT, INSERT)
    FOREACH tbl IN ARRAY ARRAY['log_events', 'detection_findings', 'rule_matches'] LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=tbl AND policyname='cbs_'||tbl||'_select_own') THEN
            EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()))', 'cbs_'||tbl||'_select_own', tbl);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=tbl AND policyname='cbs_'||tbl||'_insert_own') THEN
            EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()))', 'cbs_'||tbl||'_insert_own', tbl);
        END IF;
    END LOOP;

    -- sigma_rules (read-only enabled rules for authenticated)
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sigma_rules' AND policyname='cbs_sigma_select_enabled') THEN
        CREATE POLICY "cbs_sigma_select_enabled" ON public.sigma_rules FOR SELECT TO authenticated USING (is_enabled = TRUE);
    END IF;

    -- threat_intel_lookups (SELECT, INSERT, UPDATE)
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='threat_intel_lookups' AND policyname='cbs_lookups_select_own') THEN
        CREATE POLICY "cbs_lookups_select_own" ON public.threat_intel_lookups FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='threat_intel_lookups' AND policyname='cbs_lookups_insert_own') THEN
        CREATE POLICY "cbs_lookups_insert_own" ON public.threat_intel_lookups FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='threat_intel_lookups' AND policyname='cbs_lookups_update_own') THEN
        CREATE POLICY "cbs_lookups_update_own" ON public.threat_intel_lookups FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
    END IF;

    -- Full owner CRUD tables
    FOREACH tbl IN ARRAY ARRAY['threat_investigations', 'threat_indicators', 'incidents', 'incident_evidence', 'security_reports'] LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=tbl AND policyname='cbs_'||tbl||'_select_own') THEN
            EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()))', 'cbs_'||tbl||'_select_own', tbl);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=tbl AND policyname='cbs_'||tbl||'_insert_own') THEN
            EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()))', 'cbs_'||tbl||'_insert_own', tbl);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=tbl AND policyname='cbs_'||tbl||'_update_own') THEN
            EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()))', 'cbs_'||tbl||'_update_own', tbl);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=tbl AND policyname='cbs_'||tbl||'_delete_own') THEN
            EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()))', 'cbs_'||tbl||'_delete_own', tbl);
        END IF;
    END LOOP;

    -- security_report_sources (SELECT, INSERT, DELETE)
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='security_report_sources' AND policyname='cbs_rep_src_select_own') THEN
        CREATE POLICY "cbs_rep_src_select_own" ON public.security_report_sources FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='security_report_sources' AND policyname='cbs_rep_src_insert_own') THEN
        CREATE POLICY "cbs_rep_src_insert_own" ON public.security_report_sources FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='security_report_sources' AND policyname='cbs_rep_src_delete_own') THEN
        CREATE POLICY "cbs_rep_src_delete_own" ON public.security_report_sources FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
    END IF;
END
$$;
