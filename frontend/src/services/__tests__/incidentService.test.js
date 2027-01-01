import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../apiClient.js';
import {
  STATUS_TRANSITIONS,
  clearIncidentDraft,
  formatIncidentStatusLabel,
  formatSourceModuleLabel,
  generateAndDownloadIncidentPdf,
  readIncidentDraft,
  stageIncidentDraft,
  validateIncidentForm,
} from '../incidentService.js';

vi.mock('../apiClient.js', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('incidentService', () => {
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

  it('validates incident form fields and rejects invalid enums or empty text', () => {
    expect(
      validateIncidentForm({
        title: 'Suspicious PowerShell',
        description: 'Encoded command observed.',
        severity: 'high',
        source_module: 'log_analysis',
      }).valid
    ).toBe(true);

    const bad = validateIncidentForm({
      title: '   ',
      description: '',
      severity: 'extreme',
      status: 'unknown_status',
      source_module: 'unknown_mod',
      analysis_job_id: '',
      requireLogset: true,
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.title).toBeDefined();
    expect(bad.errors.description).toBeDefined();
    expect(bad.errors.severity).toBeDefined();
    expect(bad.errors.status).toBeDefined();
    expect(bad.errors.source_module).toBeDefined();
    expect(bad.errors.analysis_job_id).toBeDefined();
  });

  it('exposes approved status transitions and friendly source labels', () => {
    expect(STATUS_TRANSITIONS.open).toEqual(['investigating', 'resolved']);
    expect(STATUS_TRANSITIONS.resolved).toEqual(['investigating']);
    expect(formatSourceModuleLabel('log_analysis')).toBe('Log Analysis');
    expect(formatSourceModuleLabel('decode')).toBe('Decode');
    expect(formatIncidentStatusLabel('open')).toBe('Open');
    expect(formatIncidentStatusLabel('investigating')).toBe('In Progress');
    expect(formatIncidentStatusLabel('resolved')).toBe('Completed');
  });

  it('stages, reads, and clears incident handoff drafts', () => {
    stageIncidentDraft({ title: 'Staged Incident', source_module: 'decode' });
    expect(readIncidentDraft().title).toBe('Staged Incident');
    clearIncidentDraft();
    expect(readIncidentDraft()).toBeNull();
  });

  it('generates and downloads an incident summary PDF', async () => {
    apiClient.post.mockResolvedValueOnce({
      data: { data: { id: 'rep-inc-1', report_name: 'Incident Summary - CBS-000001' } },
    });
    apiClient.get.mockResolvedValueOnce({
      data: new Uint8Array([37, 80, 68, 70]),
    });

    globalThis.URL.createObjectURL = vi.fn(() => 'blob:inc-pdf');
    globalThis.URL.revokeObjectURL = vi.fn();
    const anchor = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    globalThis.document = {
      createElement: vi.fn(() => anchor),
      body: { appendChild: vi.fn() },
    };

    const rep = await generateAndDownloadIncidentPdf('inc-1');
    expect(rep.id).toBe('rep-inc-1');
    expect(apiClient.post).toHaveBeenCalledWith('/api/v1/incidents/inc-1/pdf');
    expect(anchor.click).toHaveBeenCalledTimes(1);
  });
});
