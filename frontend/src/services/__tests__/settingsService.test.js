import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../apiClient.js';
import { getPreferences, updatePreferences } from '../settingsService.js';

vi.mock('../apiClient.js', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
  },
}));

describe('settingsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('retrieves and updates user preferences independently', async () => {
    apiClient.get.mockResolvedValueOnce({
      data: { data: { app_language: 'en', report_language: 'en' } },
    });
    const loaded = await getPreferences();
    expect(loaded.app_language).toBe('en');
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/profile/preferences');

    apiClient.put.mockResolvedValueOnce({
      data: { data: { app_language: 'es', report_language: 'en' } },
    });
    const updated = await updatePreferences({ app_language: 'es' });
    expect(apiClient.put).toHaveBeenCalledWith('/api/v1/profile/preferences', {
      app_language: 'es',
    });
    expect(updated.app_language).toBe('es');
    expect(updated.report_language).toBe('en');
  });
});
