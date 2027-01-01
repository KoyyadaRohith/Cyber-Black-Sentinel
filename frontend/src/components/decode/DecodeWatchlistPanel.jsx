import React, { useMemo, useState } from 'react';
import { Bookmark, Eye, Search, Trash2, X } from 'lucide-react';
import { removeDecodeWatchlistItem } from '../../services/decode/decodeStorageService.js';

export default function DecodeWatchlistPanel({ items = [], onChange }) {
  const [search, setSearch] = useState('');
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) =>
      [it.name, it.tool, it.operation, it.value]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [items, search]);

  const handleConfirmDelete = () => {
    if (!deleting) return;
    const next = removeDecodeWatchlistItem(deleting.id);
    onChange?.(next);
    if (viewing?.id === deleting.id) setViewing(null);
    setDeleting(null);
  };

  return (
    <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#0b1736] dark:text-white">
            <Bookmark className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
            <span>Watchlist ({items.length})</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Saved non-sensitive results kept across page refreshes. Passwords, keys, and decrypted plaintext are never stored.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved items..."
            className="w-full rounded-xl border border-blue-200/80 bg-[#F5F8FF] py-1.5 pr-3 pl-8 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
          />
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 p-10 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
            <Bookmark className="mx-auto mb-2 h-7 w-7 text-[#0866E9]/50" />
            No saved watchlist items yet. Use <strong>Add to Watchlist</strong> inside any Decode tool to save a result with a custom name.
          </div>
        ) : (
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="pb-2.5 pr-4">Name</th>
                <th className="pb-2.5 pr-4">Tool</th>
                <th className="pb-2.5 pr-4">Operation</th>
                <th className="pb-2.5 pr-4">Saved At</th>
                <th className="pb-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {filtered.map((it) => (
                <tr key={it.id} className="hover:bg-[#F5F8FF]/85 dark:hover:bg-white/5">
                  <td className="py-3 pr-4 font-semibold text-[#0b1736] dark:text-white">{it.name}</td>
                  <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{it.tool}</td>
                  <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{it.operation}</td>
                  <td className="py-3 pr-4 whitespace-nowrap text-slate-500 dark:text-slate-400">
                    {it.createdAt ? new Date(it.createdAt).toLocaleString() : '—'}
                  </td>
                  <td className="py-3 whitespace-nowrap">
                    <div className="inline-flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setViewing(it)}
                        className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(it)}
                        className="inline-flex cursor-pointer items-center gap-1 font-semibold text-red-600 hover:underline dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-2xl border border-blue-200 bg-white shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]">
            <div className="flex items-center justify-between border-b border-blue-100 px-5 py-4 dark:border-[#087BFF]/25">
              <div>
                <h3 className="text-base font-bold text-[#0b1736] dark:text-white">{viewing.name}</h3>
                <p className="text-[11px] text-slate-500">
                  {viewing.tool} · {viewing.operation} ·{' '}
                  {viewing.createdAt ? new Date(viewing.createdAt).toLocaleString() : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewing(null)}
                aria-label="Close watchlist item"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 dark:hover:bg-[#0D2545]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-blue-100 bg-[#F5F8FF] p-3.5 font-mono text-xs text-[#0b1736] dark:border-[#087BFF]/20 dark:bg-[#0B1932] dark:text-blue-100">
                {viewing.value}
              </pre>
            </div>
          </div>
        </div>
      )}

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-blue-200 bg-white p-6 shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]">
            <h3 className="text-base font-bold text-[#0b1736] dark:text-white">Delete Watchlist Item?</h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Permanently remove <strong>{deleting.name}</strong> from your Decode Watchlist?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                className="rounded-xl border border-blue-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-[#087BFF]/30 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
