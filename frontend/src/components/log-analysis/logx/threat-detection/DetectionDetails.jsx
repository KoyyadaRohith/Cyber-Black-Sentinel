import React from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, Cpu, ShieldAlert } from 'lucide-react';

const RISK_BADGE = {
  CRITICAL: 'bg-red-100 text-red-700 border-red-200 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/35',
  HIGH: 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-500/20 dark:text-orange-300 dark:border-orange-500/35',
  MEDIUM: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/35',
  LOW: 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/35',
};

const STATUS_BADGE = {
  SUSPICIOUS: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  BASELINE: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  INDETERMINATE: 'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300',
};

function fmtScore(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return 'Unavailable';
  return Number(val).toFixed(4);
}

export default function DetectionDetails({ detection, logset, onClose }) {
  if (!detection) return null;

  const rfScore = detection.random_forest_suspicion_score ?? detection.model_results?.random_forest_suspicion_score;
  const isoScore = detection.isolation_forest_anomaly_score ?? detection.model_results?.isolation_forest_anomaly_score;
  const patterns = detection.all_detected_patterns || detection.detected_patterns || [];
  const evidence = detection.supporting_evidence || detection.evidence || [];
  const status = String(detection.detection_status || 'INDETERMINATE').toUpperCase();
  const risk = String(detection.risk_level || 'LOW').toUpperCase();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-[#087BFF] hover:text-[#0866E9] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Detection Results</span>
          </button>
          <div>
            <h3 className="flex items-center gap-2 text-base font-extrabold text-[#0b1736] dark:text-white">
              <ShieldAlert className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
              <span>Detection Details</span>
            </h3>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {detection.alert_id || detection.id}
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-blue-200/80 bg-white p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
        <div className="space-y-5 text-xs">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-3.5 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
              <p className="text-[10px] font-semibold uppercase text-slate-500">Detection Status</p>
              <span className={`mt-1.5 inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${STATUS_BADGE[status] || STATUS_BADGE.INDETERMINATE}`}>
                {status}
              </span>
            </div>
            <div className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-3.5 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
              <p className="text-[10px] font-semibold uppercase text-slate-500">Risk Level</p>
              <span className={`mt-1.5 inline-block rounded-md border px-2 py-0.5 text-[11px] font-bold ${RISK_BADGE[risk] || RISK_BADGE.LOW}`}>
                {risk}
              </span>
            </div>
            <div className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-3.5 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
              <p className="text-[10px] font-semibold uppercase text-slate-500">RF Suspicion Score</p>
              <p className="mt-1.5 font-mono text-sm font-extrabold text-[#0b1736] dark:text-white">
                {fmtScore(rfScore)}
              </p>
            </div>
            <div className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-3.5 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
              <p className="text-[10px] font-semibold uppercase text-slate-500">Evidence Strength</p>
              <p className="mt-1.5 text-[11px] font-bold text-[#0866E9] dark:text-[#43D9F5]">
                {detection.evidence_strength || 'INDETERMINATE'}
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-blue-100 bg-[#F5F8FF] p-3.5 sm:col-span-2 lg:col-span-1 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
              <p className="text-[10px] font-semibold uppercase text-slate-500">Source Log File</p>
              <p className="mt-1.5 truncate font-semibold text-[#0b1736] dark:text-white" title={logset?.original_filename || detection.analysis_job_id || ''}>
                {logset?.original_filename || detection.analysis_job_id || '—'}
              </p>
            </div>
          </div>

          {/* Model Scores & Disclaimer */}
          <div className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
            <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0b1736] dark:text-white">
              <Cpu className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
              <span>Model Outputs</span>
            </h4>
            <dl className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-slate-500">PU-Bagging Random Forest</dt>
                <dd className="mt-0.5 font-mono font-bold text-[#0b1736] dark:text-white">{fmtScore(rfScore)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Isolation Forest Anomaly Score</dt>
                <dd className="mt-0.5 font-mono font-bold text-[#0b1736] dark:text-white">{fmtScore(isoScore)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Primary Model</dt>
                <dd className="mt-0.5 font-semibold text-[#0b1736] dark:text-white">{detection.model_name || 'PU-Bagging Random Forest'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Model Version</dt>
                <dd className="mt-0.5 font-mono font-semibold text-[#0b1736] dark:text-white">{detection.model_version || '1.0.0'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Record Reference</dt>
                <dd className="mt-0.5 font-mono text-[#0b1736] dark:text-white">{detection.record_id || detection.log_event_id || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Analyst Review Status</dt>
                <dd className="mt-0.5 font-semibold text-slate-600 dark:text-slate-300">Not persisted in current schema</dd>
              </div>
            </dl>
            <p className="mt-3.5 rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
              Model scores represent PU suspicion ranking or unsupervised anomaly scores — they are <strong>not calibrated attack probabilities</strong>. Missing or invalid outputs are marked <strong>INDETERMINATE</strong>, never Normal.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Detected Patterns */}
            <div className="rounded-xl border border-blue-100 bg-white p-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
              <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0b1736] dark:text-white">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <span>Detected Patterns ({patterns.length})</span>
              </h4>
              {patterns.length === 0 ? (
                <p className="mt-2 text-slate-500">No elevated behavioral patterns recorded.</p>
              ) : (
                <ul className="mt-2.5 space-y-1.5">
                  {patterns.map((p) => (
                    <li key={p} className="rounded-lg bg-[#F5F8FF] px-3 py-2 font-medium text-[#0b1736] dark:bg-[#071329] dark:text-slate-200">
                      {p}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Structured Supporting Evidence */}
            <div className="rounded-xl border border-blue-100 bg-white p-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
              <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0b1736] dark:text-white">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span>Supporting Evidence ({evidence.length})</span>
              </h4>
              {evidence.length === 0 ? (
                <p className="mt-2 text-slate-500">No structured feature evidence attached.</p>
              ) : (
                <ul className="mt-2.5 space-y-2">
                  {evidence.map((ev, idx) => (
                    <li key={`${ev.feature}-${idx}`} className="rounded-lg border border-blue-100/80 bg-[#F5F8FF]/70 p-2.5 dark:border-white/10 dark:bg-[#071329]">
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="font-bold text-[#0866E9] dark:text-[#43D9F5]">{ev.feature}</span>
                        <span className="font-semibold text-[#0b1736] dark:text-white">{String(ev.observed_value)}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">{ev.description}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Recommended Action */}
          {detection.recommended_action && (
            <div className="rounded-xl border border-blue-200/80 bg-[#EAF2FF]/65 p-4 text-xs text-slate-700 dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-slate-200">
              <strong className="text-[#0b1736] dark:text-white">Recommended Action: </strong>
              {detection.recommended_action}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
