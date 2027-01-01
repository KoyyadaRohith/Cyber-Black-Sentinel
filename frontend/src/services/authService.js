import { getSupabaseConfig, supabase } from '../lib/supabaseClient.js';

function assertClient(client = supabase) {
  if (!client) {
    const { missing } = getSupabaseConfig();
    throw new Error(
      `Supabase client is not configured. Missing: ${missing.join(', ') || 'configuration'}.`
    );
  }
  return client;
}

export async function signUp(email, password, metadata = {}, options = {}, client = supabase) {
  let resolvedOptions = options;
  let resolvedClient = client;
  if (options && typeof options === 'object' && options.auth) {
    resolvedClient = options;
    resolvedOptions = {};
  }
  const sb = assertClient(resolvedClient);
  const { emailRedirectTo } = resolvedOptions || {};
  return sb.auth.signUp({
    email,
    password,
    options: {
      data: metadata,
      ...(emailRedirectTo ? { emailRedirectTo } : {}),
    },
  });
}

export async function signIn(email, password, client = supabase) {
  const sb = assertClient(client);
  return sb.auth.signInWithPassword({ email, password });
}

export async function signInWithGoogle(redirectTo, client = supabase) {
  const sb = assertClient(client);
  return sb.auth.signInWithOAuth({
    provider: 'google',
    options: redirectTo ? { redirectTo } : undefined,
  });
}

export async function resetPasswordForEmail(email, redirectTo, client = supabase) {
  const sb = assertClient(client);
  return sb.auth.resetPasswordForEmail(
    email,
    redirectTo ? { redirectTo } : undefined
  );
}

export async function updatePassword(newPassword, client = supabase) {
  const sb = assertClient(client);
  return sb.auth.updateUser({ password: newPassword });
}

export async function updateEmail(newEmail, emailRedirectTo, client = supabase) {
  const sb = assertClient(client);
  return sb.auth.updateUser(
    { email: newEmail },
    emailRedirectTo ? { emailRedirectTo } : undefined
  );
}

export async function verifyEmailOtp(tokenHash, type = 'signup', client = supabase) {
  const sb = assertClient(client);
  return sb.auth.verifyOtp({ token_hash: tokenHash, type });
}

export async function exchangeCodeForSession(code, client = supabase) {
  const sb = assertClient(client);
  return sb.auth.exchangeCodeForSession(code);
}

export async function resendConfirmationEmail(email, emailRedirectTo, client = supabase) {
  const sb = assertClient(client);
  return sb.auth.resend({
    type: 'signup',
    email,
    options: emailRedirectTo ? { emailRedirectTo } : undefined,
  });
}

export async function signOut(client = supabase) {
  const sb = assertClient(client);
  return sb.auth.signOut();
}

export async function getSession(client = supabase) {
  const sb = assertClient(client);
  const { data, error } = await sb.auth.getSession();
  return { session: data?.session ?? null, error };
}

export async function getCurrentUser(client = supabase) {
  const sb = assertClient(client);
  const { data, error } = await sb.auth.getUser();
  return { user: data?.user ?? null, error };
}

export function onAuthStateChange(callback, client = supabase) {
  const sb = assertClient(client);
  return sb.auth.onAuthStateChange(callback);
}
