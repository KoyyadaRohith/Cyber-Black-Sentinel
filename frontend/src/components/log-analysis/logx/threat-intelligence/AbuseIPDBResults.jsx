import React from 'react';
import { AlertOctagon } from 'lucide-react';

const STATUS_BADGE = {
  COMPLETED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  NOT_FOUND: 'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300',
  SKIPPED: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  NOT_CONFIGURED: 'bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300',
  RATE_LIMITED: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  FAILED: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  UNAVAILABLE: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
};

export default function AbuseIPDBResults({ data }) {
  const ab = data || {};
  const status = String(ab.status || 'UNAVAILABLE').toUpperCase();
  const hasStats = status === 'COMPLETED';

  return (
    <div className="rounded-xl border border-blue-100 bg-white p-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
      <div className="flex items-center justify-between gap-2">
        <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0b1736] dark:text-white">
          <AlertOctagon className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
          <span>AbuseIPDB API v2</span>
        </h4>
        <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[status] || STATUS_BADGE.UNAVAILABLE}`}>
          {status}
        </span>
      </div>

      {ab.error && (
        <p className="mt-2.5 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600 dark:bg-[#071329] dark:text-slate-300">
          {ab.error}
        </p>
      )}

      {hasStats && (
        <dl className="mt-3 grid grid-cols-2 gap-2.5 text-[11px]">
          <div>
            <dt className="text-slate-500">Confidence Score</dt>
            <dd className="font-bold text-[#0b1736] dark:text-white">
              {ab.abuse_confidence_score != null ? `${ab.abuse_confidence_score}%` : 'N/A'}
            </dd>
          </div>
          <div><dt className="text-slate-500">Total Reports</dt><dd className="font-bold">{ab.total_reports ?? 'N/A'}</dd></div>
          <div><dt className="text-slate-500">Distinct Reporters</dt><dd className="font-semibold">{ab.distinct_users ?? 'N/A'}</dd></div>
          <div><dt className="text-slate-500">Country</dt><dd className="font-semibold">{ab.country_code || 'N/A'}</dd></div>
          <div><dt className="text-slate-500">ISP</dt><dd className="truncate font-semibold">{ab.isp || 'N/A'}</dd></div>
          <div><dt className="text-slate-500">Usage Type</dt><dd className="truncate font-semibold">{ab.usage_type || 'N/A'}</dd></div>
          <div><dt className="text-slate-500">Domain</dt><dd className="truncate font-mono font-semibold">{ab.domain || 'N/A'}</dd></div>
          <div>
            <dt className="text-slate-500">Last Reported</dt>
            <dd className="font-semibold">
              {ab.last_reported_at ? new Date(ab.last_reported_at).toLocaleString() : 'N/A'}
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}
