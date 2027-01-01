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
