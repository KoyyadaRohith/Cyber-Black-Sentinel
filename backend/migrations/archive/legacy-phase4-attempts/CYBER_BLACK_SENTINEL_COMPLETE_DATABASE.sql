-- =============================================================================
-- Cyber Black Sentinel V1.0 - Consolidated Database Setup Reference Script
-- Combines 001_core_schema through 005_storage_buckets_and_policies.
-- STATUS: PENDING OWNER APPROVAL (Run AUDIT_EXISTING_DATABASE.sql first).
-- =============================================================================

-- =============================================================================
-- Cyber Black Sentinel V1.0 - Migration 001: Core Schema (13 Tables)
-- STATUS: PENDING OWNER APPROVAL (Run only after AUDIT_EXISTING_DATABASE.sql)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE SCHEMA IF NOT EXISTS private;

-- 1. profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL DEFAULT 'SOC Analyst',
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. analysis_jobs
CREATE TABLE IF NOT EXISTS public.analysis_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    original_filename TEXT NOT NULL,
    storage_bucket TEXT NOT NULL DEFAULT 'security-logs',
    storage_path TEXT NOT NULL,
    file_size BIGINT NOT NULL CHECK (file_size >= 0),
    content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
    detected_format TEXT NOT NULL,
    processing_status TEXT NOT NULL CHECK (processing_status IN ('uploaded', 'pending', 'processing', 'completed', 'partially_completed', 'failed')),
    total_events INTEGER NOT NULL DEFAULT 0 CHECK (total_events >= 0),
    normal_count INTEGER NOT NULL DEFAULT 0 CHECK (normal_count >= 0),
    anomaly_count INTEGER NOT NULL DEFAULT 0 CHECK (anomaly_count >= 0),
    rule_finding_count INTEGER NOT NULL DEFAULT 0 CHECK (rule_finding_count >= 0),
    summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    UNIQUE (id, user_id)
);

-- 3. log_events
CREATE TABLE IF NOT EXISTS public.log_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    analysis_job_id UUID NOT NULL,
    record_index INTEGER NOT NULL CHECK (record_index >= 1),
    event_timestamp TIMESTAMPTZ,
    event_source TEXT,
    event_type TEXT,
    event_id TEXT,
    hostname TEXT,
    username TEXT,
    source_ip TEXT,
    destination_ip TEXT,
    source_port INTEGER CHECK (source_port IS NULL OR (source_port >= 0 AND source_port <= 65535)),
    destination_port INTEGER CHECK (destination_port IS NULL OR (destination_port >= 0 AND destination_port <= 65535)),
    protocol TEXT,
    model_family TEXT,
    ml_prediction TEXT NOT NULL DEFAULT 'Model Unavailable',
    anomaly_score DOUBLE PRECISION,
    normalised_event JSONB NOT NULL DEFAULT '{}'::jsonb,
    raw_event JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (analysis_job_id, record_index),
    UNIQUE (id, user_id)
);

-- 4. detection_findings (ML anomaly & rule-based findings kept strictly separate)
CREATE TABLE IF NOT EXISTS public.detection_findings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    analysis_job_id UUID NOT NULL,
    log_event_id UUID,
    finding_source TEXT NOT NULL CHECK (finding_source IN ('ml_anomaly', 'rule_based')),
    severity TEXT NOT NULL CHECK (severity IN ('informational', 'low', 'medium', 'high', 'critical')),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (id, user_id)
);

-- 5. sigma_rules (System-managed Sigma subset)
CREATE TABLE IF NOT EXISTS public.sigma_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_identifier TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    severity TEXT NOT NULL CHECK (severity IN ('informational', 'low', 'medium', 'high', 'critical')),
    log_source JSONB NOT NULL DEFAULT '{}'::jsonb,
    rule_definition TEXT NOT NULL,
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    rule_version TEXT NOT NULL DEFAULT '1.0.0',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. rule_matches
CREATE TABLE IF NOT EXISTS public.rule_matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    analysis_job_id UUID NOT NULL,
    log_event_id UUID NOT NULL,
    sigma_rule_id UUID NOT NULL,
    detection_finding_id UUID,
    match_details JSONB NOT NULL DEFAULT '{}'::jsonb,
    matched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (analysis_job_id, log_event_id, sigma_rule_id)
);

-- 7. threat_investigations
CREATE TABLE IF NOT EXISTS public.threat_investigations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT 'Threat Investigation',
    source_module TEXT NOT NULL CHECK (source_module IN ('log_analysis', 'decode', 'manual', 'pdf_import')),
    source_analysis_job_id UUID,
    investigation_status TEXT NOT NULL CHECK (investigation_status IN ('pending', 'completed', 'partial', 'failed')) DEFAULT 'pending',
    overall_summary JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    UNIQUE (id, user_id)
);

-- 8. threat_indicators
CREATE TABLE IF NOT EXISTS public.threat_indicators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    investigation_id UUID NOT NULL,
    indicator_type TEXT NOT NULL CHECK (indicator_type IN ('ip', 'domain', 'url', 'hash')),
    indicator_value TEXT NOT NULL,
    normalized_value TEXT NOT NULL,
    validation_status TEXT NOT NULL DEFAULT 'valid',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (investigation_id, indicator_type, normalized_value),
    UNIQUE (id, user_id)
);

-- 9. threat_intel_lookups (Strictly whois, virustotal, abuseipdb)
CREATE TABLE IF NOT EXISTS public.threat_intel_lookups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    investigation_id UUID NOT NULL,
    indicator_id UUID NOT NULL,
    tool_name TEXT NOT NULL CHECK (tool_name IN ('whois', 'virustotal', 'abuseipdb')),
    lookup_status TEXT NOT NULL CHECK (lookup_status IN ('pending', 'completed', 'partial', 'failed', 'not_queried')),
    result_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    source_timestamp TIMESTAMPTZ,
    lookup_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. incidents
CREATE TABLE IF NOT EXISTS public.incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    incident_number TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low')),
    status TEXT NOT NULL CHECK (status IN ('open', 'investigating', 'resolved')) DEFAULT 'open',
    source_module TEXT NOT NULL CHECK (source_module IN ('log_analysis', 'threat_detection', 'decode', 'manual')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (id, user_id)
);

-- 11. incident_evidence (Non-destructive links: deleting incident never deletes source records)
CREATE TABLE IF NOT EXISTS public.incident_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    incident_id UUID NOT NULL,
    evidence_type TEXT NOT NULL,
    source_module TEXT NOT NULL,
    source_record_id TEXT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    evidence_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    storage_bucket TEXT,
    storage_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. security_reports (Central Reports Library metadata)
CREATE TABLE IF NOT EXISTS public.security_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    report_name TEXT NOT NULL,
    report_category TEXT NOT NULL CHECK (report_category IN ('overall', 'log_analysis', 'threat_detection', 'incident_management', 'decode', 'custom', 'consolidated_summary')),
    source_module TEXT NOT NULL,
    generation_type TEXT NOT NULL CHECK (generation_type IN ('generated', 'uploaded')),
    storage_bucket TEXT NOT NULL DEFAULT 'security-reports',
    storage_path TEXT NOT NULL,
    file_size BIGINT NOT NULL DEFAULT 0 CHECK (file_size >= 0),
    mime_type TEXT NOT NULL DEFAULT 'application/pdf',
    report_status TEXT NOT NULL DEFAULT 'available',
    summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (id, user_id)
);

-- 13. security_report_sources (Non-destructive links to source reports/records)
CREATE TABLE IF NOT EXISTS public.security_report_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    report_id UUID NOT NULL,
    source_report_id UUID,
    source_module TEXT NOT NULL,
    source_record_id TEXT,
    source_document_name TEXT NOT NULL,
    source_order INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- =============================================================================
-- Cyber Black Sentinel V1.0 - Migration 002: Foreign Keys & Performance Indexes
-- STATUS: PENDING OWNER APPROVAL
-- Uses composite (id, user_id) foreign keys to prevent cross-user record linking.
-- =============================================================================

-- Composite ownership Foreign Keys
ALTER TABLE public.log_events
    ADD CONSTRAINT fk_log_events_job_owner
    FOREIGN KEY (analysis_job_id, user_id) REFERENCES public.analysis_jobs(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.detection_findings
    ADD CONSTRAINT fk_findings_job_owner
    FOREIGN KEY (analysis_job_id, user_id) REFERENCES public.analysis_jobs(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.detection_findings
    ADD CONSTRAINT fk_findings_event_owner
    FOREIGN KEY (log_event_id, user_id) REFERENCES public.log_events(id, user_id) ON DELETE SET NULL;

ALTER TABLE public.rule_matches
    ADD CONSTRAINT fk_rule_matches_job_owner
    FOREIGN KEY (analysis_job_id, user_id) REFERENCES public.analysis_jobs(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.rule_matches
    ADD CONSTRAINT fk_rule_matches_event_owner
    FOREIGN KEY (log_event_id, user_id) REFERENCES public.log_events(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.rule_matches
    ADD CONSTRAINT fk_rule_matches_sigma_rule
    FOREIGN KEY (sigma_rule_id) REFERENCES public.sigma_rules(id) ON DELETE RESTRICT;

ALTER TABLE public.rule_matches
    ADD CONSTRAINT fk_rule_matches_finding_owner
    FOREIGN KEY (detection_finding_id, user_id) REFERENCES public.detection_findings(id, user_id) ON DELETE SET NULL;

ALTER TABLE public.threat_investigations
    ADD CONSTRAINT fk_threat_inv_job_owner
    FOREIGN KEY (source_analysis_job_id, user_id) REFERENCES public.analysis_jobs(id, user_id) ON DELETE SET NULL;

ALTER TABLE public.threat_indicators
    ADD CONSTRAINT fk_threat_ind_inv_owner
    FOREIGN KEY (investigation_id, user_id) REFERENCES public.threat_investigations(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.threat_intel_lookups
    ADD CONSTRAINT fk_lookups_inv_owner
    FOREIGN KEY (investigation_id, user_id) REFERENCES public.threat_investigations(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.threat_intel_lookups
    ADD CONSTRAINT fk_lookups_ind_owner
    FOREIGN KEY (indicator_id, user_id) REFERENCES public.threat_indicators(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.incident_evidence
    ADD CONSTRAINT fk_inc_evidence_inc_owner
    FOREIGN KEY (incident_id, user_id) REFERENCES public.incidents(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.security_report_sources
    ADD CONSTRAINT fk_rep_sources_rep_owner
    FOREIGN KEY (report_id, user_id) REFERENCES public.security_reports(id, user_id) ON DELETE CASCADE;

ALTER TABLE public.security_report_sources
    ADD CONSTRAINT fk_rep_sources_src_rep_owner
    FOREIGN KEY (source_report_id, user_id) REFERENCES public.security_reports(id, user_id) ON DELETE SET NULL;

-- Query & RLS Performance Indexes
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


-- =============================================================================
-- Cyber Black Sentinel V1.0 - Migration 003: Functions & Triggers
-- STATUS: PENDING OWNER APPROVAL
-- =============================================================================

-- A. Safe updated_at trigger function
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

-- Apply updated_at triggers only to mutable tables with updated_at
CREATE TRIGGER trg_cbs_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION private.cbs_set_updated_at();

CREATE TRIGGER trg_cbs_analysis_jobs_updated_at
    BEFORE UPDATE ON public.analysis_jobs
    FOR EACH ROW EXECUTE FUNCTION private.cbs_set_updated_at();

CREATE TRIGGER trg_cbs_threat_inv_updated_at
    BEFORE UPDATE ON public.threat_investigations
    FOR EACH ROW EXECUTE FUNCTION private.cbs_set_updated_at();

CREATE TRIGGER trg_cbs_incidents_updated_at
    BEFORE UPDATE ON public.incidents
    FOR EACH ROW EXECUTE FUNCTION private.cbs_set_updated_at();

CREATE TRIGGER trg_cbs_reports_updated_at
    BEFORE UPDATE ON public.security_reports
    FOR EACH ROW EXECUTE FUNCTION private.cbs_set_updated_at();

-- B. Concurrency-safe incident number sequence (CBS-000001)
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

CREATE TRIGGER trg_cbs_incidents_number
    BEFORE INSERT ON public.incidents
    FOR EACH ROW EXECUTE FUNCTION private.cbs_assign_incident_number();

-- C. Automatic profile creation on auth.users signup (non-exposed schema, pinned search_path)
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

CREATE TRIGGER trg_cbs_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION private.cbs_handle_new_user();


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

