-- =============================================================================
-- Cyber Black Sentinel V1.0 - Migration 004: Row Level Security & Least-Privilege Grants
-- STATUS: PENDING OWNER APPROVAL
-- =============================================================================

-- 1. Enable RLS on all 13 tables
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

-- 2. Revoke broad anon/public privileges & grant least-privilege to authenticated
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;

GRANT USAGE ON SCHEMA public TO authenticated;

-- profiles: Own SELECT, INSERT, UPDATE (no DELETE)
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
CREATE POLICY "cbs_profiles_select_own" ON public.profiles FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

-- analysis_jobs: Own SELECT, INSERT, UPDATE
GRANT SELECT, INSERT, UPDATE ON public.analysis_jobs TO authenticated;
CREATE POLICY "cbs_jobs_select_own" ON public.analysis_jobs FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_jobs_insert_own" ON public.analysis_jobs FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_jobs_update_own" ON public.analysis_jobs FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

-- log_events: Own SELECT, INSERT (immutable parsed records)
GRANT SELECT, INSERT ON public.log_events TO authenticated;
CREATE POLICY "cbs_events_select_own" ON public.log_events FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_events_insert_own" ON public.log_events FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

-- detection_findings: Own SELECT, INSERT
GRANT SELECT, INSERT ON public.detection_findings TO authenticated;
CREATE POLICY "cbs_findings_select_own" ON public.detection_findings FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_findings_insert_own" ON public.detection_findings FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

-- sigma_rules: System-managed, read-only for enabled rules
GRANT SELECT ON public.sigma_rules TO authenticated;
CREATE POLICY "cbs_sigma_select_enabled" ON public.sigma_rules FOR SELECT TO authenticated USING (is_enabled = TRUE);

-- rule_matches: Own SELECT, INSERT
GRANT SELECT, INSERT ON public.rule_matches TO authenticated;
CREATE POLICY "cbs_rule_matches_select_own" ON public.rule_matches FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_rule_matches_insert_own" ON public.rule_matches FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

-- threat_investigations: Own CRUD
GRANT SELECT, INSERT, UPDATE, DELETE ON public.threat_investigations TO authenticated;
CREATE POLICY "cbs_threat_inv_select_own" ON public.threat_investigations FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_threat_inv_insert_own" ON public.threat_investigations FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_threat_inv_update_own" ON public.threat_investigations FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_threat_inv_delete_own" ON public.threat_investigations FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

-- threat_indicators: Own CRUD
GRANT SELECT, INSERT, UPDATE, DELETE ON public.threat_indicators TO authenticated;
CREATE POLICY "cbs_threat_ind_select_own" ON public.threat_indicators FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_threat_ind_insert_own" ON public.threat_indicators FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_threat_ind_update_own" ON public.threat_indicators FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_threat_ind_delete_own" ON public.threat_indicators FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

-- threat_intel_lookups: Own SELECT, INSERT, UPDATE (no DELETE)
GRANT SELECT, INSERT, UPDATE ON public.threat_intel_lookups TO authenticated;
CREATE POLICY "cbs_lookups_select_own" ON public.threat_intel_lookups FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_lookups_insert_own" ON public.threat_intel_lookups FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_lookups_update_own" ON public.threat_intel_lookups FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

-- incidents: Own CRUD
GRANT SELECT, INSERT, UPDATE, DELETE ON public.incidents TO authenticated;
CREATE POLICY "cbs_incidents_select_own" ON public.incidents FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_incidents_insert_own" ON public.incidents FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_incidents_update_own" ON public.incidents FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_incidents_delete_own" ON public.incidents FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

-- incident_evidence: Own CRUD
GRANT SELECT, INSERT, UPDATE, DELETE ON public.incident_evidence TO authenticated;
CREATE POLICY "cbs_inc_ev_select_own" ON public.incident_evidence FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_inc_ev_insert_own" ON public.incident_evidence FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_inc_ev_update_own" ON public.incident_evidence FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_inc_ev_delete_own" ON public.incident_evidence FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

-- security_reports: Own CRUD
GRANT SELECT, INSERT, UPDATE, DELETE ON public.security_reports TO authenticated;
CREATE POLICY "cbs_reports_select_own" ON public.security_reports FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_reports_insert_own" ON public.security_reports FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_reports_update_own" ON public.security_reports FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_reports_delete_own" ON public.security_reports FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

-- security_report_sources: Own SELECT, INSERT, DELETE
GRANT SELECT, INSERT, DELETE ON public.security_report_sources TO authenticated;
CREATE POLICY "cbs_rep_src_select_own" ON public.security_report_sources FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_rep_src_insert_own" ON public.security_report_sources FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cbs_rep_src_delete_own" ON public.security_report_sources FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
