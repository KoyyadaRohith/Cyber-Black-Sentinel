import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Eye,
  FileText,
  Loader2,
  Trash2,
} from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout.jsx';
import PdfPreviewModal from '../components/reports/PdfPreviewModal.jsx';
import {
  deleteReport,
  downloadReportFile,
  fetchReportBlobUrl,
  fetchReportDetail,
  fetchReportSources,
  formatFileSize,
} from '../services/reportsService.js';

const SEV_PILL = {
  critical: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  high: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  low: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  informational: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
};

const CLS_PILL = {
  suspicious: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  normal: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
};

function parseLegacyEventLines(lines) {
  if (!Array.isArray(lines) || lines.length === 0) return null;
  const rows = [];
  for (let i = 0; i < lines.length; i += 1) {
    const s = String(lines[i] || '');
    const m = s.match(
      /^\[([^|\]]+)\|\s*([^\]]+)\]\s*([^|]+)\|\s*Logset:\s*[^|]*\|\s*Event:\s*([^|]+)\|\s*Src:\s*([^\s]+)\s*->\s*Dst:\s*([^|]+)\|\s*User:\s*([^|]+)/i
    );
    if (!m) return null;
    const cls = m[1].trim();
    const rawSev = m[2].trim().toLowerCase();
    rows.push([
      i + 1,
      m[3].trim(),
      m[5].trim(),
      m[6].trim(),
      m[7].trim(),
      m[4].trim(),
      cls,
      cls.toLowerCase() === 'normal'
        ? 'Low'
        : rawSev === 'critical'
          ? 'Critical'
          : rawSev === 'high'
            ? 'High'
            : rawSev === 'medium'
              ? 'Medium'
              : 'Low',
    ]);
  }
  return {
    headers: ['#', 'Timestamp', 'Source IP', 'Destination IP', 'User', 'Event', 'Status', 'Severity'],
    rows,
  };
}

export default function ReportDetailPage() {
  const { reportId } = useParams();
  const navigate = useNavigate();
  const [report, setReport] = useState(null);
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rep, src] = await Promise.all([
        fetchReportDetail(reportId),
        fetchReportSources(reportId).catch(() => []),
      ]);
      setReport(rep);
      setSources(src || []);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Unable to load report details.');
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    load();
  }, [load]);

  const handlePreview = async () => {
    if (!report) return;
    setPreviewOpen(true);
    setPreviewUrl('');
    try {
      const url = await fetchReportBlobUrl(report.id);
      setPreviewUrl(url);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load PDF preview.');
      setPreviewOpen(false);
    }
  };

  const handleClosePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setPreviewOpen(false);
  };

  const handleDownload = async () => {
    if (!report) return;
    const baseName = `${report.report_name || 'report'}_${String(report.id || '').slice(0, 8)}`;
    await downloadReportFile(report.id, baseName);
  };

  const handleDelete = async () => {
    if (!report) return;
    setDeleting(true);
    try {
      await deleteReport(report.id);
      navigate('/reports');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to delete report.');
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const meta = report?.metadata || {};
  const counts = meta.matching_counts || report?.summary?.matching_counts || {};
  const filters = meta.filters || {};
  const sections = Array.isArray(meta.sections_snapshot) ? meta.sections_snapshot : [];

  return (
    <DashboardLayout activeModuleId="automation-reports">
      <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/reports')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#087BFF] hover:text-[#0866E9] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Documentation</span>
          </button>

          {report && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePreview}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0866E9] hover:border-[#087BFF] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-[#43D9F5]"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Preview PDF</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="cbs-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </button>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-500/35 dark:bg-red-950/30 dark:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-blue-100 bg-white p-12 text-xs text-slate-500 dark:border-[#087BFF]/25 dark:bg-[#071329]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            <span>Loading report snapshot...</span>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        ) : report ? (
          <>
            <section className="rounded-2xl border border-blue-200/80 bg-white p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]">
              <div className="flex items-start gap-3">
                <FileText className="mt-0.5 h-5 w-5 text-[#0866E9] dark:text-[#43D9F5]" />
                <div>
                  <h1 className="text-xl font-extrabold text-[#0b1736] dark:text-white">
                    {report.report_name}
                  </h1>
                  <p className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    Report ID: {report.id} · Generated: {meta.generated_at_utc || report.created_at} · Size: {formatFileSize(report.file_size)}
                  </p>
                  {meta.description && (
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{meta.description}</p>
                  )}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ['Total Records', counts.total ?? 0],
                  ['Analysed Logs', counts.analysed_logs ?? 0],
                  ['Security Findings', counts.security_findings ?? 0],
                  ['Incidents', counts.incident_management ?? 0],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-3 dark:border-[#087BFF]/20 dark:bg-[#0B1932]"
                  >
                    <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">{label}</p>
                    <p className="mt-1 text-lg font-extrabold text-[#0b1736] dark:text-white">{val}</p>
                  </div>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-3.5 dark:border-[#087BFF]/20 dark:bg-[#0B1932]">
                  <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">Original Sources</p>
                  <p className="mt-1 font-semibold text-[#0b1736] dark:text-white">
                    {(meta.readable_sources || [report.source_module]).join(', ')}
                  </p>
                  {sources.length > 0 && (
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {sources.length} linked source reference(s)
                    </p>
                  )}
                </div>
                <div className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-3.5 dark:border-[#087BFF]/20 dark:bg-[#0B1932]">
                  <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">Applied Filters</p>
                  <p className="mt-1 text-[11px] text-slate-700 dark:text-slate-200">
                    Date: {filters.date_from || 'All'} to {filters.date_to || 'All'} · Class: {filters.classification || 'All'} · Severities: {(filters.severities || []).join(', ') || 'All'}
                  </p>
                </div>
              </div>
            </section>

            {sections.length > 0 && (
              <div className="space-y-3">
                {sections.map((sec, idx) => {
                  const isLogSec = String(sec.heading || '').startsWith('Detailed Analysed Log Records');
                  const tableData =
                    sec.table && Array.isArray(sec.table.headers) && Array.isArray(sec.table.rows)
                      ? sec.table
                      : isLogSec
                        ? parseLegacyEventLines(sec.body)
                        : null;
                  return (
                    <section
                      key={`${sec.heading}-${idx}`}
                      className="rounded-2xl border border-blue-100 bg-white p-5 text-xs shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]"
                    >
                      <h2 className="text-sm font-bold text-[#0b1736] dark:text-white">{sec.heading}</h2>
                      {tableData ? (
                        <div className="mt-3 overflow-x-auto rounded-xl border border-blue-100 dark:border-[#087BFF]/20">
                          <table className="w-full min-w-[860px] text-left text-xs">
                            <thead>
                              <tr className="border-b border-blue-100 bg-[#F4F8FF] text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:border-[#087BFF]/20 dark:bg-[#0B1932] dark:text-slate-400">
                                {tableData.headers.map((h) => (
                                  <th key={h} className="whitespace-nowrap px-3 py-2.5">
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                              {tableData.rows.map((row, ri) => (
                                <tr key={ri} className="hover:bg-[#F5F8FF]/80 dark:hover:bg-white/5">
                                  {row.map((cell, ci) => {
                                    const hdr = String(tableData.headers[ci] || '').toLowerCase();
                                    const val = String(cell ?? '—');
                                    const low = val.toLowerCase();
                                    if (hdr === 'status') {
                                      return (
                                        <td key={ci} className="whitespace-nowrap px-3 py-2.5">
                                          <span
                                            className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                              CLS_PILL[low] || 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                            }`}
                                          >
                                            {val}
                                          </span>
                                        </td>
                                      );
                                    }
                                    if (hdr === 'severity') {
                                      return (
                                        <td key={ci} className="whitespace-nowrap px-3 py-2.5">
                                          <span
                                            className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                              SEV_PILL[low] || SEV_PILL.low
                                            }`}
                                          >
                                            {val}
                                          </span>
                                        </td>
                                      );
                                    }
                                    const isMono = hdr === 'source ip' || hdr === 'destination ip' || hdr === '#';
                                    return (
                                      <td
                                        key={ci}
                                        className={`px-3 py-2.5 ${
                                          isMono ? 'font-mono text-[11px] whitespace-nowrap' : ''
                                        } ${
                                          hdr === 'timestamp' ? 'whitespace-nowrap' : ''
                                        } text-slate-700 dark:text-slate-200`}
                                      >
                                        {val}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : Array.isArray(sec.body) ? (
                        <ul className="mt-2.5 space-y-1.5 text-slate-700 dark:text-slate-300">
                          {sec.body.map((ln, i) => (
                            <li key={i} className="break-words font-mono text-[11px]">{ln}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-slate-700 dark:text-slate-300">{sec.body}</p>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </>
        ) : null}
      </div>

      <PdfPreviewModal
        open={previewOpen}
        report={report}
        blobUrl={previewUrl}
        onClose={handleClosePreview}
        onDownload={handleDownload}
      />

      {deleteOpen && report && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-5 shadow-2xl dark:border-red-500/35 dark:bg-[#061329]">
            <h3 className="text-sm font-bold text-[#0b1736] dark:text-white">Delete Generated Report</h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Delete <strong>{report.report_name}</strong>? Original logs, findings, incidents, and analyst notes will remain completely untouched.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete Report'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
