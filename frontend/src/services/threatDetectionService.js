import apiClient from './apiClient.js';

export const APPROVED_TOOLS = [
  { id: 'whois', label: 'WHOIS', description: 'Registration, registrar & ownership metadata (IP / Domain)' },
  { id: 'virustotal', label: 'VirusTotal', description: 'Multi-engine detection statistics & reputation (IP / Domain / URL / Hash)' },
  { id: 'abuseipdb', label: 'AbuseIPDB', description: 'IP abuse confidence score & report history (IP addresses only)' },
];

export const INDICATOR_TYPES = [
  { id: 'ip', label: 'IP Address', placeholder: 'e.g. 185.220.101.32 or 2001:db8::1' },
  { id: 'domain', label: 'Domain', placeholder: 'e.g. example.com' },
  { id: 'url', label: 'URL', placeholder: 'e.g. https://example.com/login' },
  { id: 'hash', label: 'File Hash', placeholder: 'MD5 (32), SHA-1 (40), or SHA-256 (64)' },
];

const THREAT_HANDOFF_STORAGE_KEY = 'cbs_threat_handoff_iocs';

const IPV4_RE =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6_RE =
  /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|::1|::)$/;
const DOMAIN_RE =
  /^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[A-Za-z]{2,63}$/;
const MD5_RE = /^[a-fA-F0-9]{32}$/;
const SHA1_RE = /^[a-fA-F0-9]{40}$/;
const SHA256_RE = /^[a-fA-F0-9]{64}$/;

export function validateIndicatorClient(value, declaredType = null) {
  if (typeof value !== 'string' || !value.trim()) {
    return { valid: false, type: null, normalized: '', error: 'Indicator value is required.' };
  }
  const trimmed = value.trim();
  let detected = null;

  if (IPV4_RE.test(trimmed) || (trimmed.includes(':') && IPV6_RE.test(trimmed))) {
    detected = 'ip';
  } else if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.hostname) detected = 'url';
    } catch {
      detected = null;
    }
  } else if (MD5_RE.test(trimmed) || SHA1_RE.test(trimmed) || SHA256_RE.test(trimmed)) {
    detected = 'hash';
  } else if (DOMAIN_RE.test(trimmed)) {
    detected = 'domain';
  }

  if (!detected) {
    return {
      valid: false,
      type: null,
      normalized: '',
      error: `Invalid or unsupported indicator format: '${trimmed}'.`,
    };
  }

  if (declaredType && declaredType !== detected) {
    return {
      valid: false,
      type: detected,
      normalized: '',
      error: `Submitted value '${trimmed}' is a '${detected}', not '${declaredType}'.`,
    };
  }

  const normalized = detected === 'domain' || detected === 'hash' ? trimmed.toLowerCase() : trimmed;
  return { valid: true, type: detected, normalized, error: '' };
}

export function readStagedHandoffIocs() {
  try {
    const raw = window.sessionStorage.getItem(THREAT_HANDOFF_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearStagedHandoffIocs() {
  try {
    window.sessionStorage.removeItem(THREAT_HANDOFF_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function createInvestigation(payload) {
  const { data } = await apiClient.post('/api/v1/threat-investigations', payload);
  return data?.data ?? data;
}

export async function fetchInvestigations(params = {}) {
  const { data } = await apiClient.get('/api/v1/threat-investigations', { params });
  return {
    items: data?.data ?? [],
    pagination: data?.pagination ?? { page: 1, limit: 20, total: 0, total_pages: 1 },
  };
}

export async function fetchInvestigationResults(investigationId) {
  const { data } = await apiClient.get(`/api/v1/threat-investigations/${investigationId}/results`);
  return data?.data ?? data;
}

export async function fetchInvestigationSummary(investigationId) {
  const { data } = await apiClient.get(`/api/v1/threat-investigations/${investigationId}/summary`);
  return data?.data ?? data;
}

export async function runProviderTool(investigationId, toolName) {
  const { data } = await apiClient.post(
    `/api/v1/threat-investigations/${investigationId}/tools/${toolName}`
  );
  return data?.data ?? data;
}

export async function runOverallInvestigation(investigationId) {
  const { data } = await apiClient.post(
    `/api/v1/threat-investigations/${investigationId}/run-overall`
  );
  return data?.data ?? data;
}

export async function importPdfForIndicators(file, onProgress) {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await apiClient.post('/api/v1/threat-investigations/import-pdf', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
    onUploadProgress: (evt) => {
      if (onProgress && evt.total) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    },
  });
  return data?.data ?? data;
}

export async function generateAndDownloadThreatPdf(investigationId, reportType) {
  const { data } = await apiClient.post(`/api/v1/threat-investigations/${investigationId}/pdf`, {
    report_type: reportType,
  });
  const report = data?.data ?? data;
  if (!report?.id) {
    throw new Error('Report registration did not return a report ID.');
  }

  const fileRes = await apiClient.get(`/api/v1/reports/${report.id}/download`, {
    responseType: 'blob',
  });
  const blob = new Blob([fileRes.data], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(report.report_name || reportType).replace(/[^a-zA-Z0-9._-]+/g, '_')}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return report;
}

export async function previewThreatPdf(investigationId, reportType) {
  const { data } = await apiClient.post(`/api/v1/threat-investigations/${investigationId}/pdf`, {
    report_type: reportType,
  });
  const report = data?.data ?? data;
  if (!report?.id) {
    throw new Error('Report registration did not return a report ID.');
  }

  const fileRes = await apiClient.get(`/api/v1/reports/${report.id}/download?inline=1`, {
    responseType: 'blob',
  });
  const blob = new Blob([fileRes.data], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return report;
}
