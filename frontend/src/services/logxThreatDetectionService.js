import apiClient from './apiClient.js';

export async function fetchLogXDetectionSummary({ signal } = {}) {
  const { data } = await apiClient.get('/api/v1/threat-detection/summary', { signal });
  return data?.data ?? data;
}

export async function fetchLogXModelAnalysis({ signal } = {}) {
  const { data } = await apiClient.get('/api/v1/threat-detection/analysis', { signal });
  return data?.data ?? data;
}

export async function fetchLogXDetectionResults(params = {}, { signal } = {}) {
  const { data } = await apiClient.get('/api/v1/threat-detection/results', {
    params,
    signal,
  });
  return {
    items: data?.data ?? [],
    pagination: data?.pagination ?? { page: 1, limit: 15, total: 0, total_pages: 1 },
  };
}

export async function fetchLogXDetectionDetail(detectionId, { signal } = {}) {
  const { data } = await apiClient.get(`/api/v1/threat-detection/results/${detectionId}`, {
    signal,
  });
  return data?.data ?? data;
}

export async function runLogXDetectionForJob(analysisJobId, { windowSeconds = 300 } = {}) {
  const { data } = await apiClient.post('/api/v1/threat-detection/run', {
    analysis_job_id: analysisJobId,
    window_seconds: windowSeconds,
  });
  return data?.data ?? data;
}
