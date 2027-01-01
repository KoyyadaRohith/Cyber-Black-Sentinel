import { createClient } from '@supabase/supabase-js';

/**
 * Resolve Supabase configuration from Vite environment variables.
 * Supports modern publishable key with legacy anon key fallback.
 */
export function getSupabaseConfig(env = import.meta.env) {
  const url = (env?.VITE_SUPABASE_URL || '').trim();
  const key = (
    env?.VITE_SUPABASE_PUBLISHABLE_KEY ||
    env?.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  const missing = [];
  if (!url) missing.push('VITE_SUPABASE_URL');
  if (!key) missing.push('VITE_SUPABASE_PUBLISHABLE_KEY');

  return {
    url,
    key,
    isConfigured: missing.length === 0,
    missing,
  };
}

export function createSupabaseClient(env = import.meta.env) {
  const cfg = getSupabaseConfig(env);
  if (!cfg.isConfigured) {
    return null;
  }
  return createClient(cfg.url, cfg.key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export const supabase = createSupabaseClient();
