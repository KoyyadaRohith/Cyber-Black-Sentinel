import axios from 'axios';
import { getSession } from './authService.js';
import { supabase } from '../lib/supabaseClient.js';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000';

export const apiClient = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let refreshPromise = null;

async function getValidAccessToken(forceRefresh = false) {
  if (!supabase) return null;

  if (!forceRefresh) {
    const { session } = await getSession();
    const expiresAtMs = session?.expires_at ? session.expires_at * 1000 : 0;
    const isNearExpiry = !expiresAtMs || expiresAtMs <= Date.now() + 60_000;
    if (session?.access_token && !isNearExpiry) {
      return session.access_token;
    }
  }

  if (!refreshPromise) {
    refreshPromise = supabase.auth
      .refreshSession()
      .then(({ data, error }) => {
        if (error || !data?.session?.access_token) {
          return null;
        }
        return data.session.access_token;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

apiClient.interceptors.request.use(async (config) => {
  if (!supabase) return config;
  try {
    const token = await getValidAccessToken(false);
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Let unauthenticated requests proceed without bearer token
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;

    if (supabase && status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      const freshToken = await getValidAccessToken(true);
      if (freshToken) {
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${freshToken}`;
        return apiClient(originalRequest);
      }
      // Refresh token is invalid/expired; sign out so ProtectedRoute redirects to /login
      try {
        await supabase.auth.signOut();
      } catch {
        // ignore signOut errors
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
