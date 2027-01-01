import { describe, expect, it, vi } from 'vitest';
import { createSupabaseClient, getSupabaseConfig } from '../../lib/supabaseClient.js';
import {
  getCurrentUser,
  getSession,
  onAuthStateChange,
  signIn,
  signInWithGoogle,
  signOut,
  signUp,
} from '../authService.js';

describe('Supabase Frontend Client & Auth Service', () => {
  it('detects missing environment configuration cleanly without throwing', () => {
    const cfg = getSupabaseConfig({});
    expect(cfg.isConfigured).toBe(false);
    expect(cfg.missing).toEqual([
      'VITE_SUPABASE_URL',
      'VITE_SUPABASE_PUBLISHABLE_KEY',
    ]);
    expect(createSupabaseClient({})).toBeNull();
  });

  it('initializes client with publishable key or legacy anon key', () => {
    const cfg = getSupabaseConfig({
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
    });
    expect(cfg.isConfigured).toBe(true);
    const client = createSupabaseClient({
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example',
    });
    expect(client).not.toBeNull();
    expect(typeof client.auth.signInWithPassword).toBe('function');
  });

  it('throws clear error when calling authService without configured client', async () => {
    await expect(signIn('a@b.com', 'pw', null)).rejects.toThrow(
      'Supabase client is not configured'
    );
  });

  it('delegates signUp, signIn, signOut, getSession, getCurrentUser, and onAuthStateChange', async () => {
    const mockAuth = {
      signUp: vi.fn().mockResolvedValue({ data: { user: { id: 'u1' } }, error: null }),
      signInWithPassword: vi.fn().mockResolvedValue({ data: { session: { access_token: 't1' } }, error: null }),
      signInWithOAuth: vi.fn().mockResolvedValue({ data: { url: 'https://accounts.google.com' }, error: null }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: 't1' } }, error: null }),
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u1' } }, error: null }),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
    };
    const mockClient = { auth: mockAuth };

    await signUp('a@b.com', 'pw', { role: 'analyst' }, mockClient);
    await signIn('a@b.com', 'pw', mockClient);
    await signInWithGoogle('http://127.0.0.1:5173/workspace', mockClient);
    const sess = await getSession(mockClient);
    const usr = await getCurrentUser(mockClient);
    onAuthStateChange(() => {}, mockClient);
    await signOut(mockClient);

    expect(mockAuth.signUp).toHaveBeenCalledTimes(1);
    expect(mockAuth.signInWithPassword).toHaveBeenCalledTimes(1);
    expect(mockAuth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'http://127.0.0.1:5173/workspace' },
    });
    expect(sess.session.access_token).toBe('t1');
    expect(usr.user.id).toBe('u1');
    expect(mockAuth.onAuthStateChange).toHaveBeenCalledTimes(1);
    expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
  });
});
