import apiClient from './apiClient.js';

export const REPORT_CATEGORIES = [
  { id: 'overall', label: 'Overall' },
  { id: 'log_analysis', label: 'Log Analysis' },
  { id: 'threat_detection', label: 'Threat Detection' },
  { id: 'incident_management', label: 'Incident Management' },
  { id: 'decode', label: 'Decode' },
  { id: 'custom', label: 'Custom' },
  { id: 'consolidated_summary', label: 'Consolidated Summary' },
];

export const GENERATION_TYPES = [
  { id: 'generated', label: 'Generated' },
  { id: 'uploaded', label: 'Uploaded' },
];

export const MAX_PDF_UPLOAD_BYTES = 25 * 1024 * 1024;

export function formatCategoryLabel(val) {
  const found = REPORT_CATEGORIES.find((c) => c.id === val);
  return found ? found.label : val || 'Custom';
}

export function formatFileSize(bytes) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export function validatePdfFileClient(file) {
  if (!file) {
    return { valid: false, error: 'Please select a PDF file.' };
  }
  const name = (file.name || '').trim();
  if (!name.toLowerCase().endsWith('.pdf')) {
    return { valid: false, error: `Unsupported file '${name}': only .pdf files are allowed.` };
  }
  if (file.size === 0) {
    return { valid: false, error: `'${name}' is empty (0 bytes).` };
  }
  if (file.size > MAX_PDF_UPLOAD_BYTES) {
    return { valid: false, error: `'${name}' exceeds the 25 MB upload limit.` };
  }
  return { valid: true };
}

export async function fetchReportsOverview() {
  const { data } = await apiClient.get('/api/v1/reports/overview');
  return data?.data ?? {
    total: 0,
    generated: 0,
    uploaded: 0,
    consolidated: 0,
    available: 0,
    recent_generated: null,
    recent_uploaded: null,
    top_category: null,
  };
}

export async function fetchReports(params = {}) {
  const { data } = await apiClient.get('/api/v1/reports', { params });
  return {
    items: data?.data ?? [],
    pagination: data?.pagination ?? { page: 1, limit: 15, total: 0, total_pages: 1 },
  };
}

export async function fetchReportSources(reportId) {
  const { data } = await apiClient.get(`/api/v1/reports/${reportId}/sources`);
  return data?.data ?? [];
}

export async function generateReport(payload) {
  const { data } = await apiClient.post('/api/v1/reports', payload);
  return data?.data ?? data;
}

export async function previewCustomReport(payload) {
  const { data } = await apiClient.post('/api/v1/reports/preview', payload);
  return data?.data ?? data;
}

export async function generateCustomReport(payload) {
  const { data } = await apiClient.post('/api/v1/reports/generate-custom', payload, {
    timeout: 60000,
  });
  return data?.data ?? data;
}

export async function fetchReportDetail(reportId) {
  const { data } = await apiClient.get(`/api/v1/reports/${reportId}`);
  return data?.data ?? data;
}

export async function fetchReportHistory(params = {}) {
  const { data } = await apiClient.get('/api/v1/reports/history', { params });
  return data?.data ?? [];
}

export async function uploadPdfReport(file, reportCategory = 'custom', onProgress) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('report_category', reportCategory);
  const { data } = await apiClient.post('/api/v1/reports/upload', formData, {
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

export async function consolidateReports({
  files = [],
  source_report_ids = [],
  from_stored_records = true,
  report_name = 'Consolidated Security Summary',
}) {
  const formData = new FormData();
  formData.append('from_stored_records', String(from_stored_records));
  formData.append('report_name', report_name);
  if (source_report_ids.length > 0) {
    formData.append('source_report_ids', source_report_ids.join(','));
  }
  for (const f of files) {
    formData.append('files', f);
  }
  const { data } = await apiClient.post('/api/v1/reports/consolidate', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
  return data?.data ?? data;
}

export async function fetchReportBlobUrl(reportId) {
  const fileRes = await apiClient.get(`/api/v1/reports/${reportId}/download?inline=1`, {
    responseType: 'blob',
  });
  const blob = new Blob([fileRes.data], { type: 'application/pdf' });
  return URL.createObjectURL(blob);
}

export async function downloadReportFile(reportId, reportName = 'security_report') {
  const fileRes = await apiClient.get(`/api/v1/reports/${reportId}/download`, {
    responseType: 'blob',
  });
  const blob = new Blob([fileRes.data], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${reportName.replace(/[^a-zA-Z0-9._-]+/g, '_')}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function deleteReport(reportId) {
  const { data } = await apiClient.delete(`/api/v1/reports/${reportId}`);
  return data?.data ?? data;
}
