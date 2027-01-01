import React, { useRef, useState } from 'react';
import { CheckCircle2, FileText, Loader2, ShieldAlert, Trash2, UploadCloud } from 'lucide-react';
import {
  REPORT_CATEGORIES,
  formatFileSize,
  uploadPdfReport,
  validatePdfFileClient,
} from '../../services/reportsService.js';

export default function PdfUploadWorkspace({ onUploadComplete }) {
  const inputRef = useRef(null);
  const [queuedFiles, setQueuedFiles] = useState([]);
  const [category, setCategory] = useState('custom');
  const [uploading, setUploading] = useState(false);
  const [progressMap, setProgressMap] = useState({});
  const [results, setResults] = useState([]);
  const [error, setError] = useState('');

  const addFiles = (fileList) => {
    setError('');
    const incoming = Array.from(fileList || []);
    const valid = [];
    const errors = [];
    for (const f of incoming) {
      const check = validatePdfFileClient(f);
      if (!check.valid) {
        errors.push(check.error);
      } else if (!queuedFiles.some((q) => q.name === f.name && q.size === f.size)) {
        valid.push(f);
      }
    }
    if (errors.length > 0) setError(errors.join(' '));
    if (valid.length > 0) setQueuedFiles((prev) => [...prev, ...valid]);
  };

  const handleUploadAll = async () => {
    if (queuedFiles.length === 0) return;
    setUploading(true);
    setError('');
    const uploadedOutcomes = [];

    for (const file of queuedFiles) {
      try {
        const rep = await uploadPdfReport(file, category, (pct) => {
          setProgressMap((prev) => ({ ...prev, [file.name]: pct }));
        });
        uploadedOutcomes.push({
          filename: file.name,
          ok: true,
          duplicate: Boolean(rep.duplicate_detected),
          status: rep.report_status,
        });
      } catch (err) {
        uploadedOutcomes.push({
          filename: file.name,
          ok: false,
          message: err?.response?.data?.message || 'Upload failed.',
        });
      }
    }

    setResults(uploadedOutcomes);
    setQueuedFiles([]);
    setUploading(false);
    await onUploadComplete?.();
  };

  return (
    <section className="cbs-dash-panel space-y-5 rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#0b1736] dark:text-white">
            <UploadCloud className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
            <span>Multiple PDF Upload</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Upload one or more PDFs into private user-scoped storage (security-reports). Validated for PDF signature and SHA-256 deduplication.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="upload-cat" className="font-medium text-slate-600 dark:text-slate-300">
            Category:
          </label>
          <select
            id="upload-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-1.5 text-[#0b1736] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
          >
            {REPORT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          addFiles(e.dataTransfer.files);
        }}
        className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-300/80 bg-[#F5F8FF]/70 p-6 text-center dark:border-[#087BFF]/35 dark:bg-[#0B1932]/60"
      >
        <UploadCloud className="h-9 w-9 text-[#0866E9] dark:text-[#43D9F5]" />
        <p className="mt-2 text-sm font-bold text-[#0b1736] dark:text-white">
          Drag &amp; drop PDF reports here
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Multiple .pdf files supported (max 25 MB each). Files are stored privately and never executed.
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="cbs-btn-primary mt-3 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
        >
          <span>Browse PDFs</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {queuedFiles.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0b1736] dark:text-white">
              Selected Documents ({queuedFiles.length})
            </span>
            <button
              type="button"
              disabled={uploading}
              onClick={handleUploadAll}
              className="cbs-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
            >
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
              <span>{uploading ? 'Uploading...' : `Upload ${queuedFiles.length} PDF(s)`}</span>
            </button>
          </div>

          <ul className="space-y-2">
            {queuedFiles.map((f) => (
              <li
                key={`${f.name}-${f.size}`}
                className="flex items-center justify-between rounded-xl border border-blue-100 bg-[#F5F8FF] px-3 py-2 text-xs dark:border-[#087BFF]/20 dark:bg-[#0B1932]"
              >
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
                  <span className="font-semibold text-[#0b1736] dark:text-white">{f.name}</span>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    ({formatFileSize(f.size)})
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {progressMap[f.name] !== undefined && (
                    <span className="font-mono text-[11px] text-[#0866E9] dark:text-[#43D9F5]">
                      {progressMap[f.name]}%
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => setQueuedFiles((prev) => prev.filter((q) => q !== f))}
                    className="text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {results.length > 0 && (
        <ul className="space-y-1.5 text-xs">
          {results.map((r) => (
            <li
              key={r.filename}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
                r.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : 'border-red-200 bg-red-50 text-red-800 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-200'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>
                <strong>{r.filename}:</strong>{' '}
                {r.ok
                  ? r.duplicate
                    ? 'Duplicate SHA-256 content detected — reused existing registered report.'
                    : `Uploaded & registered (status: ${r.status}).`
                  : r.message}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
