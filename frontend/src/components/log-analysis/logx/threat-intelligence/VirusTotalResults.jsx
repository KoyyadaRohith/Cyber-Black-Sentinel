import React from 'react';
import { Shield } from 'lucide-react';

const STATUS_BADGE = {
  COMPLETED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  NOT_FOUND: 'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300',
  SKIPPED: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  NOT_CONFIGURED: 'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300',
  RATE_LIMITED: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  FAILED: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  UNAVAILABLE: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
};

export default function VirusTotalResults({ data }) {
  const vt = data || {};
  const status = String(vt.status || 'UNAVAILABLE').toUpperCase();
  const hasStats = status === 'COMPLETED';

  return (
    <div className="rounded-xl border border-blue-100 bg-white p-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
      <div className="flex items-center justify-between gap-2">
        <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0b1736] dark:text-white">
          <Shield className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
          <span>VirusTotal API v3</span>
        </h4>
        <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[status] || STATUS_BADGE.UNAVAILABLE}`}>
          {status}
        </span>
      </div>

      {vt.error && (
        <p className="mt-2.5 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600 dark:bg-[#071329] dark:text-slate-300">
          {vt.error}
        </p>
      )}

      {hasStats && (
        <dl className="mt-3 grid grid-cols-2 gap-2.5 text-[11px]">
          <div><dt className="text-slate-500">Malicious</dt><dd className="font-bold text-red-600 dark:text-red-400">{vt.malicious ?? 'N/A'}</dd></div>
          <div><dt className="text-slate-500">Suspicious</dt><dd className="font-bold text-amber-700 dark:text-amber-300">{vt.suspicious ?? 'N/A'}</dd></div>
          <div><dt className="text-slate-500">Harmless</dt><dd className="font-semibold text-emerald-700 dark:text-emerald-300">{vt.harmless ?? 'N/A'}</dd></div>
          <div><dt className="text-slate-500">Undetected</dt><dd className="font-semibold">{vt.undetected ?? 'N/A'}</dd></div>
          <div><dt className="text-slate-500">Reputation</dt><dd className="font-mono font-semibold">{vt.reputation ?? 'N/A'}</dd></div>
          <div><dt className="text-slate-500">Country</dt><dd className="font-semibold">{vt.country || 'N/A'}</dd></div>
          <div><dt className="text-slate-500">ASN</dt><dd className="font-mono font-semibold">{vt.asn ?? 'N/A'}</dd></div>
          <div><dt className="text-slate-500">AS Owner</dt><dd className="truncate font-semibold">{vt.as_owner || 'N/A'}</dd></div>
          <div><dt className="text-slate-500">Network</dt><dd className="font-mono font-semibold">{vt.network || 'N/A'}</dd></div>
          <div>
            <dt className="text-slate-500">Last Analysis</dt>
            <dd className="font-semibold">
              {vt.last_analysis_date ? new Date(vt.last_analysis_date).toLocaleString() : 'N/A'}
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}
