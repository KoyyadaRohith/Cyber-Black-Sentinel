import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  FileText,
  Loader2,
  PlusCircle,
  Search,
  X,
} from 'lucide-react';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  validateIncidentForm,
} from '../../services/incidentService.js';
import { fetchAnalysisJobs } from '../../services/logAnalysisService.js';

function formatLogsetDate(iso) {
  if (!iso) return 'Date unavailable';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Date unavailable';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function CustomSelect({ id, label, value, options, onChange, error, openUpward = false }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const selected = options.find((opt) => opt.id === value);

  return (
    <div ref={ref} className="relative">
      <label htmlFor={id} className="mb-1.5 block font-semibold text-slate-600 dark:text-slate-300">
        {label}
      </label>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[#0b1736] outline-none transition dark:text-white ${
          open
            ? 'border-[#087BFF] bg-white ring-2 ring-[#087BFF]/15 dark:bg-[#0D2142]'
            : 'border-blue-200/90 bg-[#F5F8FF] hover:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932]'
        }`}
      >
        <span className="truncate font-medium">{selected?.label || 'Select...'}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
            open ? 'rotate-180 text-[#0866E9] dark:text-[#43D9F5]' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          className={`absolute left-0 right-0 z-30 overflow-hidden rounded-xl border border-blue-200 bg-white p-1.5 shadow-xl dark:border-[#087BFF]/35 dark:bg-[#081730] ${
            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
        >
          {options.map((opt) => {
            const isSelected = opt.id === value;
            return (
              <li key={opt.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    isSelected
                      ? 'bg-[#EAF2FF] font-semibold text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]'
                      : 'text-[#0b1736] hover:bg-[#F5F8FF] dark:text-slate-200 dark:hover:bg-[#0D2142]'
                  }`}
                >
                  <span>{opt.label}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {error && (
        <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

export default function CreateIncidentModal({
  open,
  initialDraft,
  submitting,
  onClose,
  onCreate,
}) {
  const [title, setTitle] = useState(initialDraft?.title || '');
  const [description, setDescription] = useState(initialDraft?.description || '');
  const [selectedJobId, setSelectedJobId] = useState(initialDraft?.analysis_job_id || '');
  const [status, setStatus] = useState(initialDraft?.status || 'open');
  const [severity, setSeverity] = useState(initialDraft?.severity || 'medium');

  const [logsets, setLogsets] = useState([]);
  const [logsetsLoading, setLogsetsLoading] = useState(false);
  const [logsetsError, setLogsetsError] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [logsetQuery, setLogsetQuery] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const dropdownRef = useRef(null);

  // Sync draft state and load analysed logsets whenever modal opens
  useEffect(() => {
    if (!open) return undefined;

    setTitle(initialDraft?.title || '');
    setDescription(initialDraft?.description || '');
    setSelectedJobId(initialDraft?.analysis_job_id || '');
    setStatus(initialDraft?.status || 'open');
    setSeverity(initialDraft?.severity || 'medium');
    setFieldErrors({});
    setApiError('');
    setDropdownOpen(false);
    setLogsetQuery('');

    let active = true;
    setLogsetsLoading(true);
    setLogsetsError('');
    fetchAnalysisJobs({ page: 1, limit: 100 })
      .then((res) => {
        if (!active) return;
        const items = Array.isArray(res?.items) ? res.items : [];
        setLogsets(items);
      })
      .catch((err) => {
        if (!active) return;
        setLogsetsError(
          err?.response?.data?.message || 'Unable to load analysed logsets.'
        );
      })
      .finally(() => {
        if (active) setLogsetsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, initialDraft]);

  // Close searchable logset dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return undefined;
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [dropdownOpen]);

  const selectedLogset = useMemo(
    () => logsets.find((job) => String(job.id) === String(selectedJobId)) || null,
    [logsets, selectedJobId]
  );

  const filteredLogsets = useMemo(() => {
    const q = logsetQuery.trim().toLowerCase();
    if (!q) return logsets;
    return logsets.filter((job) => {
      const name = String(job.original_filename || '').toLowerCase();
      const fmt = String(job.detected_format || '').toLowerCase();
      return name.includes(q) || fmt.includes(q);
    });
  }, [logsets, logsetQuery]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setApiError('');

    const check = validateIncidentForm({
      title,
      description,
      severity,
      status,
      analysis_job_id: selectedJobId,
      requireLogset: true,
    });
    if (!check.valid) {
      setFieldErrors(check.errors);
      return;
    }

    setFieldErrors({});
    try {
      await onCreate({
        title: title.trim(),
        description: description.trim(),
        analysis_job_id: selectedJobId,
        status,
        severity,
        source_module: 'log_analysis',
        evidence: initialDraft?.evidence || [],
      });
    } catch (err) {
      setApiError(
        err?.response?.data?.message || 'Failed to create security incident.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-incident-heading"
        className="flex min-h-[620px] w-full max-w-xl flex-col rounded-2xl border border-blue-200 bg-white p-6 shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-blue-100 pb-3.5 dark:border-[#087BFF]/20">
          <div className="min-w-0">
            <h3
              id="create-incident-heading"
              className="flex items-center gap-2 text-base font-bold text-[#0b1736] dark:text-white"
            >
              <PlusCircle className="h-4 w-4 shrink-0 text-[#0866E9] dark:text-[#43D9F5]" />
              <span>Create Security Incident</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Incident number (CBS-xxxxxx) and timestamps are assigned automatically on creation.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create incident modal"
            className="shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-blue-50 hover:text-slate-600 dark:hover:bg-[#0D2545]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-1 flex-col gap-4 text-xs">
          {/* 1. Incident Title */}
          <div>
            <label htmlFor="inc-title" className="mb-1.5 block font-semibold text-slate-600 dark:text-slate-300">
              Incident Title *
            </label>
            <input
              id="inc-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrors.title) {
                  setFieldErrors((prev) => ({ ...prev, title: undefined }));
                }
              }}
              placeholder="e.g. Suspicious Encoded PowerShell Execution on WS01"
              className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-2 text-[#0b1736] outline-none transition focus:border-[#087BFF] focus:bg-white focus:ring-2 focus:ring-[#087BFF]/15 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:bg-[#0D2142]"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                {fieldErrors.title}
              </p>
            )}
          </div>

          {/* 2. Description */}
          <div>
            <label htmlFor="inc-desc" className="mb-1.5 block font-semibold text-slate-600 dark:text-slate-300">
              Description *
            </label>
            <textarea
              id="inc-desc"
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (fieldErrors.description) {
                  setFieldErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              placeholder="Describe observed indicators, affected hosts, and initial triage notes..."
              className="w-full resize-none rounded-xl border border-blue-200/90 bg-[#F5F8FF] p-3 text-[#0b1736] outline-none transition focus:border-[#087BFF] focus:bg-white focus:ring-2 focus:ring-[#087BFF]/15 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:bg-[#0D2142]"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                {fieldErrors.description}
              </p>
            )}
          </div>

          {/* 3. Select Logset (Searchable Dropdown) */}
          <div ref={dropdownRef} className="relative">
            <label
              htmlFor="inc-logset-trigger"
              className="mb-1.5 block font-semibold text-slate-600 dark:text-slate-300"
            >
              Select Logset *
            </label>
            <button
              id="inc-logset-trigger"
              type="button"
              aria-haspopup="listbox"
              aria-expanded={dropdownOpen}
              onClick={() => setDropdownOpen((prev) => !prev)}
              className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[#0b1736] outline-none transition dark:text-white ${
                dropdownOpen
                  ? 'border-[#087BFF] bg-white ring-2 ring-[#087BFF]/15 dark:bg-[#0D2142]'
                  : 'border-blue-200/90 bg-[#F5F8FF] hover:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932]'
              }`}
            >
              {selectedLogset ? (
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-[#0b1736] dark:text-white">
                    {selectedLogset.original_filename}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {Number(selectedLogset.total_events || 0).toLocaleString()} records &bull;{' '}
                    {formatLogsetDate(selectedLogset.completed_at || selectedLogset.created_at)}
                  </p>
                </div>
              ) : (
                <span className="text-slate-400">
                  {logsetsLoading ? 'Loading analysed logsets...' : 'Search and select an analysed logset...'}
                </span>
              )}
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                  dropdownOpen ? 'rotate-180 text-[#0866E9] dark:text-[#43D9F5]' : ''
                }`}
              />
            </button>

            {dropdownOpen && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-blue-200 bg-white shadow-xl dark:border-[#087BFF]/35 dark:bg-[#081730]">
                <div className="border-b border-blue-100 p-2 dark:border-[#087BFF]/20">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={logsetQuery}
                      onChange={(e) => setLogsetQuery(e.target.value)}
                      placeholder="Search by logset name or format..."
                      autoFocus
                      className="w-full rounded-lg border border-blue-200/80 bg-[#F5F8FF] py-1.5 pl-8 pr-3 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
                    />
                  </div>
                </div>

                <ul role="listbox" className="max-h-48 overflow-y-auto p-1.5">
                  {logsetsLoading ? (
                    <li className="flex items-center justify-center gap-2 px-3 py-4 text-slate-500 dark:text-slate-400">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Loading logsets...</span>
                    </li>
                  ) : logsetsError ? (
                    <li className="px-3 py-3 text-center text-red-600 dark:text-red-400">
                      {logsetsError}
                    </li>
                  ) : filteredLogsets.length === 0 ? (
                    <li className="px-3 py-4 text-center text-slate-500 dark:text-slate-400">
                      {logsets.length === 0
                        ? 'No analysed logsets available yet.'
                        : 'No logsets match your search.'}
                    </li>
                  ) : (
                    filteredLogsets.map((job) => {
                      const isSelected = String(job.id) === String(selectedJobId);
                      return (
                        <li key={job.id}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              setSelectedJobId(job.id);
                              setDropdownOpen(false);
                              setLogsetQuery('');
                              if (fieldErrors.analysis_job_id) {
                                setFieldErrors((prev) => ({
                                  ...prev,
                                  analysis_job_id: undefined,
                                }));
                              }
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                              isSelected
                                ? 'bg-[#EAF2FF] text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]'
                                : 'text-[#0b1736] hover:bg-[#F5F8FF] dark:text-slate-200 dark:hover:bg-[#0D2142]'
                            }`}
                          >
                            <div className="flex min-w-0 items-start gap-2">
                              <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0866E9] dark:text-[#43D9F5]" />
                              <div className="min-w-0">
                                <p className="truncate font-semibold">{job.original_filename}</p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {Number(job.total_events || 0).toLocaleString()} records &bull;{' '}
                                  {formatLogsetDate(job.completed_at || job.created_at)}
                                </p>
                              </div>
                            </div>
                            {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                          </button>
                        </li>
                      );
                    })
                  )}
                </ul>
              </div>
            )}

            {fieldErrors.analysis_job_id && (
              <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                {fieldErrors.analysis_job_id}
              </p>
            )}
          </div>

          {/* 4. Status & 5. Severity */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <CustomSelect
              id="inc-status"
              label="Status *"
              value={status}
              options={INCIDENT_STATUSES}
              onChange={setStatus}
              error={fieldErrors.status}
            />
            <CustomSelect
              id="inc-sev"
              label="Severity *"
              value={severity}
              options={INCIDENT_SEVERITIES}
              onChange={setSeverity}
              error={fieldErrors.severity}
            />
          </div>

          {initialDraft?.evidence?.length > 0 && (
            <div className="rounded-xl border border-blue-200 bg-[#EAF2FF]/70 p-2.5 text-[11px] text-[#0866E9] dark:border-[#087BFF]/30 dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
              Staged evidence ({initialDraft.evidence.length} item) will be linked on creation.
            </div>
          )}

          {apiError && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 font-medium text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300">
              {apiError}
            </p>
          )}

          <div className="mt-auto flex justify-end gap-2.5 border-t border-blue-100 pt-3.5 dark:border-[#087BFF]/20">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-blue-200 bg-white px-4 py-2 font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="cbs-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-semibold disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{submitting ? 'Creating...' : 'Create Incident'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
