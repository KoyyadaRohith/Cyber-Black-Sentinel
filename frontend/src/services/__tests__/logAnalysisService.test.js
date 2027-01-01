import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../apiClient.js';
import {
  MAX_LOG_FILE_BYTES,
  generateAndDownloadJobPdf,
  stageIndicatorsForThreatDetection,
  validateLogFileClient,
} from '../logAnalysisService.js';

vi.mock('../apiClient.js', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('logAnalysisService', () => {
  let store;

  beforeEach(() => {
    vi.clearAllMocks();
    store = {};
    globalThis.window = {
      sessionStorage: {
        getItem: (k) => (k in store ? store[k] : null),
        setItem: (k, v) => {
          store[k] = String(v);
        },
        clear: () => {
          store = {};
        },
      },
    };
  });

  afterEach(() => {
    delete globalThis.window;
    delete globalThis.document;
  });

  it('validates supported extensions, non-empty size, and 25 MB limit', () => {
    expect(validateLogFileClient(null).valid).toBe(false);
    expect(validateLogFileClient({ name: 'malware.exe', size: 120 }).valid).toBe(false);
    for (const name of ['events.csv', 'events.json', 'events.jsonl', 'events.txt']) {
      const check = validateLogFileClient({ name, size: 256 });
      expect(check.valid).toBe(false);
      expect(check.error).toContain('Only .log files are supported.');
    }
    expect(validateLogFileClient({ name: 'empty.log', size: 0 }).valid).toBe(false);
    expect(
      validateLogFileClient({ name: 'huge.log', size: MAX_LOG_FILE_BYTES + 1 }).valid
    ).toBe(false);

    const ok = validateLogFileClient({ name: 'security_events.log', size: 2048 });
    expect(ok).toEqual({ valid: true, ext: '.log' });
  });

  it('stages selected indicators into sessionStorage for Threat Detection handoff', () => {
    const payload = {
      jobId: 'job-123',
      filename: 'win.jsonl',
      indicators: [{ type: 'ip', value: '192.168.1.50' }],
    };
    const record = stageIndicatorsForThreatDetection(payload);
    expect(record.source_module).toBe('log_analysis');
    expect(record.jobId).toBe('job-123');

    const stored = JSON.parse(globalThis.window.sessionStorage.getItem('cbs_threat_handoff_iocs'));
    expect(stored.indicators).toHaveLength(1);
    expect(stored.indicators[0].value).toBe('192.168.1.50');
  });

  it('registers and downloads a job PDF report via apiClient', async () => {
    apiClient.post.mockResolvedValueOnce({
      data: {
        data: {
          id: 'rep-001',
          report_name: 'Log Analysis Summary PDF - win.jsonl',
        },
      },
    });
    apiClient.get.mockResolvedValueOnce({
      data: new Uint8Array([37, 80, 68, 70]),
    });

    const createObjectURL = vi.fn(() => 'blob:mock-pdf');
    const revokeObjectURL = vi.fn();
    globalThis.URL.createObjectURL = createObjectURL;
    globalThis.URL.revokeObjectURL = revokeObjectURL;

    const anchorMock = {
      href: '',
      download: '',
      click: vi.fn(),
      remove: vi.fn(),
    };
    globalThis.document = {
      createElement: vi.fn(() => anchorMock),
      body: { appendChild: vi.fn() },
    };

    const report = await generateAndDownloadJobPdf('job-123', 'Log Analysis Summary PDF', {
      severity: 'high',
    });

    expect(apiClient.post).toHaveBeenCalledWith('/api/v1/log-analysis/jobs/job-123/pdf', {
      report_type: 'Log Analysis Summary PDF',
      filters: { severity: 'high' },
    });
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/reports/rep-001/download', {
      responseType: 'blob',
    });
    expect(report.id).toBe('rep-001');
    expect(anchorMock.click).toHaveBeenCalledTimes(1);
    expect(anchorMock.remove).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-pdf');
  });
});
