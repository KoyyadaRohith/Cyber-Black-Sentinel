import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileCode2, Loader2, Trash2, UploadCloud } from 'lucide-react';
import {
  SUPPORTED_LOG_EXTENSIONS,
  uploadLogFile,
  validateLogFileClient,
} from '../../services/logAnalysisService.js';
import { runLogXDetectionForJob } from '../../services/logxThreatDetectionService.js';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function LogUploadPanel({ onJobCompleted, compact = false }) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileExt, setFileExt] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleFileSelect = (file) => {
    setError('');
    setSuccessMsg('');
    const check = validateLogFileClient(file);
    if (!check.valid) {
      setSelectedFile(null);
      setFileExt('');
      setError(check.error);
      return;
    }
    setSelectedFile(file);
    setFileExt(check.ext);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileSelect(file);
  };

  const handleSubmit = async () => {
    if (!selectedFile || uploading) return;
    setError('');
    setSuccessMsg('');
    setUploading(true);
    setProgress(5);
    try {
      const job = await uploadLogFile(selectedFile, (pct) => setProgress(pct));
      setProgress(100);
      if (job?.processing_status === 'failed') {
        setError(job.error_message || 'Log format unsupported or failed to parse.');
      } else {
        setProgress(90);
        let detectionNote = '';
        if (job?.id) {
          try {
            const detOut = await runLogXDetectionForJob(job.id);
            if (detOut?.total_evaluated > 0) {
              detectionNote = ` Threat Detection evaluated ${detOut.total_evaluated} record(s) (${detOut.alerts_persisted} alert(s)).`;
            }
          } catch {
            detectionNote = '';
          }
        }
        setProgress(100);
        setSuccessMsg(
          `Processed '${job.original_filename}' (${job.detected_format}) — ${job.total_events} events analysed.${detectionNote}`
        );
        setSelectedFile(null);
        setFileExt('');
        if (onJobCompleted) onJobCompleted(job);
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Upload failed. Please verify the file format and backend availability.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="cbs-dash-panel flex h-full flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <UploadCloud className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
          <h3 className="text-sm font-bold text-[#0b1736] sm:text-base dark:text-white">
            Upload Security Logs
          </h3>
        </div>
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Max 25 MB
        </span>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`mt-4 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 text-center transition-all duration-200 ${
          compact || selectedFile || uploading
            ? 'min-h-[180px] py-5'
            : 'min-h-[260px] py-8'
        } ${
          dragOver
            ? 'border-[#087BFF] bg-[#EAF2FF] dark:border-[#43D9F5] dark:bg-[#087BFF]/20'
            : 'border-blue-200/90 bg-[#F5F8FF]/70 hover:border-[#087BFF]/60 dark:border-[#087BFF]/30 dark:bg-[#071329]/70'
        }`}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF2FF] text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]">
          <UploadCloud className="h-6 w-6" />
        </div>
        <p className="mt-3 text-sm font-bold text-[#0b1736] dark:text-white">
          Drag &amp; drop a log file here, or browse
        </p>
        <p className="mt-1 max-w-md text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Supported format: <strong className="text-[#0b1736] dark:text-slate-200">LOG (.log) only</strong> (max 25 MB).
        </p>

        <input
          ref={inputRef}
          type="file"
          accept={SUPPORTED_LOG_EXTENSIONS.join(',')}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileSelect(file);
            e.target.value = '';
          }}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="cbs-btn-primary mt-4 inline-flex items-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold sm:text-sm"
        >
          <span>Browse Files</span>
        </button>
      </div>

      {/* Selected File Card */}
      {selectedFile && (
        <div className="mt-4 rounded-xl border border-blue-200/80 bg-[#F5F8FF] p-3.5 dark:border-[#087BFF]/30 dark:bg-[#071329]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileCode2 className="h-5 w-5 shrink-0 text-[#0866E9] dark:text-[#43D9F5]" />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#0b1736] dark:text-white">
                  {selectedFile.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Extension: {fileExt || 'unknown'} · Size: {formatBytes(selectedFile.size)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedFile(null);
                setFileExt('');
              }}
              disabled={uploading}
              aria-label="Remove selected file"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>

          {uploading && (
            <div className="mt-3">
              <div className="flex justify-between text-[11px] font-semibold text-[#0866E9] dark:text-[#43D9F5]">
                <span>Uploading &amp; processing...</span>
                <span>{progress}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-blue-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0866E9] to-[#00B9E8] transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={uploading}
            className="cbs-btn-primary mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold sm:text-sm"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analysing Security Log...</span>
              </>
            ) : (
              <span>Submit for Analysis</span>
            )}
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
    </section>
  );
}
