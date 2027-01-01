import { getSupabaseConfig, supabase } from '../lib/supabaseClient.js';

export function getSupabaseStatus() {
  const cfg = getSupabaseConfig();
  return {
    configured: cfg.isConfigured,
    missing: cfg.missing,
    hasClient: Boolean(supabase),
  };
}

export { supabase };
