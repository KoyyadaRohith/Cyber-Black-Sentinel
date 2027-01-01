import React from 'react';
import { Download, FileCheck2, Layers, Loader2, PlayCircle } from 'lucide-react';

function classifyEvidence(resultsByTool) {
  const allRows = [
    ...(resultsByTool?.whois || []),
    ...(resultsByTool?.virustotal || []),
    ...(resultsByTool?.abuseipdb || []),
  ];
  if (allRows.length === 0) return { label: 'Inconclusive', tone: 'slate' };

  const applicable = allRows.filter((r) => r.lookup_status !== 'not_queried');
  if (applicable.length === 0) return { label: 'Not Applicable', tone: 'slate' };

  const completed = applicable.filter((r) => r.lookup_status === 'completed');
  const failed = applicable.filter((r) => r.lookup_status === 'failed');

  if (completed.length === 0 && failed.length > 0) {
    return { label: 'Provider Unavailable', tone: 'red' };
  }
  if (completed.length === 0) {
    return { label: 'Inconclusive (Pending Provider Lookup)', tone: 'amber' };
  }

  let maliciousHits = 0;
  let suspiciousHits = 0;
  for (const r of completed) {
    const d = r.result_data || {};
    const stats = d.last_analysis_stats || d;
    if (Number(stats.malicious || 0) > 0 || Number(d.abuseConfidenceScore || 0) >= 75) {
      maliciousHits += 1;
    } else if (Number(stats.suspicious || 0) > 0 || Number(d.abuseConfidenceScore || 0) >= 25) {
      suspiciousHits += 1;
    }
  }

  if (maliciousHits > 0) return { label: 'Malicious', tone: 'red' };
  if (suspiciousHits > 0) return { label: 'Suspicious', tone: 'amber' };
  return { label: 'Clean or No Detection (Evidence-Based)', tone: 'emerald' };
}

const VERDICT_CLASSES = {
  red: 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300',
  amber: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/35 dark:bg-amber-950/40 dark:text-amber-300',
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-950/40 dark:text-emerald-300',
  slate: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300',
};

function getSummaryFields(toolKey, data) {
  if (!data || typeof data !== 'object') return [];
  if (toolKey === 'whois') {
    return [
      ['Domain / Network', data.domain_name || data.network_name || data.netname],
      ['Handle', data.handle],
      ['Registrar', data.registrar],
      ['Created', data.creation_date],
      ['Expires', data.expiration_date],
      ['Last Updated', data.last_updated],
      ['Status', Array.isArray(data.status) && data.status.length ? data.status.join(', ') : null],
      ['Name Servers', Array.isArray(data.name_servers) && data.name_servers.length ? data.name_servers.join(', ') : null],
      ['Country', data.country],
      ['Source', data.source],
    ].filter(([, v]) => v !== undefined && v !== null && v !== '');
  }
  if (toolKey === 'virustotal') {
    const stats = data.last_analysis_stats || {};
    const flagged = Array.isArray(data.flagged_engines) && data.flagged_engines.length
      ? data.flagged_engines.map((e) => `${e.engine} (${e.category})`).join(', ')
      : null;
    return [
      ['Malicious', stats.malicious],
      ['Suspicious', stats.suspicious],
      ['Harmless', stats.harmless],
      ['Undetected', stats.undetected],
      ['Total Engines', data.engine_count],
      ['Reputation', data.reputation],
      ['AS Owner', data.as_owner],
      ['Country', data.country],
      ['Last Analysis', data.last_analysis_date],
      ['Flagged Engines', flagged],
      ['Source', data.source],
    ].filter(([, v]) => v !== undefined && v !== null && v !== '');
  }
  if (toolKey === 'abuseipdb') {
    return [
      ['Abuse Score', data.abuseConfidenceScore !== undefined ? `${data.abuseConfidenceScore}%` : null],
      ['Total Reports', data.totalReports],
      ['Distinct Users', data.numDistinctUsers],
      ['Country', data.countryName || data.countryCode],
      ['ISP', data.isp],
      ['Usage Type', data.usageType],
      ['Domain', data.domain],
      ['Last Reported', data.lastReportedAt],
      ['Source', data.source],
    ].filter(([, v]) => v !== undefined && v !== null && v !== '');
  }
  return [];
}

export default function OverallResultsPanel({
  investigationData,
  summaryData,
  runningOverall,
  downloadingPdfType,
  onRunOverall,
  onDownloadPdf,
}) {
  const inv = investigationData?.investigation;
  const indicators = investigationData?.indicators || [];
  const resultsByTool = summaryData?.results_by_tool || {
    whois: investigationData?.whois || [],
    virustotal: investigationData?.virustotal || [],
    abuseipdb: investigationData?.abuseipdb || [],
  };
  const verdict = classifyEvidence(resultsByTool);

  if (!inv) {
    return (
      <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-6 text-center dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Create or open an investigation to inspect consolidated WHOIS, VirusTotal, and AbuseIPDB results.
        </p>
      </section>
    );
  }

  return (
    <section className="cbs-dash-panel space-y-5 rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100 pb-4 dark:border-[#087BFF]/20">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#0b1736] dark:text-white">
            <Layers className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
            <span>Overall Investigation Results</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Consolidated multi-provider view built strictly from saved lookup evidence without fabricated risk scores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={runningOverall}
            onClick={onRunOverall}
            className="cbs-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
          >
            {runningOverall ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlayCircle className="h-3.5 w-3.5" />}
            <span>Get Overall Results</span>
          </button>

          <button
            type="button"
            disabled={Boolean(downloadingPdfType)}
            onClick={() => onDownloadPdf('Combined Three-Tool PDF')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-[#0866E9] transition hover:border-[#087BFF] disabled:opacity-50 dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-[#43D9F5]"
          >
            {downloadingPdfType === 'Combined Three-Tool PDF' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>Combined Three-Tool PDF</span>
          </button>

          <button
            type="button"
            disabled={Boolean(downloadingPdfType)}
            onClick={() => onDownloadPdf('Overall Investigation PDF')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-[#0866E9] transition hover:border-[#087BFF] disabled:opacity-50 dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-[#43D9F5]"
          >
            {downloadingPdfType === 'Overall Investigation PDF' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileCheck2 className="h-3.5 w-3.5" />
            )}
            <span>Download Overall Investigation PDF</span>
          </button>
        </div>
      </div>

      {/* Section 1: Indicator Overview */}
      <div className="rounded-xl border border-blue-100 bg-[#F5F8FF]/70 p-4 dark:border-[#087BFF]/20 dark:bg-[#0B1932]/70">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Section 1 — Indicator Overview
        </h3>
        <div className="mt-2.5 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="text-slate-500 dark:text-slate-400">Investigation Title</span>
            <p className="font-semibold text-[#0b1736] dark:text-white">{inv.title}</p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Indicators ({indicators.length})</span>
            <p className="font-mono font-semibold text-[#0b1736] dark:text-white">
              {indicators.map((i) => `${i.indicator_value} (${i.indicator_type})`).join(', ') || '—'}
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Status</span>
            <p className="font-semibold capitalize text-[#0b1736] dark:text-white">
              {inv.investigation_status}
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Created At</span>
            <p className="font-semibold text-[#0b1736] dark:text-white">
              {inv.created_at ? new Date(inv.created_at).toLocaleString() : '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Sections 2-4: Provider Summaries */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {[
          { sec: 'Section 2 — WHOIS / RDAP Results', key: 'whois' },
          { sec: 'Section 3 — VirusTotal Results', key: 'virustotal' },
          { sec: 'Section 4 — AbuseIPDB Results', key: 'abuseipdb' },
        ].map(({ sec, key }) => {
          const rows = resultsByTool[key] || [];
          return (
            <div
              key={key}
              className="min-w-0 overflow-hidden rounded-xl border border-blue-100 bg-white p-3.5 dark:border-[#087BFF]/20 dark:bg-[#0B1932]/50"
            >
              <h3 className="text-xs font-bold text-[#0b1736] dark:text-white">{sec}</h3>
              {rows.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">No saved records.</p>
              ) : (
                <ul className="mt-2 space-y-2 text-xs">
                  {rows.map((r) => {
                    const fields = getSummaryFields(key, r.result_data);
                    return (
                      <li
                        key={r.id || r.indicator_id}
                        className="min-w-0 overflow-hidden rounded-lg bg-[#F5F8FF] p-3 dark:bg-[#071329]"
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold">
                          <span className="text-[10px] uppercase text-[#0866E9] dark:text-[#43D9F5]">
                            {r.lookup_status === 'not_queried' ? 'Not Applicable' : r.lookup_status}
                          </span>
                          <span className="shrink-0 text-[10px] text-slate-400">
                            {r.lookup_timestamp ? new Date(r.lookup_timestamp).toLocaleTimeString() : ''}
                          </span>
                        </div>

                        {r.error_message ? (
                          <p className="mt-1.5 break-words text-[11px] font-medium text-red-600 dark:text-red-400">
                            {r.error_message}
                          </p>
                        ) : fields.length > 0 ? (
                          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                            {fields.map(([label, value]) => (
                              <div
                                key={label}
                                className={
                                  label === 'Flagged Engines' || label === 'Name Servers' || label === 'Usage Type'
                                    ? 'col-span-2 min-w-0'
                                    : 'min-w-0'
                                }
                              >
                                <dt className="text-[10px] text-slate-500 dark:text-slate-400">{label}</dt>
                                <dd className="break-words font-semibold text-[#0b1736] dark:text-slate-100">
                                  {String(value)}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        ) : (
                          <p className="mt-1.5 break-words text-[11px] text-slate-600 dark:text-slate-300">
                            {r.result_data?.note || 'No structured details available.'}
                          </p>
                        )}

                        {r.result_data && !r.error_message && (
                          <details className="mt-2.5">
                            <summary className="cursor-pointer text-[10px] font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]">
                              View Raw JSON
                            </summary>
                            <pre className="mt-1.5 max-h-44 overflow-auto rounded-md border border-blue-100 bg-white p-2 font-mono text-[10px] break-all whitespace-pre-wrap text-slate-700 dark:border-[#087BFF]/20 dark:bg-[#0B1932] dark:text-slate-300">
                              {JSON.stringify(r.result_data, null, 2)}
                            </pre>
                          </details>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {/* Section 5: Overall Summary */}
      <div className="rounded-xl border border-blue-100 bg-[#F5F8FF]/70 p-4 dark:border-[#087BFF]/20 dark:bg-[#0B1932]/70">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Section 5 — Evidence-Based Overall Summary
          </h3>
          <span className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${VERDICT_CLASSES[verdict.tone]}`}>
            {verdict.label}
          </span>
        </div>
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
          Note: An indicator is never automatically classified as safe simply because no provider reported a detection, and no synthetic risk score is fabricated when a provider lookup fails or is unavailable.
        </p>
      </div>
    </section>
  );
}
