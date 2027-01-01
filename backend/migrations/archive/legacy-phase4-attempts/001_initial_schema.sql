-- =============================================================================
-- DEPRECATED / SUPERSEDED DRAFT - DO NOT EXECUTE
-- Superseded by 001_core_schema.sql through 005_storage_buckets_and_policies.sql
-- Known mismatch: Line 59 & Line 152 used legacy column 'detection_type'
-- instead of the approved column 'finding_source' in public.detection_findings.
-- =============================================================================

-- Cyber Black Sentinel V1.0 - Proposed Initial Incremental Migration
-- STATUS: DRAFT ONLY - DO NOT EXECUTE WITHOUT LIVE SUPABASE AUDIT & OWNER APPROVAL
-- Preserves existing auth.users; uses additive CREATE TABLE IF NOT EXISTS & RLS policies.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. User Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name TEXT,
    role TEXT NOT NULL DEFAULT 'analyst',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Log Analysis Jobs
CREATE TABLE IF NOT EXISTS public.analysis_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    original_filename TEXT NOT NULL,
    storage_path TEXT NOT NULL,
    detected_format TEXT NOT NULL,
    file_size BIGINT NOT NULL CHECK (file_size >= 0),
    processing_status TEXT NOT NULL CHECK (processing_status IN ('Uploaded', 'Pending', 'Processing', 'Completed', 'Partially Completed', 'Failed')),
    total_events INTEGER NOT NULL DEFAULT 0,
    normal_count INTEGER NOT NULL DEFAULT 0,
    anomalous_count INTEGER NOT NULL DEFAULT 0,
    rule_match_count INTEGER NOT NULL DEFAULT 0,
    extracted_iocs JSONB NOT NULL DEFAULT '{}'::jsonb,
    summary_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_summary TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- 3. Normalized Log Events
CREATE TABLE IF NOT EXISTS public.log_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    analysis_job_id UUID NOT NULL REFERENCES public.analysis_jobs(id) ON DELETE CASCADE,
    record_index INTEGER NOT NULL,
    event_timestamp TIMESTAMPTZ,
    event_id TEXT,
    event_source TEXT,
    event_type TEXT,
    event_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    anomaly_status TEXT NOT NULL DEFAULT 'Model Unavailable',
    anomaly_score DOUBLE PRECISION,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Detection Findings (ML Anomaly & Rule Findings kept distinct)
CREATE TABLE IF NOT EXISTS public.detection_findings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    analysis_job_id UUID NOT NULL REFERENCES public.analysis_jobs(id) ON DELETE CASCADE,
    log_event_id UUID REFERENCES public.log_events(id) ON DELETE SET NULL,
    detection_type TEXT NOT NULL CHECK (detection_type IN ('ml_anomaly', 'rule_match', 'sigma_match')),
    source_type TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('Low', 'Medium', 'High', 'Critical')),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
    status TEXT NOT NULL DEFAULT 'Open',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Supported Sigma / Detection Rules
CREATE TABLE IF NOT EXISTS public.sigma_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_code TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    severity TEXT NOT NULL,
    yaml_content TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Rule Matches
CREATE TABLE IF NOT EXISTS public.rule_matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    analysis_job_id UUID NOT NULL REFERENCES public.analysis_jobs(id) ON DELETE CASCADE,
    log_event_id UUID REFERENCES public.log_events(id) ON DELETE SET NULL,
    rule_id UUID REFERENCES public.sigma_rules(id) ON DELETE SET NULL,
    rule_code TEXT NOT NULL,
    rule_title TEXT NOT NULL,
    severity TEXT NOT NULL,
    matched_evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
    matched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Threat Intelligence Lookups (Strictly WHOIS, VirusTotal, AbuseIPDB)
CREATE TABLE IF NOT EXISTS public.threat_intel_lookups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    investigation_id UUID NOT NULL,
    tool_name TEXT NOT NULL CHECK (tool_name IN ('WHOIS', 'VirusTotal', 'AbuseIPDB')),
    indicator_type TEXT NOT NULL CHECK (indicator_type IN ('ip', 'domain', 'url', 'hash')),
    indicator_value TEXT NOT NULL,
    lookup_status TEXT NOT NULL CHECK (lookup_status IN ('Pending', 'Completed', 'Partial', 'Failed', 'Not Queried')),
    result_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    source_timestamp TIMESTAMPTZ,
    lookup_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    error_message TEXT
);

-- 8. Incidents (Simple CRUD)
CREATE TABLE IF NOT EXISTS public.incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    incident_number TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('Low', 'Medium', 'High', 'Critical')),
    status TEXT NOT NULL CHECK (status IN ('Open', 'Investigating', 'Resolved')) DEFAULT 'Open',
    source_module TEXT NOT NULL CHECK (source_module IN ('Log Analysis', 'Threat Detection', 'Decode', 'Manual')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_incident_number UNIQUE (user_id, incident_number)
);

-- 9. Incident Evidence Links (Non-destructive reference to source records)
CREATE TABLE IF NOT EXISTS public.incident_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
    evidence_type TEXT NOT NULL CHECK (evidence_type IN ('analysis_job', 'log_event', 'detection_finding', 'threat_investigation', 'decode_reference', 'security_report')),
    reference_id TEXT NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Central Security Reports Library
CREATE TABLE IF NOT EXISTS public.security_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    report_name TEXT NOT NULL,
    report_category TEXT NOT NULL,
    source_module TEXT NOT NULL,
    generation_type TEXT NOT NULL CHECK (generation_type IN ('generated', 'uploaded')),
    storage_path TEXT NOT NULL,
    report_status TEXT NOT NULL DEFAULT 'Available',
    source_references JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for pagination & filtering
CREATE INDEX IF NOT EXISTS idx_analysis_jobs_user_created ON public.analysis_jobs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_log_events_job ON public.log_events(analysis_job_id, record_index);
CREATE INDEX IF NOT EXISTS idx_detection_findings_job ON public.detection_findings(analysis_job_id, detection_type);
CREATE INDEX IF NOT EXISTS idx_threat_lookups_inv ON public.threat_intel_lookups(user_id, investigation_id);
CREATE INDEX IF NOT EXISTS idx_incidents_user_status ON public.incidents(user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_user_created ON public.security_reports(user_id, created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analysis_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detection_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rule_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threat_intel_lookups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_reports ENABLE ROW LEVEL SECURITY;

-- Owner-scoped RLS policies (applied after owner review)
CREATE POLICY "profiles_owner_all" ON public.profiles FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "analysis_jobs_owner_all" ON public.analysis_jobs FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "log_events_owner_all" ON public.log_events FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "detection_findings_owner_all" ON public.detection_findings FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "rule_matches_owner_all" ON public.rule_matches FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "threat_lookups_owner_all" ON public.threat_intel_lookups FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "incidents_owner_all" ON public.incidents FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "incident_evidence_owner_all" ON public.incident_evidence FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "security_reports_owner_all" ON public.security_reports FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
