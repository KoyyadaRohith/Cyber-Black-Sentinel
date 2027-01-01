-- =============================================================================
-- Cyber Black Sentinel - 08_PROFILE_SETTINGS_ADDITIVE.sql
-- Type: ADDITIVE SCHEMA & STORAGE MIGRATION (Idempotent, Non-Destructive)
-- Purpose:
--   1. public.user_preferences table (1:1 with auth.users) for persistent
--      application settings, kept logically separate from public.profiles.
--   2. Private 'avatars' storage bucket with owner-scoped RLS policies.
-- =============================================================================

-- 1. User Preferences Table (strictly separate from public.profiles)
CREATE TABLE IF NOT EXISTS public.user_preferences (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    general JSONB NOT NULL DEFAULT '{"default_landing_page":"dashboard","items_per_page":25,"auto_refresh_enabled":false}'::jsonb,
    appearance JSONB NOT NULL DEFAULT '{"theme":"light","sidebar_collapsed":false}'::jsonb,
    security JSONB NOT NULL DEFAULT '{"session_timeout_minutes":60,"require_confirm_on_delete":true}'::jsonb,
    notifications JSONB NOT NULL DEFAULT '{"security_alerts":true,"critical_risk_alerts":true,"incident_updates":true,"general_notifications":true}'::jsonb,
    app_language TEXT NOT NULL DEFAULT 'en' CHECK (app_language IN ('en', 'es', 'fr', 'de', 'hi', 'te')),
    report_language TEXT NOT NULL DEFAULT 'en' CHECK (report_language IN ('en', 'es', 'fr', 'de', 'hi', 'te')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

-- Owner-only RLS policies
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'user_preferences' AND policyname = 'cbs_user_preferences_select_own'
    ) THEN
        CREATE POLICY "cbs_user_preferences_select_own"
            ON public.user_preferences FOR SELECT TO authenticated
            USING ((SELECT auth.uid()) = user_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'user_preferences' AND policyname = 'cbs_user_preferences_insert_own'
    ) THEN
        CREATE POLICY "cbs_user_preferences_insert_own"
            ON public.user_preferences FOR INSERT TO authenticated
            WITH CHECK ((SELECT auth.uid()) = user_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'user_preferences' AND policyname = 'cbs_user_preferences_update_own'
    ) THEN
        CREATE POLICY "cbs_user_preferences_update_own"
            ON public.user_preferences FOR UPDATE TO authenticated
            USING ((SELECT auth.uid()) = user_id)
            WITH CHECK ((SELECT auth.uid()) = user_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'user_preferences' AND policyname = 'cbs_user_preferences_delete_own'
    ) THEN
        CREATE POLICY "cbs_user_preferences_delete_own"
            ON public.user_preferences FOR DELETE TO authenticated
            USING ((SELECT auth.uid()) = user_id);
    END IF;
END
$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_preferences TO authenticated;

-- 2. Private 'avatars' Storage Bucket (max 2 MB, image MIME types only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'avatars',
    'avatars',
    false,
    2097152,
    ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Owner-scoped Storage Object RLS Policies for 'avatars'
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'cbs_storage_avatars_select_own'
    ) THEN
        CREATE POLICY "cbs_storage_avatars_select_own"
            ON storage.objects FOR SELECT TO authenticated
            USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'cbs_storage_avatars_insert_own'
    ) THEN
        CREATE POLICY "cbs_storage_avatars_insert_own"
            ON storage.objects FOR INSERT TO authenticated
            WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'cbs_storage_avatars_update_own'
    ) THEN
        CREATE POLICY "cbs_storage_avatars_update_own"
            ON storage.objects FOR UPDATE TO authenticated
            USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)
            WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'cbs_storage_avatars_delete_own'
    ) THEN
        CREATE POLICY "cbs_storage_avatars_delete_own"
            ON storage.objects FOR DELETE TO authenticated
            USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
    END IF;
END
$$;
