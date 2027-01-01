import React from 'react';
import { ArrowLeft, FileCode2, Info, ShieldAlert } from 'lucide-react';
import { deriveEventClassification } from '../../services/logAnalysisService.js';

const CLS_BADGE = {
  Suspicious: 'bg-red-100 text-red-700 border-red-200 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/35',
  Normal: 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/35',
};

function fmt(val) {
  if (val === null || val === undefined || val === '') return 'N/A';
  return String(val);
}

export default function EventDetailDrawer({
  event,
  findings = [],
  job,
  onClose,
  backLabel = 'Back',
}) {
  if (!event) return null;

  const relatedFindings = findings.filter((f) => f.log_event_id === event.id);
  const det = deriveEventClassification(event);
  const norm = event.normalised_event || {};
  const extra = norm.extra || {};
  const rawObj = event.raw_event && typeof event.raw_event === 'object' ? event.raw_event : {};
  const rules = Array.isArray(norm.rule_matches) ? norm.rule_matches : [];
  const mlUnavailable = String(event.ml_prediction || '').toLowerCase() === 'model unavailable';
  const WINDOWS_EVENT_NAMES = {
    4624: 'Successful Logon',
    4625: 'Failed Logon',
    4634: 'Logoff',
    4647: 'User Initiated Logoff',
    4648: 'Explicit Credential Logon',
    4688: 'Process Creation',
  };
  const resolvedEventType =
    event.event_type || WINDOWS_EVENT_NAMES[String(event.event_id ?? '').trim()] || null;
  const authType = rawObj.auth_type || extra.auth_type || extra.op || null;
  const logonType = rawObj.logon_type || extra.logon_type || rawObj.LogonType || null;
  const authOrientation = rawObj.auth_orientation || extra.auth_orientation || null;
  const authResult =
    rawObj.success_or_failure ||
    extra.auth_result ||
    (String(extra.res || '').toLowerCase() === 'failed' || String(extra.success || '').toLowerCase() === 'no'
      ? 'Failed'
      : String(extra.res || '').toLowerCase() === 'success' || String(extra.success || '').toLowerCase() === 'yes'
      ? 'Successful'
      : null);

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#087BFF] hover:text-[#0866E9] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{backLabel}</span>
          </button>
          <div>
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-[#0b1736] dark:text-white">
              <FileCode2 className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
              <span>Event #{event.record_index} Details</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {job?.original_filename || 'Analysis Job'} · {event.event_timestamp || 'N/A'}
            </p>
          </div>
        </div>
      </div>

      {/* Section 1: Original Event */}
      <section className="rounded-2xl border border-blue-200/80 bg-white p-5 text-xs shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
        <h4 className="mb-3 text-sm font-bold text-[#0b1736] dark:text-white">
          Original Event
        </h4>
        <div className="grid grid-cols-2 gap-4 rounded-xl border border-blue-100 bg-[#F5F8FF] p-4 sm:grid-cols-3 lg:grid-cols-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
          {[
            ['Timestamp', fmt(event.event_timestamp)],
            ['Event ID / Serial', fmt(event.event_id)],
            ['Event Type', fmt(resolvedEventType)],
            ['Event Source', fmt(event.event_source)],
            ['Hostname', fmt(event.hostname)],
            ['Username', fmt(event.username || extra.acct)],
            ['Source IP', fmt(event.source_ip || norm.source_ip)],
            [
              'Destination IP',
              event.destination_ip || norm.destination_ip || norm.dest_ip || 'Not available',
            ],
            ...(extra.destination_ip_source
              ? [['Destination Source', fmt(extra.destination_ip_source.replace(/_/g, ' '))]]
              : []),
            ['Auth Type / Op', fmt(authType)],
            ['Logon Type', fmt(logonType)],
            ['Auth Orientation', fmt(authOrientation)],
            ['Auth Outcome', fmt(authResult)],
            ['PID / UID / AUID', `${fmt(extra.pid)} / ${fmt(extra.uid)} / ${fmt(extra.auid)}`],
            ['Terminal', fmt(extra.terminal)],
          ].map(([k, v]) => (
            <div key={k}>
              <p className="text-[10px] font-semibold text-slate-500 uppercase dark:text-slate-400">
                {k}
              </p>
              <p className="mt-1 truncate font-semibold text-[#0b1736] dark:text-white" title={v}>
                {v}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Detection Results */}
      <section className="space-y-4 rounded-2xl border border-blue-200/80 bg-white p-5 text-xs shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
        <h4 className="text-sm font-bold text-[#0b1736] dark:text-white">
          Detection Results
        </h4>
        <div className="rounded-xl border border-blue-200/80 bg-[#EAF2FF]/65 p-4 dark:border-[#087BFF]/30 dark:bg-[#0B1932]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {det.classification ? (
              <span className={`inline-flex rounded-md border px-2.5 py-0.5 text-[11px] font-bold ${CLS_BADGE[det.classification] || CLS_BADGE.Normal}`}>
                {det.classification}
              </span>
            ) : (
              <span className="inline-flex rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300">
                Unclassified (technical limitation)
              </span>
            )}
            <span className="text-[11px] font-semibold text-slate-600 capitalize dark:text-slate-300">
              Severity: {det.severity || 'N/A'} · Source: {det.source.replace('_', ' ')} · Anomaly Score:{' '}
              {event.anomaly_score != null ? Number(event.anomaly_score).toFixed(4) : 'N/A'}
            </span>
          </div>
          {det.reason && (
            <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              {det.reason}
            </p>
          )}
        </div>

        {norm.rf_score != null && (
          <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-4 dark:border-indigo-500/30 dark:bg-indigo-950/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-indigo-900 dark:text-indigo-200">
                Supplementary ML Evidence — {norm.primary_model_name || 'PU-Bagging Random Forest'} v{norm.primary_model_version || '1.0.0'}
              </span>
              <span className="rounded-md border border-indigo-200 bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:border-indigo-500/35 dark:bg-[#0B1932] dark:text-indigo-300">
                {norm.rf_prediction || norm.rf_tier || 'N/A'} · Score {Number(norm.rf_score).toFixed(4)}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-300">
              Tier: <strong>{norm.rf_tier || 'N/A'}</strong> · Threshold: <strong>{norm.applied_threshold ?? 0.5}</strong> · Inference: {fmt(norm.inference_timestamp)}
            </p>
            {norm.model_limitation && (
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {norm.model_limitation}
              </p>
            )}
          </div>
        )}

        <div>
          <h5 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#0b1736] dark:text-white">
            <ShieldAlert className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
            <span>Matched Rules &amp; Findings ({relatedFindings.length || rules.length})</span>
          </h5>
          {relatedFindings.length === 0 && rules.length === 0 ? (
            <p className="rounded-xl border border-dashed border-blue-200 p-4 text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
              No ML anomaly or rule-based findings linked directly to this event.
            </p>
          ) : (
            <ul className="space-y-2">
              {relatedFindings.map((f) => (
                <li
                  key={f.id}
                  className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-3.5 dark:border-[#087BFF]/25 dark:bg-[#0B1932]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#0b1736] dark:text-white">{f.title}</span>
                    <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-[#0866E9] uppercase dark:bg-[#087BFF]/25 dark:text-[#43D9F5]">
                      {f.severity} · {f.finding_source}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{f.description}</p>
                </li>
              ))}
              {relatedFindings.length === 0 &&
                rules.map((r, i) => (
                  <li
                    key={`${r.rule_code || 'rule'}-${i}`}
                    className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-3.5 dark:border-[#087BFF]/25 dark:bg-[#0B1932]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#0b1736] dark:text-white">
                        {r.rule_title || r.rule_code}
                      </span>
                      <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-[#0866E9] uppercase dark:bg-[#087BFF]/25 dark:text-[#43D9F5]">
                        {r.severity || 'N/A'}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">{r.reason || 'Rule matched.'}</p>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </section>

      {/* Section 3: Evaluation Information */}
      <section className="rounded-2xl border border-blue-200/80 bg-white p-5 text-xs shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
        <h4 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-[#0b1736] dark:text-white">
          <Info className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
          <span>Evaluation Information</span>
        </h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-[#F5F8FF] p-3 dark:bg-[#0B1932]">
            <p className="text-[10px] font-semibold text-slate-500 uppercase">Detection Method</p>
            <p className="mt-1 font-semibold text-[#0b1736] dark:text-white">
              {mlUnavailable ? 'Rule-Based' : (det.source === 'both' ? 'Rule-Based + ML' : det.source.replace('_', ' '))}
            </p>
          </div>
          <div className="rounded-xl bg-[#F5F8FF] p-3 dark:bg-[#0B1932]">
            <p className="text-[10px] font-semibold text-slate-500 uppercase">ML Model</p>
            <p className="mt-1 font-semibold text-[#0b1736] dark:text-white">
              {mlUnavailable ? 'Not Available' : (event.ml_prediction || 'Available')}
            </p>
          </div>
          <div className="rounded-xl bg-[#F5F8FF] p-3 dark:bg-[#0B1932]">
            <p className="text-[10px] font-semibold text-slate-500 uppercase">Evaluation Basis</p>
            <p className="mt-1 font-semibold text-[#0b1736] dark:text-white">
              {mlUnavailable ? 'Deterministic Rules Completed' : 'ML + Rules Completed'}
            </p>
          </div>
        </div>
      </section>

      {/* Side-by-side Normalised & Raw Event JSON */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div>
          <h4 className="mb-1.5 text-xs font-bold text-[#0b1736] dark:text-white">
            Normalised Event JSON
          </h4>
          <pre className="max-h-96 overflow-auto rounded-xl border border-blue-100 bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-blue-100">
            {JSON.stringify(norm, null, 2)}
          </pre>
        </div>

        <div>
          <h4 className="mb-1.5 text-xs font-bold text-[#0b1736] dark:text-white">
            Raw Event Data
          </h4>
          <pre className="max-h-96 overflow-auto rounded-xl border border-blue-100 bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-slate-200">
            {JSON.stringify(event.raw_event || {}, null, 2)}
          </pre>
        </div>
      </div>
    </div>
  );
}
