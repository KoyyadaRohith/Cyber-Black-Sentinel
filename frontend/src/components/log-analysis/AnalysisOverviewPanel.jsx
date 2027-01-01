import React, { useEffect, useState } from 'react';
import { Download, FileText, Layers, Loader2 } from 'lucide-react';
import {
  fetchJobEventStats,
  generateAndDownloadJobPdf,
} from '../../services/logAnalysisService.js';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function DonutChart({ title, centerValue, centerLabel, segments }) {
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const denom = Math.max(1, total);
  const radius = 58;
  const strokeWidth = 16;
  const circ = 2 * Math.PI * radius;

  let offset = 0;
  const rendered = segments.map((seg) => {
    const len = (seg.value / denom) * circ;
    const currentOffset = offset;
    offset += len;
    return { ...seg, len, offset: currentOffset };
  });

  const pct = (val) => (total > 0 ? `${((val / total) * 100).toFixed(1)}%` : '0.0%');

  return (
    <div className="flex h-full flex-col rounded-xl border border-blue-100 bg-[#F5F8FF]/65 p-5 dark:border-[#087BFF]/25 dark:bg-[#071329]/75">
      <h4 className="mb-4 text-sm font-bold text-[#0b1736] dark:text-white">{title}</h4>

      <div className="flex flex-1 flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-6">
        <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
          <svg
            viewBox="0 0 150 150"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label={`${title} donut chart`}
          >
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              className="text-slate-200 dark:text-slate-800"
            />
            {rendered.map(
              (seg) =>
                seg.value > 0 && (
                  <circle
                    key={seg.label}
                    cx="75"
                    cy="75"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${seg.len} ${circ}`}
                    strokeDashoffset={-seg.offset}
                  />
                )
            )}
          </svg>
          <div className="pointer-events-none absolute flex flex-col items-center text-center">
            <span className="text-2xl font-extrabold text-[#0b1736] dark:text-white">
              {centerValue.toLocaleString()}
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {centerLabel}
            </span>
          </div>
        </div>

        <div className="w-full flex-1 space-y-2.5">
          {segments.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-3 rounded-xl border border-blue-100/80 bg-white/80 px-3.5 py-2 text-xs dark:border-white/10 dark:bg-[#0B1932]/80"
            >
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.dotClass}`} />
                <span className="font-semibold text-[#0b1736] dark:text-slate-200">
                  {item.label}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {pct(item.value)}
                </span>
                <span className="min-w-[2.5rem] text-right font-extrabold text-[#0b1736] dark:text-white">
                  {item.value.toLocaleString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AnalysisOverviewPanel({
  job,
  jobs = [],
  totalJobs = 0,
}) {
  const [downloadingType, setDownloadingType] = useState('');
  const [pdfFeedback, setPdfFeedback] = useState('');
  const [agg, setAgg] = useState({ totalLogs: 0, suspiciousLogs: 0, normalLogs: 0 });

  useEffect(() => {
    const sourceJobs = jobs.length > 0 ? jobs : job ? [job] : [];
    if (sourceJobs.length === 0) {
      setAgg({ totalLogs: 0, suspiciousLogs: 0, normalLogs: 0 });
      return;
    }
    let cancelled = false;
    (async () => {
      let total = 0;
      let susp = 0;
      let norm = 0;
      await Promise.all(
        sourceJobs.map(async (j) => {
          try {
            const st = await fetchJobEventStats(j.id);
            total += st.total;
            susp += st.suspicious;
            norm += st.normal;
          } catch {
            total += Number(j.total_events || 0);
          }
        })
      );
      if (!cancelled) {
        setAgg({ totalLogs: total, suspiciousLogs: susp, normalLogs: norm });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [jobs, job]);

  const handleDownloadPdf = async (reportType) => {
    if (!job?.id || downloadingType) return;
    setDownloadingType(reportType);
    setPdfFeedback('');
    try {
      await generateAndDownloadJobPdf(job.id, reportType);
      setPdfFeedback(`${reportType} generated, registered in security_reports, and downloaded.`);
    } catch (err) {
      setPdfFeedback(err?.response?.data?.message || err?.message || `Failed to export ${reportType}.`);
    } finally {
      setDownloadingType('');
    }
  };

  const effectiveLogsets = totalJobs || jobs.length || (job ? 1 : 0);

  if (!job && jobs.length === 0) {
    return (
      <section className="cbs-dash-panel flex h-full flex-col items-center justify-center p-8 text-center">
        <Layers className="h-10 w-10 text-[#0866E9]/60 dark:text-[#43D9F5]/60" />
        <h3 className="mt-3 text-base font-bold text-[#0b1736] dark:text-white">
          No Analysis Job Selected
        </h3>
        <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
          Upload a supported <strong>.log</strong> file or select a previous job from Analysis History to inspect metrics and generate PDF reports.
        </p>
      </section>
    );
  }

  const { totalLogs, normalLogs, suspiciousLogs } = agg;

  return (
    <section className="cbs-dash-panel flex h-full flex-col gap-5 p-5">
      {/* Header + Optional PDF Exports for Active Logset */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#0b1736] sm:text-base dark:text-white">
            Log Analysis Overview
          </h3>
          {job && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Latest Logset:{' '}
              <span className="font-semibold text-[#0b1736] dark:text-slate-200">
                {job.original_filename}
              </span>{' '}
              · Format: <span className="font-semibold">{job.detected_format}</span> ·{' '}
              {formatBytes(job.file_size)}
            </p>
          )}
        </div>

        {job && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleDownloadPdf('Log Analysis Summary PDF')}
              disabled={Boolean(downloadingType)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-1.5 text-xs font-semibold text-[#0866E9] transition hover:border-[#087BFF] hover:bg-[#EAF2FF] disabled:opacity-60 dark:border-[#087BFF]/35 dark:bg-[#071329] dark:text-[#43D9F5]"
            >
              {downloadingType === 'Log Analysis Summary PDF' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>Summary PDF</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadPdf('Complete Analysed Logs PDF')}
              disabled={Boolean(downloadingType)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-1.5 text-xs font-semibold text-[#0866E9] transition hover:border-[#087BFF] hover:bg-[#EAF2FF] disabled:opacity-60 dark:border-[#087BFF]/35 dark:bg-[#071329] dark:text-[#43D9F5]"
            >
              {downloadingType === 'Complete Analysed Logs PDF' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              <span>Complete Logs PDF</span>
            </button>
          </div>
        )}
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-blue-200/80 bg-blue-50/75 p-4 dark:border-[#087BFF]/35 dark:bg-[#0B1F3F]/80">
          <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Total Logsets
          </p>
          <p className="mt-1 text-2xl font-extrabold text-[#0b1736] dark:text-white">
            {effectiveLogsets.toLocaleString()}
          </p>
        </div>

        <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/75 p-4 dark:border-indigo-500/35 dark:bg-[#19163B]/80">
          <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Total Logs
          </p>
          <p className="mt-1 text-2xl font-extrabold text-[#0b1736] dark:text-white">
            {totalLogs.toLocaleString()}
          </p>
        </div>

        <div className="rounded-xl border border-red-200/80 bg-red-50/75 p-4 dark:border-red-500/35 dark:bg-[#2A121C]/80">
          <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Suspicious Logs
          </p>
          <p className="mt-1 text-2xl font-extrabold text-red-600 dark:text-red-400">
            {suspiciousLogs.toLocaleString()}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/75 p-4 dark:border-emerald-500/35 dark:bg-[#0B2923]/80">
          <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Normal Logs
          </p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">
            {normalLogs.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Exactly Two Equal-Size Side-by-Side Donut Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DonutChart
          title="Log Detection Distribution"
          centerValue={totalLogs}
          centerLabel="Total logs"
          segments={[
            { label: 'Suspicious Logs', value: suspiciousLogs, color: '#EF4444', dotClass: 'bg-red-500' },
            { label: 'Normal Logs', value: normalLogs, color: '#10B981', dotClass: 'bg-emerald-500' },
          ]}
        />

        <DonutChart
          title="Detection Severity Distribution"
          centerValue={totalLogs}
          centerLabel="Total logs"
          segments={[
            { label: 'High (Suspicious)', value: suspiciousLogs, color: '#F97316', dotClass: 'bg-orange-500' },
            { label: 'Low (Normal)', value: normalLogs, color: '#087BFF', dotClass: 'bg-[#087BFF]' },
          ]}
        />
      </div>

      {pdfFeedback && (
        <p className="text-xs font-semibold text-[#0866E9] dark:text-[#43D9F5]">{pdfFeedback}</p>
      )}
    </section>
  );
}
