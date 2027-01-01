-- =============================================================================
-- Cyber Black Sentinel V1.0 - 03_INDEXES_AND_FUNCTIONS.sql
-- Type: ADDITIVE INDEXES, FUNCTIONS & TRIGGERS (Idempotent)
-- Prerequisites: 01_CORE_SCHEMA.sql & 02_RELATIONSHIPS_AND_CONSTRAINTS.sql.
-- Execution Order: Step 3 of 7.
-- =============================================================================

-- 1. Performance & RLS Indexes
CREATE INDEX IF NOT EXISTS idx_analysis_jobs_user_created ON public.analysis_jobs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_log_events_user_job_idx ON public.log_events(user_id, analysis_job_id, record_index);
CREATE INDEX IF NOT EXISTS idx_log_events_timestamp ON public.log_events(event_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_log_events_event_id ON public.log_events(event_id) WHERE event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_log_events_src_dst_ip ON public.log_events(source_ip, destination_ip);
CREATE INDEX IF NOT EXISTS idx_findings_user_job_sev ON public.detection_findings(user_id, analysis_job_id, finding_source, severity);
CREATE INDEX IF NOT EXISTS idx_rule_matches_job ON public.rule_matches(user_id, analysis_job_id);
CREATE INDEX IF NOT EXISTS idx_threat_inv_user_created ON public.threat_investigations(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_threat_ind_type_norm ON public.threat_indicators(user_id, indicator_type, normalized_value);
CREATE INDEX IF NOT EXISTS idx_threat_lookups_inv_tool ON public.threat_intel_lookups(user_id, investigation_id, tool_name, lookup_status);
CREATE INDEX IF NOT EXISTS idx_incidents_user_status_sev ON public.incidents(user_id, status, severity, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inc_evidence_inc ON public.incident_evidence(user_id, incident_id);
CREATE INDEX IF NOT EXISTS idx_reports_user_cat_created ON public.security_reports(user_id, report_category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rep_sources_rep ON public.security_report_sources(user_id, report_id, source_order);

-- 2. Reusable updated_at function
CREATE OR REPLACE FUNCTION private.cbs_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := pg_catalog.now();
    RETURN NEW;
END;
$$;

-- 3. Concurrency-safe incident number sequence (CBS-000001)
CREATE SEQUENCE IF NOT EXISTS private.cbs_incident_seq START WITH 1 INCREMENT BY 1;

CREATE OR REPLACE FUNCTION private.cbs_assign_incident_number()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    seq_val BIGINT;
BEGIN
    IF NEW.incident_number IS NULL OR NEW.incident_number = '' THEN
        seq_val := pg_catalog.nextval('private.cbs_incident_seq');
        NEW.incident_number := 'CBS-' || pg_catalog.lpad(seq_val::TEXT, 6, '0');
    END IF;
    RETURN NEW;
END;
$$;

-- 4. Automatic profile creation on auth.users signup
CREATE OR REPLACE FUNCTION private.cbs_handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_display_name TEXT;
BEGIN
    v_display_name := COALESCE(
        NULLIF(NEW.raw_user_meta_data ->> 'display_name', ''),
        NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''),
        'SOC Analyst'
    );

    INSERT INTO public.profiles (user_id, display_name)
    VALUES (NEW.id, v_display_name)
    ON CONFLICT (user_id) DO NOTHING;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.cbs_handle_new_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.cbs_assign_incident_number() FROM PUBLIC;

-- 5. Triggers (guarded against duplicate creation)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_cbs_profiles_updated_at') THEN
        CREATE TRIGGER trg_cbs_profiles_updated_at BEFORE UPDATE ON public.profiles
            FOR EACH ROW EXECUTE FUNCTION private.cbs_set_updated_at();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_cbs_analysis_jobs_updated_at') THEN
        CREATE TRIGGER trg_cbs_analysis_jobs_updated_at BEFORE UPDATE ON public.analysis_jobs
            FOR EACH ROW EXECUTE FUNCTION private.cbs_set_updated_at();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_cbs_threat_inv_updated_at') THEN
        CREATE TRIGGER trg_cbs_threat_inv_updated_at BEFORE UPDATE ON public.threat_investigations
            FOR EACH ROW EXECUTE FUNCTION private.cbs_set_updated_at();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_cbs_incidents_updated_at') THEN
        CREATE TRIGGER trg_cbs_incidents_updated_at BEFORE UPDATE ON public.incidents
            FOR EACH ROW EXECUTE FUNCTION private.cbs_set_updated_at();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_cbs_reports_updated_at') THEN
        CREATE TRIGGER trg_cbs_reports_updated_at BEFORE UPDATE ON public.security_reports
            FOR EACH ROW EXECUTE FUNCTION private.cbs_set_updated_at();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_cbs_incidents_number') THEN
        CREATE TRIGGER trg_cbs_incidents_number BEFORE INSERT ON public.incidents
            FOR EACH ROW EXECUTE FUNCTION private.cbs_assign_incident_number();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_cbs_auth_user_created') THEN
        CREATE TRIGGER trg_cbs_auth_user_created AFTER INSERT ON auth.users
            FOR EACH ROW EXECUTE FUNCTION private.cbs_handle_new_user();
    END IF;
END
$$;
