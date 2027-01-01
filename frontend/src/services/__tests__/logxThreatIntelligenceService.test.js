import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../apiClient.js';
import {
  BULK_LOOKUP_MAX_IPS,
  bulkLookupLogXIPs,
  fetchLogXTIHistory,
  fetchLogXTISummary,
  lookupLogXIP,
} from '../logxThreatIntelligenceService.js';

vi.mock('../apiClient.js', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('logxThreatIntelligenceService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls GET /api/v1/threat-intelligence/summary', async () => {
    apiClient.get.mockResolvedValueOnce({
      data: {
        data: {
          total_lookups: 4,
          providers: { virustotal: { configured: true }, abuseipdb: { configured: true } },
        },
      },
    });
    const summary = await fetchLogXTISummary();
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/threat-intelligence/summary', {
      signal: undefined,
    });
    expect(summary.total_lookups).toBe(4);
  });

  it('calls GET /api/v1/threat-intelligence/history with pagination params', async () => {
    apiClient.get.mockResolvedValueOnce({
      data: {
        data: [{ id: 'ti-1', ip_address: '8.8.8.8' }],
        pagination: { page: 2, limit: 15, total: 20, total_pages: 2 },
      },
    });
    const history = await fetchLogXTIHistory({ page: 2, limit: 15 });
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/threat-intelligence/history', {
      params: { page: 2, limit: 15 },
      signal: undefined,
    });
    expect(history.items).toHaveLength(1);
    expect(history.pagination).toEqual({ page: 2, limit: 15, total: 20, total_pages: 2 });
  });

  it('calls POST /api/v1/threat-intelligence/lookup with ip_address and force_refresh', async () => {
    apiClient.post.mockResolvedValueOnce({
      data: { data: { ip_address: '8.8.8.8', ip_classification: 'PUBLIC' } },
    });
    const res = await lookupLogXIP('8.8.8.8', { forceRefresh: true });
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/threat-intelligence/lookup',
      { ip_address: '8.8.8.8', force_refresh: true },
      { signal: undefined }
    );
    expect(res.ip_classification).toBe('PUBLIC');
  });

  it('deduplicates IPs and enforces empty / max-10 guards in bulkLookupLogXIPs', async () => {
    await expect(bulkLookupLogXIPs([])).rejects.toThrow('Provide at least one IP address.');
    await expect(bulkLookupLogXIPs(['  ', ''])).rejects.toThrow('Provide at least one IP address.');

    const eleven = Array.from({ length: BULK_LOOKUP_MAX_IPS + 1 }, (_, i) => `1.1.1.${i + 1}`);
    await expect(bulkLookupLogXIPs(eleven)).rejects.toThrow(
      `Maximum ${BULK_LOOKUP_MAX_IPS} unique IP addresses per bulk lookup.`
    );
    expect(apiClient.post).not.toHaveBeenCalled();

    apiClient.post.mockResolvedValueOnce({
      data: { data: [{ ip_address: '1.1.1.1' }, { ip_address: '8.8.8.8' }] },
    });
    const out = await bulkLookupLogXIPs(['1.1.1.1', ' 8.8.8.8 ', '1.1.1.1'], {
      forceRefresh: false,
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/threat-intelligence/bulk-lookup',
      { ip_addresses: ['1.1.1.1', '8.8.8.8'], force_refresh: false },
      { signal: undefined }
    );
    expect(out).toHaveLength(2);
  });
});
