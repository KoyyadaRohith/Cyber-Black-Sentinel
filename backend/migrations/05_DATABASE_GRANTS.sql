-- =============================================================================
-- Cyber Black Sentinel V1.0 - 05_DATABASE_GRANTS.sql
-- Type: LEAST-PRIVILEGE DATABASE GRANTS
-- Prerequisites: 04_RLS_POLICIES.sql executed.
-- Execution Order: Step 5 of 7.
-- =============================================================================

-- Revoke all default anon/PUBLIC/authenticated privileges on public tables
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;

GRANT USAGE ON SCHEMA public TO authenticated;

-- Apply least-privilege grants per approved permission matrix
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.analysis_jobs TO authenticated;
GRANT SELECT, INSERT ON public.log_events TO authenticated;
GRANT SELECT, INSERT ON public.detection_findings TO authenticated;
GRANT SELECT ON public.sigma_rules TO authenticated;
GRANT SELECT, INSERT ON public.rule_matches TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.threat_investigations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.threat_indicators TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.threat_intel_lookups TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.incidents TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.incident_evidence TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.security_reports TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.security_report_sources TO authenticated;
