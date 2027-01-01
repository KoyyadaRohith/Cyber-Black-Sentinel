import React, { useMemo, useState } from 'react';
import { Eye, History, Search, Trash2, X } from 'lucide-react';
import {
  clearDecodeHistory,
} from '../../services/decode/decodeStorageService.js';

export default function DecodeHistoryPanel({ items = [], onChange }) {
  const [search, setSearch] = useState('');
  const [viewing, setViewing] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) =>
      [it.operation, it.tool, it.createdAt]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [items, search]);

  const handleClearAll = () => {
    const next = clearDecodeHistory();
    onChange?.(next);
    setViewing(null);
    setConfirmClear(false);
  };

  return (
    <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#0b1736] dark:text-white">
            <History className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
            <span>Investigation History ({items.length})</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Metadata-only log of previous operations. Sensitive inputs, decrypted content, passphrases, and keys are never recorded.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tool or operation..."
              className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] py-1.5 pr-3 pl-8 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
            />
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-500/35 dark:bg-[#0B1932] dark:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear History</span>
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 p-10 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
            <History className="mx-auto mb-2 h-7 w-7 text-[#0866E9]/50" />
            No recorded operations yet. Run any Decode utility to log its metadata here.
          </div>
        ) : (
          <table className="w-full min-w-[580px] text-left text-xs">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="pb-2.5 pr-4">Operation</th>
                <th className="pb-2.5 pr-4">Tool</th>
                <th className="pb-2.5 pr-4">Date / Time</th>
                <th className="pb-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {filtered.map((it) => (
                <tr key={it.id} className="hover:bg-[#F5F8FF]/85 dark:hover:bg-white/5">
                  <td className="py-3 pr-4 font-semibold text-[#0b1736] dark:text-white">{it.operation}</td>
                  <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{it.tool}</td>
                  <td className="py-3 pr-4 whitespace-nowrap text-slate-500 dark:text-slate-400">
                    {it.createdAt ? new Date(it.createdAt).toLocaleString() : '—'}
                  </td>
                  <td className="py-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setViewing(it)}
                      className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>View</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-blue-200 bg-white shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]">
            <div className="flex items-center justify-between border-b border-blue-100 px-5 py-4 dark:border-[#087BFF]/25">
              <h3 className="text-base font-bold text-[#0b1736] dark:text-white">Operation Metadata</h3>
              <button
                type="button"
                onClick={() => setViewing(null)}
                aria-label="Close operation metadata"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 dark:hover:bg-[#0D2545]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <div className="rounded-xl bg-[#F5F8FF] p-3 dark:bg-[#0B1932]">
                <p className="text-[10px] font-semibold uppercase text-slate-500">Tool</p>
                <p className="mt-0.5 font-bold text-[#0b1736] dark:text-white">{viewing.tool}</p>
              </div>
              <div className="rounded-xl bg-[#F5F8FF] p-3 dark:bg-[#0B1932]">
                <p className="text-[10px] font-semibold uppercase text-slate-500">Operation</p>
                <p className="mt-0.5 font-bold text-[#0b1736] dark:text-white">{viewing.operation}</p>
              </div>
              <div className="rounded-xl bg-[#F5F8FF] p-3 dark:bg-[#0B1932]">
                <p className="text-[10px] font-semibold uppercase text-slate-500">Date / Time</p>
                <p className="mt-0.5 font-bold text-[#0b1736] dark:text-white">
                  {viewing.createdAt ? new Date(viewing.createdAt).toLocaleString() : '—'}
                </p>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                For security, raw inputs, decrypted content, passphrases, and encryption keys are never saved in history.
              </p>
            </div>
          </div>
        </div>
      )}

      {confirmClear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-blue-200 bg-white p-6 shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]">
            <h3 className="text-base font-bold text-[#0b1736] dark:text-white">Clear Investigation History?</h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Remove all {items.length} recorded operation metadata entries from Decode Investigation History?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-xl border border-blue-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-[#087BFF]/30 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
