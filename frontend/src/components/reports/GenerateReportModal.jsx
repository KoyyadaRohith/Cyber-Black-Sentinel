import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, FilePlus2, Loader2, ShieldAlert, X } from 'lucide-react';

export default function GenerateReportModal({ open, generating, onClose, onGenerate }) {
  const navigate = useNavigate();
  const [category, setCategory] = useState('overall');
  const [reportName, setReportName] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const isModuleShortcut = ['log_analysis', 'threat_detection', 'incident_management'].includes(category);
  const isDecode = category === 'decode';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (isDecode) return;

    if (category === 'log_analysis') {
      onClose();
      navigate('/log-analysis');
      return;
    }
    if (category === 'threat_detection') {
      onClose();
      navigate('/threat-detection');
      return;
    }
    if (category === 'incident_management') {
      onClose();
      navigate('/incidents');
      return;
    }

    try {
      await onGenerate({
        report_name:
          reportName.trim() ||
          (category === 'overall' ? 'Overall Security Operations Report' : 'Custom Filtered Security Report'),
        report_category: category,
        source_module: 'automation_reports',
        filters:
          category === 'custom'
            ? {
                severity: severityFilter || undefined,
                status: statusFilter || undefined,
              }
            : {},
      });
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to generate report.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-2xl border border-blue-200 bg-white p-5 shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]"
      >
        <div className="flex items-start justify-between gap-2 border-b border-blue-100 pb-3 dark:border-[#087BFF]/20">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#0b1736] dark:text-white">
              <FilePlus2 className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
              <span>Generate New Report</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Generate an Overall or Custom PDF directly from verified records, or jump to module-specific report exports.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close generate report modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-blue-50 dark:hover:bg-[#0D2545]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
          <div>
            <label htmlFor="gen-cat" className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
              Report Category
            </label>
            <select
              id="gen-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-2 text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
            >
              <option value="overall">Overall Security Report</option>
              <option value="custom">Custom Filtered Report</option>
              <option value="log_analysis">Log Analysis Report (via Log Analysis)</option>
              <option value="threat_detection">Threat Detection Report (via Threat Detection)</option>
              <option value="incident_management">Incident Management Report (via Incident Management)</option>
              <option value="decode">Decode Report (Local-Only Notice)</option>
            </select>
          </div>

          {!isModuleShortcut && !isDecode && (
            <div>
              <label htmlFor="gen-name" className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                Report Name
              </label>
              <input
                id="gen-name"
                type="text"
                value={reportName}
                onChange={(e) => setReportName(e.target.value)}
                placeholder={
                  category === 'overall'
                    ? 'Overall Security Operations Report'
                    : 'Custom Filtered Security Report'
                }
                className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-2 text-[#0b1736] outline-none focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:bg-[#0D2142]"
              />
            </div>
          )}

          {category === 'custom' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Incident Severity Filter
                </label>
                <select
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value)}
                  className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-2 text-[#0b1736] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
                >
                  <option value="">All Severities</option>
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Incident Status Filter
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-2 text-[#0b1736] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
                >
                  <option value="">All Statuses</option>
                  <option value="open">Open</option>
                  <option value="investigating">Investigating</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>
          )}

          {isModuleShortcut && (
            <div className="rounded-xl border border-blue-200 bg-[#EAF2FF]/70 p-3 text-[#0866E9] dark:border-[#087BFF]/30 dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
              Module-specific PDFs (job findings, provider reports, incident summaries) are generated directly from the selected record in that module and automatically registered in this repository.
            </div>
          )}

          {isDecode && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-500/35 dark:bg-amber-950/40 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Decode utilities run 100% locally in the browser and do not persist sensitive inputs, JWTs, or keys on the server. Automatic Decode server report generation is intentionally unavailable to protect sensitive data.
              </span>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 font-medium text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-blue-200 bg-white px-4 py-2 font-semibold text-slate-600 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-slate-300"
            >
              Cancel
            </button>
            {!isDecode && (
              <button
                type="submit"
                disabled={generating}
                className="cbs-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-semibold disabled:opacity-60"
              >
                {generating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isModuleShortcut && <ExternalLink className="h-3.5 w-3.5" />}
                <span>
                  {isModuleShortcut
                    ? 'Open Module Workspace'
                    : generating
                      ? 'Generating...'
                      : 'Generate & Register PDF'}
                </span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
