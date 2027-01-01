import { describe, expect, it, vi } from 'vitest';
import apiClient from '../apiClient.js';
import { fetchSystemHealth } from '../dashboardService.js';

describe('Dashboard Service Health & Telemetry', () => {
  it('returns operational only when both backend health and database are connected', async () => {
    const spy = vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === '/api/health') {
        return { data: { status: 'success' } };
      }
      if (url === '/api/health/supabase') {
        return { data: { status: 'success', services: { database: 'connected' } } };
      }
      throw new Error('Unexpected URL');
    });

    const res = await fetchSystemHealth();
    expect(res.state).toBe('operational');
    expect(res.label).toBe('Operational');
    spy.mockRestore();
  });

  it('returns degraded when backend is running but database is not connected', async () => {
    const spy = vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === '/api/health') {
        return { data: { status: 'success' } };
      }
      return { data: { status: 'degraded', services: { database: 'not_configured' } } };
    });

    const res = await fetchSystemHealth();
    expect(res.state).toBe('degraded');
    expect(res.label).toBe('Degraded');
    spy.mockRestore();
  });

  it('returns unavailable when backend API is unreachable', async () => {
    const spy = vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('Network Error'));

    const res = await fetchSystemHealth();
    expect(res.state).toBe('unavailable');
    expect(res.label).toBe('Unavailable');
    spy.mockRestore();
  });
});
