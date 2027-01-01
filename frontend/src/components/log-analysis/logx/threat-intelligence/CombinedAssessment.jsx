import React from 'react';
import { Info } from 'lucide-react';

const VERDICT_BADGE = {
  'HIGHLY SUSPICIOUS': 'bg-red-100 text-red-700 border-red-200 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/35',
  SUSPICIOUS: 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-500/20 dark:text-orange-300 dark:border-orange-500/35',
  'LOW RISK INDICATORS': 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/35',
  'NO KNOWN MALICIOUS INDICATORS': 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/35',
  'PARTIAL INTELLIGENCE': 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700/60 dark:text-slate-200 dark:border-slate-600',
  'INSUFFICIENT DATA': 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700/60 dark:text-slate-200 dark:border-slate-600',
  'NOT ASSESSED': 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700/60 dark:text-slate-300 dark:border-slate-600',
};

export default function CombinedAssessment({ assessment, lookupStatus, cached, queriedAt }) {
  const a = assessment || {};
  const verdict = String(a.verdict || 'INSUFFICIENT DATA').toUpperCase();
  const risk = a.risk_level || 'Unknown';
  const evidence = a.evidence || [];
  const limitations = a.limitations || [];

  return (
    <div className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-[#0b1736] dark:text-white">
          Combined Threat Assessment
        </h4>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-md border px-2.5 py-0.5 text-[11px] font-bold ${VERDICT_BADGE[verdict] || VERDICT_BADGE['INSUFFICIENT DATA']}`}>
            {verdict}
          </span>
          <span className="rounded-md bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#0b1736] dark:bg-[#071329] dark:text-white">
            Risk: {risk}
          </span>
        </div>
      </div>

      <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        Lookup Status: <strong>{lookupStatus || '—'}</strong>
        {cached ? ' · Served from 24h cache' : ''}
        {queriedAt ? ` · Queried: ${new Date(queriedAt).toLocaleString()}` : ''}
      </p>

      {evidence.length > 0 && (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-[11px] text-slate-700 dark:text-slate-200">
          {evidence.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      )}

      {limitations.length > 0 && (
        <div className="mt-3 space-y-1 rounded-lg border border-amber-200/80 bg-amber-50/70 p-2.5 text-[11px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
          {limitations.map((l, i) => (
            <p key={i} className="flex items-start gap-1.5">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{l}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
