import React, { useRef, useState } from 'react';
import { CheckSquare, Layers, Loader2, UploadCloud } from 'lucide-react';
import {
  consolidateReports,
  formatCategoryLabel,
  validatePdfFileClient,
} from '../../services/reportsService.js';

export default function ConsolidatedSummaryBuilder({
  registeredReports = [],
  onConsolidated,
}) {
  const fileRef = useRef(null);
  const [selectedReportIds, setSelectedReportIds] = useState([]);
  const [extraFiles, setExtraFiles] = useState([]);
  const [includeStoredRecords, setIncludeStoredRecords] = useState(true);
  const [reportName, setReportName] = useState('Consolidated Security Summary');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [lastResult, setLastResult] = useState(null);

  const toggleReport = (id) => {
    setSelectedReportIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAddFiles = (fileList) => {
    setError('');
    const valid = [];
    for (const f of Array.from(fileList || [])) {
      const check = validatePdfFileClient(f);
      if (!check.valid) {
        setError(check.error);
      } else {
        valid.push(f);
      }
    }
    if (valid.length > 0) setExtraFiles((prev) => [...prev, ...valid]);
  };

  const handleConsolidate = async () => {
    setError('');
    setSubmitting(true);
    try {
      const res = await consolidateReports({
        files: extraFiles,
        source_report_ids: selectedReportIds,
        from_stored_records: includeStoredRecords,
        report_name: reportName.trim() || 'Consolidated Security Summary',
      });
      setLastResult(res);
      setExtraFiles([]);
      await onConsolidated?.(res);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to generate consolidated summary.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="cbs-dash-panel space-y-5 rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold text-[#0b1736] dark:text-white">
          <Layers className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
          <span>Consolidated PDF Summary Builder</span>
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Combine multiple registered reports, uploaded PDFs, and stored SOC records into one deterministic, evidence-based summary with source traceability.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Select Registered Reports */}
        <div className="rounded-xl border border-blue-100 bg-[#F5F8FF]/70 p-4 dark:border-[#087BFF]/20 dark:bg-[#0B1932]/70">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            1. Select Registered Source Reports ({selectedReportIds.length})
          </h3>
          {registeredReports.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              No registered reports available yet.
            </p>
          ) : (
            <div className="mt-2.5 max-h-52 space-y-1.5 overflow-y-auto pr-1 text-xs">
              {registeredReports.map((rep) => {
                const checked = selectedReportIds.includes(rep.id);
                return (
                  <label
                    key={rep.id}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 transition ${
                      checked
                        ? 'border-[#087BFF] bg-[#EAF2FF] dark:border-[#43D9F5] dark:bg-[#087BFF]/20'
                        : 'border-blue-100 bg-white dark:border-[#087BFF]/20 dark:bg-[#071329]'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleReport(rep.id)}
                        className="h-3.5 w-3.5 rounded"
                      />
                      <span className="truncate font-medium text-[#0b1736] dark:text-white">
                        {rep.report_name}
                      </span>
                    </span>
                    <span className="ml-2 shrink-0 text-[10px] font-semibold text-[#0866E9] dark:text-[#43D9F5]">
                      {formatCategoryLabel(rep.report_category)}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Additional PDFs & Options */}
        <div className="space-y-3 rounded-xl border border-blue-100 bg-[#F5F8FF]/70 p-4 text-xs dark:border-[#087BFF]/20 dark:bg-[#0B1932]/70">
          <h3 className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            2. Consolidation Options &amp; Extra PDFs
          </h3>
          <div>
            <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
              Consolidated Report Name
            </label>
            <input
              type="text"
              value={reportName}
              onChange={(e) => setReportName(e.target.value)}
              className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-[#0b1736] outline-none dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 font-medium text-[#0b1736] dark:text-slate-200">
            <input
              type="checkbox"
              checked={includeStoredRecords}
              onChange={(e) => setIncludeStoredRecords(e.target.checked)}
              className="h-3.5 w-3.5 rounded"
            />
            <span>Include stored Log Analysis, Threat Detection, and Incident records</span>
          </label>

          <div>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => handleAddFiles(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-2 font-semibold text-[#0866E9] dark:border-[#087BFF]/35 dark:bg-[#071329] dark:text-[#43D9F5]"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              <span>Attach Additional PDFs ({extraFiles.length})</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={submitting || (selectedReportIds.length === 0 && extraFiles.length === 0 && !includeStoredRecords)}
          onClick={handleConsolidate}
          className="cbs-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-50"
        >
          {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckSquare className="h-3.5 w-3.5" />}
          <span>{submitting ? 'Consolidating...' : 'Generate Consolidated Summary PDF'}</span>
        </button>
      </div>

      {lastResult?.sections && (
        <div className="rounded-xl border border-blue-200 bg-[#EAF2FF]/60 p-4 text-xs dark:border-[#087BFF]/30 dark:bg-[#087BFF]/15">
          <p className="font-bold text-[#0866E9] dark:text-[#43D9F5]">
            Consolidated Report Registered: {lastResult.report?.report_name}
          </p>
          <p className="mt-1 text-slate-600 dark:text-slate-300">
            Sections compiled: {lastResult.sections.length} · Extracted PDFs: {lastResult.extracted_documents?.length || 0}
          </p>
        </div>
      )}
    </section>
  );
}
