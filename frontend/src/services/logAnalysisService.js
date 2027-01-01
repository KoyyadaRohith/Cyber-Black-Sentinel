import apiClient from './apiClient.js';

export const SUPPORTED_LOG_EXTENSIONS = ['.log'];
export const MAX_LOG_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
const THREAT_HANDOFF_STORAGE_KEY = 'cbs_threat_handoff_iocs';
const STATS_STORAGE_KEY = 'cbs_la_stats_v1';
const JOBS_STORAGE_KEY = 'cbs_la_jobs_v1';

function _safeReadStorage(key, fallback) {
  try {
    const raw = typeof window !== 'undefined' ? window.sessionStorage.getItem(key) : null;
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function _safeWriteStorage(key, value) {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // ignore quota or private-mode errors
  }
}

export function readCachedJobs() {
  return _safeReadStorage(JOBS_STORAGE_KEY, null);
}

export function validateLogFileClient(file) {
  if (!file) {
    return { valid: false, error: 'Please select a log file to upload.' };
  }
  const name = (file.name || '').trim();
  const dotIdx = name.lastIndexOf('.');
  const ext = dotIdx >= 0 ? name.slice(dotIdx).toLowerCase() : '';
  if (['.csv', '.json', '.jsonl', '.txt'].includes(ext)) {
    return {
      valid: false,
      error: `'${ext}' files are not accepted. Only .log files are supported.`,
    };
  }
  if (!SUPPORTED_LOG_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      error: `Unsupported extension '${ext || 'none'}'. Only .log files are supported.`,
    };
  }
  if (file.size === 0) {
    return { valid: false, error: 'Selected log file is empty (0 bytes).' };
  }
  if (file.size > MAX_LOG_FILE_BYTES) {
    return { valid: false, error: 'Log file exceeds the 25 MB upload limit.' };
  }
  return { valid: true, ext };
}

export const DIRECT_UPLOAD_THRESHOLD_BYTES = 4 * 1024 * 1024; // Stay under Vercel's ~4.5 MB body limit

export async function authorizeDirectLogUpload(file) {
  const { data } = await apiClient.post('/api/v1/log-analysis/uploads/authorize', {
    filename: file.name,
    size_bytes: file.size,
  });
  return data?.data ?? data;
}

export async function uploadLogFile(file, onProgress) {
  // Preserve fast direct multipart upload for smaller files (<= 4 MB)
  if (file.size <= DIRECT_UPLOAD_THRESHOLD_BYTES) {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post('/api/v1/log-analysis/jobs', formData, {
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

  // Direct-to-Supabase-Storage flow for larger files (4 MB < size <= 25 MB)
  let auth;
  try {
    auth = await authorizeDirectLogUpload(file);
  } catch (err) {
    throw new Error(
      err?.response?.data?.message || 'Unable to authorize direct log upload.'
    );
  }
  if (!auth?.signed_url || !auth?.storage_path) {
    throw new Error('Upload authorization did not return a valid signed upload URL.');
  }
  if (onProgress) onProgress(10);

  try {
    const res = await fetch(auth.signed_url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: file,
    });
    if (!res.ok) {
      if (res.status === 400 || res.status === 403) {
        throw new Error('Signed upload URL expired or was rejected by storage. Please retry.');
      }
      throw new Error(`Direct storage upload failed (HTTP ${res.status}).`);
    }
  } catch (err) {
    throw new Error(err?.message || 'Direct storage upload failed.');
  }
  if (onProgress) onProgress(75);

  const { data } = await apiClient.post(
    '/api/v1/log-analysis/jobs/from-storage',
    {
      storage_path: auth.storage_path,
      filename: file.name,
    },
    { timeout: 120000 }
  );
  if (onProgress) onProgress(90);
  return data?.data ?? data;
}

export async function fetchAnalysisJobs(params = {}) {
  const { data } = await apiClient.get('/api/v1/log-analysis/jobs', { params });
  const result = {
    items: data?.data ?? [],
    pagination: data?.pagination ?? { page: 1, limit: 20, total: 0, total_pages: 1 },
  };
  if (!params.search && !params.status && (params.page === 1 || !params.page)) {
    _safeWriteStorage(JOBS_STORAGE_KEY, result);
  }
  return result;
}

export async function fetchJobSummary(jobId) {
  const { data } = await apiClient.get(`/api/v1/log-analysis/jobs/${jobId}/summary`);
  return data?.data ?? data;
}

export async function deleteAnalysisJob(jobId) {
  const { data } = await apiClient.delete(`/api/v1/log-analysis/jobs/${jobId}`);
  invalidateJobCache(jobId);
  return data?.data ?? data;
}

export async function fetchJobEvents(jobId, params = {}) {
  const { data } = await apiClient.get(`/api/v1/log-analysis/jobs/${jobId}/events`, { params });
  return {
    items: data?.data ?? [],
    pagination: data?.pagination ?? { page: 1, limit: 20, total: 0, total_pages: 1 },
  };
}

export async function fetchJobFindings(jobId, params = {}) {
  const { data } = await apiClient.get(`/api/v1/log-analysis/jobs/${jobId}/findings`, { params });
  return {
    items: data?.data ?? [],
    pagination: data?.pagination ?? null,
  };
}

export async function fetchJobIocs(jobId) {
  const { data } = await apiClient.get(`/api/v1/log-analysis/jobs/${jobId}/iocs`);
  return data?.data ?? { ips: [], domains: [], urls: [], hashes: [] };
}

export async function generateAndDownloadJobPdf(jobId, reportType, filters = {}) {
  const { data } = await apiClient.post(`/api/v1/log-analysis/jobs/${jobId}/pdf`, {
    report_type: reportType,
    filters,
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

export function stageIndicatorsForThreatDetection(payload) {
  const record = {
    staged_at: new Date().toISOString(),
    source_module: 'log_analysis',
    ...payload,
  };
  try {
    window.sessionStorage.setItem(THREAT_HANDOFF_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // ignore storage quota errors
  }
  return record;
}

export async function previewJobPdf(jobId, reportType, filters = {}) {
  const { data } = await apiClient.post(`/api/v1/log-analysis/jobs/${jobId}/pdf`, {
    report_type: reportType,
    filters,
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

export async function exportFindingsRaw(jobId, format = 'csv', filenameBase = 'findings') {
  const res = await apiClient.get(`/api/v1/log-analysis/jobs/${jobId}/findings/export`, {
    params: { format },
    responseType: 'blob',
  });
  const mime = format === 'jsonl' ? 'application/x-ndjson' : 'text/csv;charset=utf-8';
  const blob = new Blob([res.data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${String(filenameBase).replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]+/g, '_')}_findings.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function deriveEventClassification(ev) {
  const norm = ev?.normalised_event || {};
  const isAuditd = String(ev?.event_source || '').toLowerCase() === 'linux_auditd';
  const rules = Array.isArray(norm.rule_matches) ? norm.rule_matches : [];
  const ml = String(ev?.ml_prediction || '');
  const mlLow = ml.toLowerCase();
  const isAnom = mlLow.includes('anomalous');
  const isUnavail = ml === 'Model Unavailable' || !ml;
  const isMlError = mlLow.includes('error') || mlLow.includes('failed');

  if (norm.detection_classification) {
    let cls = norm.detection_classification;
    let evalStatus = norm.evaluation_status || 'complete';
    if (cls === 'Needs Review') {
      if (rules.length > 0 || isAnom || isAuditd) {
        cls = 'Suspicious';
        if (isAuditd) evalStatus = 'rule_only_completed';
      } else {
        cls = null;
        evalStatus = 'processing_incomplete';
      }
    } else if (cls === 'Not Fully Evaluated') {
      if (isAuditd) {
        cls = 'Normal';
        evalStatus = 'rule_only_completed';
      } else if (rules.length > 0) {
        cls = 'Suspicious';
      } else {
        cls = null;
        evalStatus = 'partial_ml_unavailable';
      }
    }
    const rawSeverity = String(norm.severity || 'informational').toLowerCase();
    // Normal events with no matched rules and no anomaly flag must never inherit
    // stale supplementary PU-RF risk levels (e.g. High/Critical) as detection severity.
    const resolvedSeverity =
      String(cls || '').toLowerCase() === 'normal' && rules.length === 0 && !isAnom
        ? 'informational'
        : rawSeverity;
    return {
      classification: cls,
      source: isAuditd && (!norm.detection_source || norm.detection_source === 'none') ? 'rule_based' : (norm.detection_source || 'none'),
      reason: norm.detection_reason || '',
      severity: resolvedSeverity,
      evaluationStatus: evalStatus,
    };
  }
  if (rules.length > 0 && isAnom) {
    return {
      classification: 'Suspicious',
      source: 'both',
      reason: `Matched ${rules.length} rule(s) and flagged anomalous by ML.`,
      severity: String(rules[0]?.severity || 'medium').toLowerCase(),
      evaluationStatus: 'complete',
    };
  }
  if (rules.length > 0) {
    return {
      classification: 'Suspicious',
      source: 'rule_based',
      reason: `Matched rule: ${rules[0]?.rule_title || rules[0]?.rule_code || 'Security Rule'}.`,
      severity: String(rules[0]?.severity || 'medium').toLowerCase(),
      evaluationStatus: isAuditd || isUnavail ? 'rule_only_completed' : 'complete',
    };
  }
  if (isAnom) {
    return {
      classification: 'Suspicious',
      source: 'ml_anomaly',
      reason: 'Flagged as anomalous by compatible ML scoring.',
      severity: 'medium',
      evaluationStatus: 'complete',
    };
  }
  if (isMlError) {
    return {
      classification: null,
      source: 'none',
      reason: `Evaluation incomplete due to ML inference failure: ${ml}.`,
      severity: 'informational',
      evaluationStatus: 'ml_inference_failed',
    };
  }
  if (isAuditd && isUnavail) {
    return {
      classification: 'Normal',
      source: 'rule_based',
      reason: 'No suspicious activity was detected by the executed deterministic rules (ML model not available for linux_auditd; not proof that the event is completely safe).',
      severity: 'informational',
      evaluationStatus: 'rule_only_completed',
    };
  }
  if (isUnavail) {
    return {
      classification: null,
      source: 'none',
      reason: 'No compatible ML model is available and no applicable deterministic rules completed for this format.',
      severity: 'informational',
      evaluationStatus: 'partial_ml_unavailable',
    };
  }
  return {
    classification: 'Normal',
    source: 'none',
    reason: 'No suspicious activity was detected by the executed detection methods (not proof that the event is completely safe).',
    severity: 'informational',
    evaluationStatus: 'complete',
  };
}

/**
 * Single canonical rule shared by Overview, Analysed Logs, Security Findings,
 * Analysis History, and Incident Management so every count matches 100% identically.
 */
export function isSuspiciousEvent(ev) {
  const det = deriveEventClassification(ev);
  return String(det?.classification || '').toLowerCase() === 'suspicious';
}

const _jobStatsCache = new Map(Object.entries(_safeReadStorage(STATS_STORAGE_KEY, {})));
const _jobStatsInFlight = new Map();

function _persistStatsCache() {
  const obj = {};
  for (const [k, v] of _jobStatsCache.entries()) {
    obj[k] = v;
  }
  _safeWriteStorage(STATS_STORAGE_KEY, obj);
}

export function invalidateJobCache(jobId) {
  if (!jobId) return;
  _jobStatsCache.delete(jobId);
  _jobStatsInFlight.delete(jobId);
  _persistStatsCache();
  try {
    if (typeof window !== 'undefined') window.sessionStorage.removeItem(JOBS_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function clearLogAnalysisCache() {
  _jobStatsCache.clear();
  _jobStatsInFlight.clear();
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(STATS_STORAGE_KEY);
      window.sessionStorage.removeItem(JOBS_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

/**
 * Fetch full-logset counts + suspicious event records with in-memory caching
 * and single-flight request deduplication (prevents duplicate API calls & UI lag).
 */
export function fetchJobEventStats(jobId, { forceRefresh = false } = {}) {
  if (!jobId) {
    return Promise.resolve({
      total: 0,
      suspicious: 0,
      normal: 0,
      unprocessed: 0,
      highestSeverity: 'low',
      suspiciousEvents: [],
    });
  }
  if (!forceRefresh && _jobStatsCache.has(jobId)) {
    const cached = _jobStatsCache.get(jobId);
    if (cached && typeof cached.unprocessed === 'number' && typeof cached.highestSeverity === 'string') {
      return Promise.resolve(cached);
    }
  }
  if (!forceRefresh && _jobStatsInFlight.has(jobId)) {
    return _jobStatsInFlight.get(jobId);
  }

  const SEV_RANK = { informational: 0, low: 1, medium: 2, high: 3, critical: 4 };

  const promise = (async () => {
    let total = 0;
    let suspicious = 0;
    let normal = 0;
    let unprocessed = 0;
    let highestSeverity = 'low';
    let highestRank = -1;
    const suspiciousEvents = [];
    const seenIds = new Set();
    let page = 1;
    let totalPages = 1;
    const maxPages = 25;

    while (page <= totalPages && page <= maxPages) {
      const res = await fetchJobEvents(jobId, { page, limit: 200 });
      const items = res.items || [];
      for (const ev of items) {
        const key = ev?.id ?? `idx-${ev?.record_index ?? total}`;
        if (seenIds.has(key)) continue;
        seenIds.add(key);

        total += 1;
        const det = deriveEventClassification(ev);
        const cls = String(det?.classification || '').toLowerCase();
        if (cls === 'suspicious') {
          suspicious += 1;
          suspiciousEvents.push(ev);
          const s = String(det?.severity || 'medium').toLowerCase();
          const r = SEV_RANK[s] ?? 2;
          if (r > highestRank) {
            highestRank = r;
            highestSeverity = s === 'informational' ? 'low' : s;
          }
        } else if (cls === 'normal') {
          normal += 1;
        } else {
          unprocessed += 1;
        }
      }
      totalPages = Number(res.pagination?.total_pages || 1);
      if (items.length === 0) break;
      page += 1;
    }

    const result = {
      total,
      suspicious,
      normal,
      unprocessed,
      highestSeverity,
      suspiciousEvents,
    };
    _jobStatsCache.set(jobId, result);
    _persistStatsCache();
    return result;
  })();

  _jobStatsInFlight.set(jobId, promise);
  promise.finally(() => {
    _jobStatsInFlight.delete(jobId);
  });

  return promise;
}
