import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../apiClient.js';
import {
  MAX_PDF_UPLOAD_BYTES,
  downloadReportFile,
  fetchReportBlobUrl,
  formatCategoryLabel,
  formatFileSize,
  validatePdfFileClient,
} from '../reportsService.js';

vi.mock('../apiClient.js', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('reportsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    delete globalThis.document;
  });

  it('validates PDF extensions, non-empty size, and 25 MB limit', () => {
    expect(validatePdfFileClient(null).valid).toBe(false);
    expect(validatePdfFileClient({ name: 'notes.txt', size: 100 }).valid).toBe(false);
    expect(validatePdfFileClient({ name: 'empty.pdf', size: 0 }).valid).toBe(false);
    expect(
      validatePdfFileClient({ name: 'huge.pdf', size: MAX_PDF_UPLOAD_BYTES + 1 }).valid
    ).toBe(false);
    expect(validatePdfFileClient({ name: 'summary.pdf', size: 1024 }).valid).toBe(true);
  });

  it('formats categories and file sizes cleanly', () => {
    expect(formatCategoryLabel('consolidated_summary')).toBe('Consolidated Summary');
    expect(formatCategoryLabel('incident_management')).toBe('Incident Management');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
  });

  it('creates authenticated inline preview blob URL and downloads reports', async () => {
    apiClient.get.mockResolvedValue({ data: new Uint8Array([37, 80, 68, 70]) });
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:rep-pdf');
    globalThis.URL.revokeObjectURL = vi.fn();

    const url = await fetchReportBlobUrl('rep-1');
    expect(url).toBe('blob:rep-pdf');
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/reports/rep-1/download?inline=1', {
      responseType: 'blob',
    });

    const anchor = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    globalThis.document = {
      createElement: vi.fn(() => anchor),
      body: { appendChild: vi.fn() },
    };
    await downloadReportFile('rep-1', 'SOC Summary');
    expect(anchor.click).toHaveBeenCalledTimes(1);
    expect(globalThis.URL.revokeObjectURL).toHaveBeenCalledWith('blob:rep-pdf');
  });
});
