import React, { useState } from 'react';
import {
  Bookmark,
  Check,
  Clock,
  Download,
  Eye,
  Globe,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { addToWatchlist } from '../../services/watchlistService.js';

const STATUS_BADGE = {
  ready: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-500/30',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-500/30',
  pending: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-500/30',
  partial: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-500/30',
  failed: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-500/30',
  not_queried: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700',
};

const TOOL_META = {
  whois: {
    title: 'WHOIS / RDAP',
    runLabel: 'Run WHOIS',
    pdfType: 'WHOIS PDF',
    icon: Globe,
  },
  virustotal: {
    title: 'VirusTotal',
    runLabel: 'Run VirusTotal',
    pdfType: 'VirusTotal PDF',
    icon: ShieldCheck,
  },
  abuseipdb: {
    title: 'AbuseIPDB',
    runLabel: 'Run AbuseIPDB',
    pdfType: 'AbuseIPDB PDF',
    icon: ShieldAlert,
  },
};

function renderStructuredFields(toolName, data) {
  if (!data || typeof data !== 'object') return null;

  if (toolName === 'whois') {
    const fields = [
      ['Domain / Network', data.domain_name || data.network_name || data.netname],
      ['Registrar', data.registrar],
      ['Creation Date', data.creation_date || data.registered_at],
      ['Expiration Date', data.expiration_date || data.expires_at],
      ['Last Updated', data.last_updated],
      ['Name Servers', Array.isArray(data.name_servers) && data.name_servers.length > 0 ? data.name_servers.join(', ') : null],
      ['Domain Status', Array.isArray(data.status) && data.status.length > 0 ? data.status.join(', ') : data.status],
      ['Registrant', data.registrant || data.org],
      ['Country', data.country],
      ['Data Source', data.source || data.data_source],
    ].filter(([, v]) => v !== undefined && v !== null && v !== '');
    if (fields.length > 0) return fields;
  }

  if (toolName === 'virustotal') {
    const stats = data.last_analysis_stats || data;
    const flagged = Array.isArray(data.flagged_engines) && data.flagged_engines.length > 0
      ? data.flagged_engines.map((e) => `${e.engine} (${e.category})`).join(', ')
      : null;
    const fields = [
      ['Malicious', stats.malicious],
      ['Suspicious', stats.suspicious],
      ['Harmless', stats.harmless],
      ['Undetected', stats.undetected],
      ['Total Engines', data.engine_count],
      ['Reputation', data.reputation],
      ['Last Analysis', data.last_analysis_date],
      ['Flagged Engines', flagged],
      ['Country / AS Owner', [data.country, data.as_owner].filter(Boolean).join(' · ') || null],
      ['Data Source', data.source],
    ].filter(([, v]) => v !== undefined && v !== null && v !== '');
    if (fields.length > 0) return fields;
  }

  if (toolName === 'abuseipdb') {
    const fields = [
      ['Abuse Confidence Score', data.abuseConfidenceScore !== undefined ? `${data.abuseConfidenceScore}%` : data.abuse_confidence_score],
      ['Total Reports', data.totalReports ?? data.total_reports],
      ['Distinct Reporters', data.numDistinctUsers],
      ['Country', data.countryName || data.countryCode || data.country],
      ['ISP', data.isp],
      ['Usage Type', data.usageType || data.usage_type],
      ['Domain', data.domain],
      ['Last Reported', data.lastReportedAt || data.last_reported_at],
      ['Data Source', data.source],
    ].filter(([, v]) => v !== undefined && v !== null && v !== '');
    if (fields.length > 0) return fields;
  }

  return null;
}

export default function ProviderResultCard({
  toolName,
  lookupRows = [],
  indicators = [],
  downloadingPdf,
  previewingPdf = false,
  onPreviewPdf,
  onDownloadPdf,
  onWatchlistChange,
  showPdfActions = true,
}) {
  const [saved, setSaved] = useState(false);
  const meta = TOOL_META[toolName] || TOOL_META.whois;
  const Icon = meta.icon;

  const indById = Object.fromEntries(indicators.map((i) => [i.id, i]));
  const primaryRow = lookupRows[0] || null;
  const status = lookupRows.length === 0 ? 'ready' : (primaryRow?.lookup_status || 'pending');
  const statusLabel = status === 'not_queried' ? 'Not Applicable' : status;

  const handleAddWatchlist = () => {
    if (lookupRows.length === 0) return;
    const ind = primaryRow ? indById[primaryRow.indicator_id] || indicators[0] || {} : indicators[0] || {};
    const next = addToWatchlist({
      indicator: ind.indicator_value || primaryRow?.indicator_value || meta.title,
      type: ind.indicator_type || 'ip',
      title: `${meta.title}: ${ind.indicator_value || 'Result'}`,
      source: meta.title,
      snapshot: { [toolName]: lookupRows },
    });
    onWatchlistChange?.(next);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <article className="cbs-dash-panel flex flex-col rounded-2xl border border-blue-200/80 bg-white/95 p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      <div className="flex items-start justify-between gap-2 border-b border-blue-100 pb-3 dark:border-[#087BFF]/20">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]">
            <Icon className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-[#0b1736] dark:text-white">{meta.title}</h3>
            <span
              className={`mt-0.5 inline-block rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                STATUS_BADGE[status] || STATUS_BADGE.pending
              }`}
            >
              {statusLabel}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAddWatchlist}
          disabled={lookupRows.length === 0}
          className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
            saved
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-blue-200 bg-[#F5F8FF] text-[#0866E9] hover:border-[#087BFF] hover:bg-[#EAF2FF] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-[#43D9F5]'
          }`}
        >
          {saved ? <Check className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
          <span>{saved ? 'Saved to Watchlist' : 'Add to Watchlist'}</span>
        </button>
      </div>

      <div className="mt-3 flex-1 space-y-3 text-xs">
        {lookupRows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-blue-200 p-4 text-center text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
            Submit an indicator investigation to inspect {meta.title} results.
          </p>
        ) : (
          lookupRows.map((row) => {
            const ind = indById[row.indicator_id] || {};
            const rowStatus = row.lookup_status || 'pending';
            const fields = renderStructuredFields(toolName, row.result_data);
            return (
              <div
                key={row.id || `${toolName}-${row.indicator_id}`}
                className="rounded-xl border border-blue-100 bg-[#F5F8FF]/70 p-3 dark:border-[#087BFF]/20 dark:bg-[#0B1932]/70"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[11px] font-bold text-[#0b1736] dark:text-white">
                    {ind.indicator_value || row.indicator_id}
                  </span>
                  <span className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                    {rowStatus === 'not_queried' ? 'Not Applicable' : rowStatus}
                  </span>
                </div>

                {row.error_message && (
                  <p className="mt-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
                    {row.error_message}
                  </p>
                )}

                {fields ? (
                  <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1.5 text-[11px]">
                    {fields.map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                        <dd className="truncate font-semibold text-[#0b1736] dark:text-slate-100">
                          {String(v)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {row.result_data?.note || JSON.stringify(row.result_data || {})}
                  </p>
                )}

                <div className="mt-2 flex items-center gap-1 text-[10px] text-slate-400">
                  <Clock className="h-3 w-3" />
                  <span>
                    {row.lookup_timestamp
                      ? new Date(row.lookup_timestamp).toLocaleString()
                      : 'Not queried yet'}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {showPdfActions && (
        <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-blue-100 pt-3 dark:border-[#087BFF]/20">
          <button
            type="button"
            disabled={previewingPdf || downloadingPdf || lookupRows.length === 0}
            onClick={() => onPreviewPdf?.(meta.pdfType)}
            className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 text-xs font-semibold whitespace-nowrap text-[#0866E9] transition hover:border-[#087BFF] hover:bg-[#EAF2FF] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-[#43D9F5]"
          >
            {previewingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
            <span>Preview PDF</span>
          </button>

          <button
            type="button"
            disabled={downloadingPdf || previewingPdf || lookupRows.length === 0}
            onClick={() => onDownloadPdf?.(meta.pdfType)}
            className="cbs-btn-primary inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50"
          >
            {downloadingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            <span>Download PDF</span>
          </button>
        </div>
      )}
    </article>
  );
}
