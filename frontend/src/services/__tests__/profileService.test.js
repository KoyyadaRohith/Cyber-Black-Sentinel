import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../apiClient.js';
import {
  deriveProfileInitials,
  formatProfileTimestamp,
  getProfile,
  updateProfileDisplayName,
  validateDisplayName,
} from '../profileService.js';

vi.mock('../apiClient.js', () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
  },
}));

describe('profileService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('derives initials and validates display_name cleanly', () => {
    expect(deriveProfileInitials('Koyyada Rohith', 'k@example.com')).toBe('KR');
    expect(deriveProfileInitials('', 'analyst@corp.com')).toBe('AN');

    expect(validateDisplayName('   ').valid).toBe(false);
    expect(validateDisplayName('A').valid).toBe(false);
    expect(validateDisplayName('  SOC Analyst  ')).toEqual({
      valid: true,
      value: 'SOC Analyst',
      error: '',
    });
    expect(formatProfileTimestamp(null)).toBe('Unavailable');
  });

  it('fetches and updates profile via /api/v1/profile', async () => {
    apiClient.get.mockResolvedValueOnce({
      data: { data: { user_id: 'u-1', display_name: 'SOC Analyst' } },
    });
    const prof = await getProfile();
    expect(prof.display_name).toBe('SOC Analyst');
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/profile');

    await expect(updateProfileDisplayName('  ')).rejects.toThrow(/required/i);

    apiClient.patch.mockResolvedValueOnce({
      data: { data: { user_id: 'u-1', display_name: 'Lead Analyst' } },
    });
    const updated = await updateProfileDisplayName('  Lead Analyst  ');
    expect(apiClient.patch).toHaveBeenCalledWith('/api/v1/profile', {
      display_name: 'Lead Analyst',
    });
    expect(updated.display_name).toBe('Lead Analyst');
  });
});
