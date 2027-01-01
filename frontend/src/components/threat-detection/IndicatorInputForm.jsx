import React, { useState } from 'react';
import { Crosshair, Globe, Hash, Link2, Network, Search, Sparkles, X } from 'lucide-react';
import { INDICATOR_TYPES, validateIndicatorClient } from '../../services/threatDetectionService.js';

const TYPE_ICONS = {
  ip: Network,
  domain: Globe,
  url: Link2,
  hash: Hash,
};

export default function IndicatorInputForm({
  onSubmitInvestigation,
  submitting,
  stagedHandoff,
  onClearHandoff,
}) {
  const [indicatorType, setIndicatorType] = useState(
    stagedHandoff?.indicators?.[0]?.type || 'ip'
  );
  const [indicatorValue, setIndicatorValue] = useState(
    stagedHandoff?.indicators?.[0]?.value || ''
  );
  const [title, setTitle] = useState('');
  const [validationError, setValidationError] = useState('');

  const activeMeta = INDICATOR_TYPES.find((t) => t.id === indicatorType) || INDICATOR_TYPES[0];

  const handleSelectStaged = (ioc) => {
    setIndicatorType(ioc.type || 'ip');
    setIndicatorValue(ioc.value || '');
    setValidationError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError('');

    const check = validateIndicatorClient(indicatorValue, indicatorType);
    if (!check.valid) {
      setValidationError(check.error);
      return;
    }

    const isFromHandoff = Boolean(
      stagedHandoff &&
        stagedHandoff.indicators?.some(
          (i) => i.value?.trim().toLowerCase() === check.normalized.toLowerCase()
        )
    );

    await onSubmitInvestigation({
      title: title.trim() || `Investigation: ${check.normalized}`,
      source_module: isFromHandoff ? 'log_analysis' : 'manual',
      source_analysis_job_id: isFromHandoff ? stagedHandoff.jobId || null : null,
      indicators: [{ type: check.type, value: indicatorValue.trim() }],
    });
  };

  return (
    <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#0b1736] dark:text-white">
            <Crosshair className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
            <span>Indicator Investigation</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Submit an IP address, domain, URL, or file hash to evaluate across WHOIS, VirusTotal, and AbuseIPDB.
          </p>
        </div>
        {stagedHandoff && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#087BFF]/35 bg-[#EAF2FF] px-3 py-1 text-[11px] font-semibold text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]">
            <Sparkles className="h-3 w-3" />
            <span>Staged from Log Analysis ({stagedHandoff.filename || 'Job'})</span>
            <button
              type="button"
              onClick={onClearHandoff}
              aria-label="Dismiss Log Analysis handoff"
              className="ml-1 rounded-full p-0.5 hover:bg-blue-200/60 dark:hover:bg-white/10"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        )}
      </div>

      {stagedHandoff?.indicators?.length > 0 && (
        <div className="mt-3 rounded-xl border border-blue-200/80 bg-[#F5F8FF] p-3 dark:border-[#087BFF]/25 dark:bg-[#0B1932]/80">
          <p className="text-[11px] font-semibold text-[#0b1736] dark:text-slate-200">
            Select a staged indicator from Log Analysis to review & investigate:
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {stagedHandoff.indicators.map((ioc) => (
              <button
                key={`${ioc.type}:${ioc.value}`}
                type="button"
                onClick={() => handleSelectStaged(ioc)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  indicatorValue.trim() === ioc.value
                    ? 'border-[#087BFF] bg-[#0866E9] text-white'
                    : 'border-blue-200 bg-white text-[#0b1736] hover:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-slate-200'
                }`}
              >
                <span className="text-[10px] font-bold uppercase opacity-75">{ioc.type}</span>
                <span className="font-mono">{ioc.value}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label
              htmlFor="td-indicator-type"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Indicator Type
            </label>
            <select
              id="td-indicator-type"
              value={indicatorType}
              onChange={(e) => {
                setIndicatorType(e.target.value);
                setValidationError('');
              }}
              className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-2.5 text-xs font-medium text-[#0b1736] outline-none transition focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:border-[#43D9F5]"
            >
              {INDICATOR_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="td-indicator-value"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Indicator Value
            </label>
            <input
              id="td-indicator-value"
              type="text"
              value={indicatorValue}
              onChange={(e) => {
                setIndicatorValue(e.target.value);
                if (validationError) setValidationError('');
              }}
              placeholder={activeMeta.placeholder}
              className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3.5 py-2.5 font-mono text-xs text-[#0b1736] placeholder-slate-400 outline-none transition focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:border-[#43D9F5] dark:focus:bg-[#0D2142]"
            />
          </div>

          <div className="flex items-end md:col-span-3">
            <button
              type="submit"
              disabled={submitting}
              className="cbs-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-60"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{submitting ? 'Creating...' : 'Investigate'}</span>
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="td-investigation-title"
            className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400"
          >
            Investigation Title (Optional)
          </label>
          <input
            id="td-investigation-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Outbound C2 IP Check — WS01"
            className="w-full rounded-xl border border-blue-200/80 bg-[#F5F8FF]/70 px-3.5 py-2 text-xs text-[#0b1736] placeholder-slate-400 outline-none transition focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/25 dark:bg-[#0B1932]/80 dark:text-white dark:focus:border-[#43D9F5] dark:focus:bg-[#0D2142]"
          />
        </div>

        {validationError && (
          <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
            {validationError}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Supported Types:
          </span>
          {INDICATOR_TYPES.map((t) => {
            const Icon = TYPE_ICONS[t.id] || Globe;
            const active = indicatorType === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setIndicatorType(t.id);
                  setValidationError('');
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'border-[#087BFF] bg-[#EAF2FF] text-[#0866E9] dark:border-[#43D9F5] dark:bg-[#087BFF]/25 dark:text-[#43D9F5]'
                    : 'border-blue-200/80 bg-white text-slate-600 hover:border-[#087BFF]/60 dark:border-[#087BFF]/25 dark:bg-[#0B1932] dark:text-slate-300'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </form>
    </section>
  );
}
