import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../apiClient.js';
import {
  clearStagedHandoffIocs,
  generateAndDownloadThreatPdf,
  readStagedHandoffIocs,
  validateIndicatorClient,
} from '../threatDetectionService.js';

vi.mock('../apiClient.js', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('threatDetectionService', () => {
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
        removeItem: (k) => {
          delete store[k];
        },
      },
    };
  });

  afterEach(() => {
    delete globalThis.window;
    delete globalThis.document;
  });

  it('validates IPv4, IPv6, Domain, URL, MD5, SHA-1, SHA-256 and rejects invalid values', () => {
    expect(validateIndicatorClient('185.220.101.32', 'ip').valid).toBe(true);
    expect(validateIndicatorClient('2001:4860:4860::8888', 'ip').valid).toBe(true);
    expect(validateIndicatorClient('Example.COM', 'domain')).toEqual({
      valid: true,
      type: 'domain',
      normalized: 'example.com',
      error: '',
    });
    expect(validateIndicatorClient('https://example.com/login', 'url').valid).toBe(true);
    expect(validateIndicatorClient('d41d8cd98f00b204e9800998ecf8427e', 'hash').valid).toBe(true);
    expect(validateIndicatorClient('da39a3ee5e6b4b0d3255bfef95601890afd80709', 'hash').valid).toBe(true);
    expect(
      validateIndicatorClient(
        'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        'hash'
      ).valid
    ).toBe(true);

    expect(validateIndicatorClient('not_an_ioc', 'ip').valid).toBe(false);
    expect(validateIndicatorClient('example.com', 'ip').valid).toBe(false);
  });

  it('reads and clears staged Log Analysis handoff IOCs', () => {
    store.cbs_threat_handoff_iocs = JSON.stringify({
      jobId: 'job-99',
      indicators: [{ type: 'ip', value: '8.8.8.8' }],
    });
    expect(readStagedHandoffIocs().jobId).toBe('job-99');
    clearStagedHandoffIocs();
    expect(readStagedHandoffIocs()).toBeNull();
  });

  it('generates and downloads a Threat Detection PDF report', async () => {
    apiClient.post.mockResolvedValueOnce({
      data: { data: { id: 'rep-td-1', report_name: 'Combined Three-Tool PDF' } },
    });
    apiClient.get.mockResolvedValueOnce({
      data: new Uint8Array([37, 80, 68, 70]),
    });

    globalThis.URL.createObjectURL = vi.fn(() => 'blob:td-pdf');
    globalThis.URL.revokeObjectURL = vi.fn();
    const anchor = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    globalThis.document = {
      createElement: vi.fn(() => anchor),
      body: { appendChild: vi.fn() },
    };

    const rep = await generateAndDownloadThreatPdf('inv-1', 'Combined Three-Tool PDF');
    expect(rep.id).toBe('rep-td-1');
    expect(apiClient.post).toHaveBeenCalledWith('/api/v1/threat-investigations/inv-1/pdf', {
      report_type: 'Combined Three-Tool PDF',
    });
    expect(anchor.click).toHaveBeenCalledTimes(1);
  });
});
