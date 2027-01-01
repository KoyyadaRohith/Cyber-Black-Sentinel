import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient.js';
import { getSession, onAuthStateChange, signOut as authSignOut } from '../services/authService.js';

const AuthContext = createContext({
  session: null,
  user: null,
  loading: true,
  isConfigured: false,
  signOut: async () => ({ error: null }),
});

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(supabase));

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;

    getSession()
      .then(({ session: activeSession }) => {
        if (!mounted) return;
        setSession(activeSession);
        setUser(activeSession?.user ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const { data } = onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
    });

    return () => {
      mounted = false;
      data?.subscription?.unsubscribe?.();
    };
  }, []);

  const signOut = async () => {
    if (!supabase) return { error: null };
    return authSignOut();
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        loading,
        isConfigured: Boolean(supabase),
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
