import apiClient from './apiClient.js';

const PROFILE_CACHE_KEY = 'cbs_profile_cache_v1';
const SUMMARY_CACHE_KEY = 'cbs_dash_summary_v1';

function _safeWrite(key, value) {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // ignore quota errors
  }
}

export async function fetchDashboardSummary() {
  const { data } = await apiClient.get('/api/v1/dashboard/summary');
  const result = data?.data ?? data;
  _safeWrite(SUMMARY_CACHE_KEY, result);
  return result;
}

export async function fetchUserProfile() {
  const { data } = await apiClient.get('/api/v1/profile');
  const result = data?.data ?? data;
  _safeWrite(PROFILE_CACHE_KEY, result);
  return result;
}

export async function fetchSystemHealth() {
  const [backendRes, supabaseRes] = await Promise.allSettled([
    apiClient.get('/api/health'),
    apiClient.get('/api/health/supabase'),
  ]);

  const backendUp =
    backendRes.status === 'fulfilled' && backendRes.value?.data?.status === 'success';
  const sbData = supabaseRes.status === 'fulfilled' ? supabaseRes.value?.data : null;
  const dbStatus = sbData?.services?.database || 'unavailable';

  if (!backendUp) {
    return {
      state: 'unavailable',
      label: 'Unavailable',
      detail: 'Backend API service is unreachable',
      backend: 'unreachable',
      database: 'unknown',
    };
  }

  if (sbData?.status === 'success' && dbStatus === 'connected') {
    return {
      state: 'operational',
      label: 'Operational',
      detail: 'API and database services healthy',
      backend: 'running',
      database: dbStatus,
    };
  }

  return {
    state: 'degraded',
    label: 'Degraded',
    detail: `Database status: ${dbStatus}`,
    backend: 'running',
    database: dbStatus,
  };
}
