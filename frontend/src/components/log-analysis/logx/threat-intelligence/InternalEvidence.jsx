import React from 'react';
import { AlertTriangle, Database } from 'lucide-react';

const REQUIRED_NOTICE = 'N/A does not indicate zero risk. Evaluate internal activity evidence separately.';

export default function InternalEvidence({ data }) {
  const internal = data || {};
  const srcCount = Number(internal.source_occurrences ?? 0);
  const dstCount = Number(internal.destination_occurrences ?? 0);
  const totalCount = Number(internal.total_occurrences ?? srcCount + dstCount);
  const findings = internal.related_findings || [];

  return (
    <div className="rounded-xl border border-blue-100 bg-white p-4 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
      <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#0b1736] dark:text-white">
        <Database className="h-4 w-4 text-[#0866E9] dark:text-[#43D9F5]" />
        <span>Internal Sentinel Evidence</span>
      </h4>

      <dl className="mt-3 grid grid-cols-3 gap-2.5 text-[11px]">
        <div className="rounded-lg bg-[#F5F8FF] p-2.5 dark:bg-[#071329]">
          <dt className="text-slate-500">Source Events</dt>
          <dd className="mt-0.5 text-base font-extrabold text-[#0b1736] dark:text-white">{srcCount}</dd>
        </div>
        <div className="rounded-lg bg-[#F5F8FF] p-2.5 dark:bg-[#071329]">
          <dt className="text-slate-500">Destination Events</dt>
          <dd className="mt-0.5 text-base font-extrabold text-[#0b1736] dark:text-white">{dstCount}</dd>
        </div>
        <div className="rounded-lg bg-[#F5F8FF] p-2.5 dark:bg-[#071329]">
          <dt className="text-slate-500">Total Occurrences</dt>
          <dd className="mt-0.5 text-base font-extrabold text-[#0866E9] dark:text-[#43D9F5]">{totalCount}</dd>
        </div>
      </dl>

      {findings.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Related Security Findings ({findings.length})
          </p>
          <ul className="space-y-1.5">
            {findings.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-2 rounded-lg bg-[#F5F8FF] px-3 py-1.5 text-[11px] dark:bg-[#071329]">
                <span className="truncate font-medium text-[#0b1736] dark:text-slate-200">{f.title}</span>
                <span className="shrink-0 font-bold uppercase text-[#0866E9] dark:text-[#43D9F5]">{f.severity}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-[11px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>{internal.notice || REQUIRED_NOTICE}</span>
      </p>
    </div>
  );
}
