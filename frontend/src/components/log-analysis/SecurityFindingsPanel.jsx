import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Eye,
  FileCode2,
  FileSpreadsheet,
  Loader2,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  deriveEventClassification,
  exportFindingsRaw,
  fetchJobEvents,
  fetchJobFindings,
  generateAndDownloadJobPdf,
  previewJobPdf,
} from '../../services/logAnalysisService.js';

const SEV_STYLE = {
  critical: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  high: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  low: 'bg-blue-100 text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]',
  informational: 'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300',
};

const CLS_STYLE = {
  Suspicious: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  Normal: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
};

export default function SecurityFindingsPanel({
  job,
  initialFindings = [],
  compact = false,
  onViewAll,
}) {
  const [findings, setFindings] = useState(initialFindings);
  const [eventsMap, setEventsMap] = useState({});
  const [clsCounts, setClsCounts] = useState({
    suspicious: 0,
    normal: 0,
  });
  const [loading, setLoading] = useState(false);
  const [exportingKey, setExportingKey] = useState('');
  const [feedback, setFeedback] = useState('');
  const [activeFinding, setActiveFinding] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    severity: '',
    finding_source: '',
    date_from: '',
    date_to: '',
  });

  const loadFindings = useCallback(async () => {
    if (!job?.id) {
      setFindings([]);
      setEventsMap({});
      return;
    }
    setLoading(true);
    try {
      const clean = {};
      for (const [k, v] of Object.entries(filters)) {
        if (v.trim()) clean[k] = v.trim();
      }
      const [fRes, evRes] = await Promise.all([
        fetchJobFindings(job.id, clean),
        fetchJobEvents(job.id, { page: 1, limit: 100 }),
      ]);
      setFindings(fRes.items || []);

      const evItems = evRes.items || [];
      const map = {};
      const derived = { suspicious: 0, normal: 0 };
      for (const ev of evItems) {
        if (ev.id) map[ev.id] = ev;
        const c = String(deriveEventClassification(ev).classification || '').toLowerCase();
        if (c === 'suspicious') derived.suspicious += 1;
        else if (c === 'normal') derived.normal += 1;
      }
      setEventsMap(map);

      const savedCounts = job?.summary?.classification_counts;
      setClsCounts(savedCounts ? { suspicious: savedCounts.suspicious ?? 0, normal: savedCounts.normal ?? 0 } : derived);
    } catch {
      setFindings([]);
    } finally {
      setLoading(false);
    }
  }, [job?.id, job?.summary?.classification_counts, filters]);

  useEffect(() => {
    loadFindings();
  }, [loadFindings]);

  const handleExportPdf = async (preview = false) => {
    if (!job?.id || exportingKey) return;
    setExportingKey(preview ? 'preview' : 'pdf');
    setFeedback('');
    try {
      if (preview) {
        await previewJobPdf(job.id, 'Security Findings PDF');
        setFeedback('Security Findings PDF opened for preview.');
      } else {
        await generateAndDownloadJobPdf(job.id, 'Security Findings PDF');
        setFeedback('Complete Security Findings PDF generated and downloaded.');
      }
    } catch (err) {
      setFeedback(err?.response?.data?.message || err?.message || 'Failed to generate PDF.');
    } finally {
      setExportingKey('');
    }
  };

  const handleExportRaw = async (fmt) => {
    if (!job?.id || exportingKey) return;
    setExportingKey(fmt);
    setFeedback('');
    try {
      await exportFindingsRaw(job.id, fmt, job.original_filename || job.id);
      setFeedback(`Exported complete findings evidence as ${fmt.toUpperCase()}.`);
    } catch (err) {
      setFeedback(err?.response?.data?.message || err?.message || `Failed to export ${fmt.toUpperCase()}.`);
    } finally {
      setExportingKey('');
    }
  };

  const displayFindings = compact ? findings.slice(0, 5) : findings;
  const inspectedEvent = activeFinding ? eventsMap[activeFinding.log_event_id] || null : null;
  const inspectedDet = inspectedEvent ? deriveEventClassification(inspectedEvent) : null;
  const relatedFindings = activeFinding
    ? findings.filter((f) => f.id !== activeFinding.id && f.log_event_id === activeFinding.log_event_id)
    : [];

  return (
    <section className="cbs-dash-panel flex h-full flex-col p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
            <h3 className="text-sm font-bold text-[#0b1736] sm:text-base dark:text-white">
              {compact
                ? 'Latest Security Findings'
                : job?.original_filename
                ? `Logset: ${job.original_filename}`
                : 'Security Findings'}
            </h3>
          </div>
          {!compact && job && (
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Job ID: <span className="font-mono">{job.id}</span> · Format: {job.detected_format}
            </p>
          )}
        </div>

        {compact ? (
          onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="text-xs font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
            >
              View All Findings →
            </button>
          )
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleExportPdf(true)}
              disabled={!job?.id || Boolean(exportingKey)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0866E9] transition hover:border-[#087BFF] disabled:opacity-50 dark:border-[#087BFF]/35 dark:bg-[#071329] dark:text-[#43D9F5]"
            >
              {exportingKey === 'preview' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
              <span>Preview PDF</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportPdf(false)}
              disabled={!job?.id || Boolean(exportingKey)}
              className="cbs-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
            >
              {exportingKey === 'pdf' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              <span>Security Findings PDF</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportRaw('csv')}
              disabled={!job?.id || Boolean(exportingKey) || findings.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-1.5 text-xs font-semibold text-[#0b1736] transition hover:border-[#087BFF] disabled:opacity-50 dark:border-[#087BFF]/35 dark:bg-[#071329] dark:text-slate-200"
            >
              {exportingKey === 'csv' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5 text-[#0866E9] dark:text-[#43D9F5]" />}
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportRaw('jsonl')}
              disabled={!job?.id || Boolean(exportingKey) || findings.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-1.5 text-xs font-semibold text-[#0b1736] transition hover:border-[#087BFF] disabled:opacity-50 dark:border-[#087BFF]/35 dark:bg-[#071329] dark:text-slate-200"
            >
              {exportingKey === 'jsonl' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileCode2 className="h-3.5 w-3.5 text-[#0866E9] dark:text-[#43D9F5]" />}
              <span>JSONL</span>
            </button>
          </div>
        )}
      </div>

      {/* Logset Classification Summary Strip */}
      {!compact && job && (
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {[
            ['Total Analysed', job.total_events ?? 0, 'text-[#0b1736] dark:text-white'],
            ['Suspicious', clsCounts.suspicious ?? 0, 'text-red-600 dark:text-red-400'],
            ['Normal', clsCounts.normal ?? 0, 'text-emerald-700 dark:text-emerald-300'],
          ].map(([label, count, color]) => (
            <div
              key={label}
              className="rounded-xl border border-blue-100 bg-[#F5F8FF]/80 px-3 py-2 dark:border-[#087BFF]/20 dark:bg-[#071329]/80"
            >
              <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                {label}
              </p>
              <p className={`mt-0.5 text-lg font-extrabold ${color}`}>{count}</p>
            </div>
          ))}
        </div>
      )}

      {!compact && (
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              placeholder="Search findings..."
              className="w-full rounded-xl border border-blue-200/80 bg-[#F5F8FF] py-1.5 pr-3 pl-8 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white"
            />
          </div>
          <select
            value={filters.severity}
            onChange={(e) => setFilters((p) => ({ ...p, severity: e.target.value }))}
            aria-label="Filter by severity"
            className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-1.5 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white"
          >
            <option value="">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
            <option value="informational">Informational</option>
          </select>
          <select
            value={filters.finding_source}
            onChange={(e) => setFilters((p) => ({ ...p, finding_source: e.target.value }))}
            aria-label="Filter by finding_source"
            className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-1.5 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white"
          >
            <option value="">All Sources</option>
            <option value="ml_anomaly">ML Anomaly (ml_anomaly)</option>
            <option value="rule_based">Rule-Based (rule_based)</option>
          </select>
          <input
            type="date"
            value={filters.date_from}
            onChange={(e) => setFilters((p) => ({ ...p, date_from: e.target.value }))}
            aria-label="Findings from date"
            className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-1.5 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white"
          />
          <input
            type="date"
            value={filters.date_to}
            onChange={(e) => setFilters((p) => ({ ...p, date_to: e.target.value }))}
            aria-label="Findings to date"
            className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-1.5 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white"
          />
        </div>
      )}

      {feedback && (
        <p className="mt-2 text-xs font-semibold text-[#0866E9] dark:text-[#43D9F5]">{feedback}</p>
      )}

      <div className="mt-4 flex-1 overflow-x-auto">
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
            ))}
          </div>
        ) : displayFindings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 p-6 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
            No suspicious or review-worthy findings recorded for this logset.
          </div>
        ) : (
          <table className={`w-full text-left text-xs ${compact ? 'min-w-[520px]' : 'min-w-[1140px]'}`}>
            <thead>
              <tr className="border-b border-blue-100 text-[11px] font-semibold text-slate-500 dark:border-white/10 dark:text-slate-400">
                {compact ? (
                  <th className="pb-2 pr-3">Finding Title</th>
                ) : (
                  <>
                    <th className="pb-2 pr-3">Event ID</th>
                    <th className="pb-2 pr-3">Timestamp</th>
                    <th className="pb-2 pr-3">Source IP</th>
                    <th className="pb-2 pr-3">Destination IP</th>
                    <th className="pb-2 pr-3">Username</th>
                    <th className="pb-2 pr-3">Event Type</th>
                  </>
                )}
                <th className="pb-2 pr-3">Severity</th>
                {!compact && <th className="pb-2 pr-3">Detection Result</th>}
                <th className="pb-2 pr-3">Detection Source</th>
                <th className="pb-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {displayFindings.map((f) => {
                const sev = String(f.severity || 'informational').toLowerCase();
                const ev = eventsMap[f.log_event_id] || {};
                const det = ev.id ? deriveEventClassification(ev) : null;
                const detCls = det?.classification || 'Suspicious';
                return (
                  <tr key={f.id} className="hover:bg-[#F5F8FF]/80 dark:hover:bg-white/5">
                    {compact ? (
                      <td className="py-2.5 pr-3 font-semibold text-[#0b1736] dark:text-white">
                        {f.title}
                      </td>
                    ) : (
                      <>
                        <td className="py-2.5 pr-3 whitespace-nowrap font-mono text-[11px] font-semibold text-[#0b1736] dark:text-white">
                          {ev.event_id || String(f.id || '').slice(0, 8)}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {ev.event_timestamp || (f.created_at ? new Date(f.created_at).toLocaleString() : '—')}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap font-mono">{ev.source_ip || '—'}</td>
                        <td className="py-2.5 pr-3 whitespace-nowrap font-mono">{ev.destination_ip || '—'}</td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">{ev.username || '—'}</td>
                        <td className="py-2.5 pr-3">{ev.event_type || f.title}</td>
                      </>
                    )}
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${SEV_STYLE[sev] || SEV_STYLE.informational}`}>
                        {sev}
                      </span>
                    </td>
                    {!compact && (
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <span className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${CLS_STYLE[detCls] || CLS_STYLE.Suspicious}`}>
                          {detCls}
                        </span>
                      </td>
                    )}
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span className="rounded-md bg-[#EAF2FF] px-2 py-0.5 text-[11px] font-semibold text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]">
                        {f.finding_source === 'ml_anomaly' ? 'ML Anomaly' : 'Rule-Based'}
                      </span>
                    </td>
                    <td className="py-2.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setActiveFinding(f)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* 4-Section Finding Inspection Drawer/Modal */}
      {activeFinding && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-2xl flex-col border-l border-blue-200 bg-white shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]">
            <div className="flex items-start justify-between gap-2 border-b border-blue-100 px-5 py-4 dark:border-[#087BFF]/25">
              <div>
                <h4 className="text-base font-bold text-[#0b1736] dark:text-white">
                  {activeFinding.title}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Finding ID: <span className="font-mono">{activeFinding.id}</span> · Severity: {activeFinding.severity}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveFinding(null)}
                aria-label="Close finding details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 dark:hover:bg-[#0D2545]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {/* 1. Detection Evidence */}
              <div className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
                <h5 className="font-bold text-[#0b1736] dark:text-white">Detection Evidence</h5>
                <dl className="mt-2 grid grid-cols-2 gap-2.5 text-[11px]">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Classification</dt>
                    <dd className="font-bold text-[#0b1736] dark:text-white">
                      {inspectedDet?.classification || 'Suspicious'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Detection Source</dt>
                    <dd className="font-semibold text-[#0b1736] dark:text-white">{activeFinding.finding_source}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">ML Prediction</dt>
                    <dd className="font-semibold text-[#0b1736] dark:text-white">{inspectedEvent?.ml_prediction || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Anomaly Score</dt>
                    <dd className="font-mono font-semibold text-[#0b1736] dark:text-white">
                      {inspectedEvent?.anomaly_score != null ? Number(inspectedEvent.anomaly_score).toFixed(4) : 'N/A'}
                    </dd>
                  </div>
                </dl>
                <p className="mt-2.5 text-slate-600 dark:text-slate-300">
                  {inspectedDet?.reason || activeFinding.description}
                </p>
                <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-slate-950 p-2.5 font-mono text-[10px] text-blue-100">
                  {JSON.stringify(activeFinding.evidence || {}, null, 2)}
                </pre>
              </div>

              {/* 2. Original Event */}
              <div className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
                <h5 className="font-bold text-[#0b1736] dark:text-white">Original Event</h5>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Event ID: {inspectedEvent?.event_id || '—'} · Time: {inspectedEvent?.event_timestamp || '—'} · Source: {inspectedEvent?.event_source || '—'}
                </p>
                <pre className="mt-2 max-h-44 overflow-auto rounded-lg bg-slate-950 p-2.5 font-mono text-[10px] text-slate-200">
                  {JSON.stringify(inspectedEvent?.raw_event || {}, null, 2)}
                </pre>
              </div>

              {/* 3. Normalized Event */}
              <div className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
                <h5 className="font-bold text-[#0b1736] dark:text-white">Normalized Event</h5>
                <dl className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                  <div><dt className="text-slate-500">Source IP</dt><dd className="font-mono font-semibold">{inspectedEvent?.source_ip || '—'}</dd></div>
                  <div><dt className="text-slate-500">Destination IP</dt><dd className="font-mono font-semibold">{inspectedEvent?.destination_ip || '—'}</dd></div>
                  <div><dt className="text-slate-500">Username</dt><dd className="font-semibold">{inspectedEvent?.username || '—'}</dd></div>
                  <div><dt className="text-slate-500">Hostname</dt><dd className="font-semibold">{inspectedEvent?.hostname || '—'}</dd></div>
                  <div><dt className="text-slate-500">Event Type</dt><dd className="font-semibold">{inspectedEvent?.event_type || '—'}</dd></div>
                  <div><dt className="text-slate-500">Protocol</dt><dd className="font-semibold">{inspectedEvent?.protocol || '—'}</dd></div>
                </dl>
              </div>

              {/* 4. Investigation Context */}
              <div className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
                <h5 className="font-bold text-[#0b1736] dark:text-white">Investigation Context</h5>
                <ul className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                  <li><strong>Logset:</strong> {job?.original_filename || '—'}</li>
                  <li><strong>Analysis Job ID:</strong> <span className="font-mono">{job?.id || '—'}</span></li>
                  <li><strong>Linked Event Row ID:</strong> <span className="font-mono">{activeFinding.log_event_id || '—'}</span></li>
                  <li><strong>Related Findings on Same Event:</strong> {relatedFindings.length}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
