import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../apiClient.js';
import {
  fetchLogXDetectionDetail,
  fetchLogXDetectionResults,
  fetchLogXDetectionSummary,
  fetchLogXModelAnalysis,
  runLogXDetectionForJob,
} from '../logxThreatDetectionService.js';

vi.mock('../apiClient.js', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('logxThreatDetectionService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls summary and model analysis endpoints', async () => {
    apiClient.get.mockResolvedValueOnce({ data: { data: { total_alerts: 3 } } });
    const s = await fetchLogXDetectionSummary();
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/threat-detection/summary', { signal: undefined });
    expect(s.total_alerts).toBe(3);

    apiClient.get.mockResolvedValueOnce({ data: { data: { default_model: 'pu_bagging_random_forest' } } });
    const ma = await fetchLogXModelAnalysis();
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/threat-detection/analysis', { signal: undefined });
    expect(ma.default_model).toBe('pu_bagging_random_forest');
  });

  it('fetches paginated results, detail, and runs detection for a job', async () => {
    apiClient.get.mockResolvedValueOnce({
      data: { data: [{ id: 'd1', alert_id: 'cbl-alert-123' }], pagination: { page: 1, limit: 15, total: 1, total_pages: 1 } },
    });
    const res = await fetchLogXDetectionResults({ analysis_job_id: 'job-1', page: 1 });
    expect(res.items).toHaveLength(1);
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/threat-detection/results', {
      params: { analysis_job_id: 'job-1', page: 1 },
      signal: undefined,
    });

    apiClient.get.mockResolvedValueOnce({ data: { data: { id: 'd1' } } });
    const det = await fetchLogXDetectionDetail('d1');
    expect(det.id).toBe('d1');

    apiClient.post.mockResolvedValueOnce({ data: { data: { total_evaluated: 5, alerts_persisted: 2 } } });
    const runOut = await runLogXDetectionForJob('job-1');
    expect(apiClient.post).toHaveBeenCalledWith('/api/v1/threat-detection/run', {
      analysis_job_id: 'job-1',
      window_seconds: 300,
    });
    expect(runOut.alerts_persisted).toBe(2);
  });
});
