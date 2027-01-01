import apiClient from './apiClient.js';

export const BULK_LOOKUP_MAX_IPS = 10;

export async function fetchLogXTISummary({ signal } = {}) {
  const { data } = await apiClient.get('/api/v1/threat-intelligence/summary', { signal });
  return data?.data ?? data;
}

export async function fetchLogXTIHistory(params = {}, { signal } = {}) {
  const { data } = await apiClient.get('/api/v1/threat-intelligence/history', {
    params,
    signal,
  });
  return {
    items: data?.data ?? [],
    pagination: data?.pagination ?? { page: 1, limit: 15, total: 0, total_pages: 1 },
  };
}

export async function lookupLogXIP(ipAddress, { forceRefresh = false, signal } = {}) {
  const { data } = await apiClient.post(
    '/api/v1/threat-intelligence/lookup',
    { ip_address: ipAddress, force_refresh: forceRefresh },
    { signal }
  );
  return data?.data ?? data;
}

export async function bulkLookupLogXIPs(ipAddresses, { forceRefresh = false, signal } = {}) {
  const unique = [...new Set((ipAddresses || []).map((ip) => String(ip || '').trim()).filter(Boolean))];
  if (unique.length === 0) {
    throw new Error('Provide at least one IP address.');
  }
  if (unique.length > BULK_LOOKUP_MAX_IPS) {
    throw new Error(`Maximum ${BULK_LOOKUP_MAX_IPS} unique IP addresses per bulk lookup.`);
  }
  const { data } = await apiClient.post(
    '/api/v1/threat-intelligence/bulk-lookup',
    { ip_addresses: unique, force_refresh: forceRefresh },
    { signal }
  );
  return data?.data ?? [];
}
