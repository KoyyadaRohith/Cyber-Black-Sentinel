import apiClient from './apiClient.js';

const THREAT_HANDOFF_STORAGE_KEY = 'cbs_threat_handoff_iocs';

export async function fetchDetectionOverview() {
  const { data } = await apiClient.get('/api/v1/threat-detections/overview');
  return data?.data ?? data;
}

export async function fetchDetectionLogsets() {
  const { data } = await apiClient.get('/api/v1/threat-detections/logsets');
  return data?.data ?? [];
}

export async function fetchDetectionCaseDetail(caseId) {
  const { data } = await apiClient.get(`/api/v1/threat-detections/cases/${caseId}`);
  return data?.data ?? data;
}

export async function fetchDetectionQueue(params = {}) {
  const { data } = await apiClient.get('/api/v1/threat-detections', { params });
  return {
    items: data?.data ?? [],
    pagination: data?.pagination ?? { page: 1, limit: 20, total: 0, total_pages: 1 },
  };
}

export async function fetchDetectionDetail(detectionId) {
  const { data } = await apiClient.get(`/api/v1/threat-detections/${detectionId}`);
  return data?.data ?? data;
}

export function stageDetectionIocsForThreatIntel({ detectionId, logsetId, logsetName, indicators }) {
  const payload = {
    staged_at: new Date().toISOString(),
    source_module: 'threat_detection',
    source_detection_id: detectionId,
    analysis_job_id: logsetId,
    filename: logsetName,
    indicators,
  };
  try {
    window.sessionStorage.setItem(THREAT_HANDOFF_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
  return payload;
}

export async function createIncidentFromDetection(payload) {
  const { data } = await apiClient.post('/api/v1/incidents', payload);
  return data?.data ?? data;
}
