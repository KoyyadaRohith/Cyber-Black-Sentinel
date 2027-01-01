import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Eye,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  removeFromWatchlist,
  updateWatchlistItem,
} from '../../services/watchlistService.js';

const PRIORITY_BADGE = {
  High: 'bg-red-100 text-red-700 border-red-200 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/35',
  Medium: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/35',
  Low: 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/35',
};

const STATUS_BADGE = {
  Monitoring: 'bg-blue-100 text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]',
  Escalated: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  Resolved: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
};

export default function WatchlistPanel({ items = [], onChange }) {
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [viewingItem, setViewingItem] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [editForm, setEditForm] = useState({ priority: 'Medium', status: 'Monitoring', notes: '' });
  const [deletingItem, setDeletingItem] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (priorityFilter && it.priority !== priorityFilter) return false;
      if (!q) return true;
      return [it.indicator, it.type, it.title, it.notes, it.source]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [items, search, priorityFilter]);

  const openEdit = (it) => {
    setEditingItem(it);
    setEditForm({
      priority: it.priority || 'Medium',
      status: it.status || 'Monitoring',
      notes: it.notes || '',
    });
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editingItem) return;
    const next = updateWatchlistItem(editingItem.id, editForm);
    onChange?.(next);
    setEditingItem(null);
  };

  const handleConfirmDelete = () => {
    if (!deletingItem) return;
    const next = removeFromWatchlist(deletingItem.id);
    onChange?.(next);
    if (viewingItem?.id === deletingItem.id) setViewingItem(null);
    setDeletingItem(null);
  };

  return (
    <section className="cbs-dash-panel rounded-2xl border border-blue-200/80 bg-white p-5 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-[#0b1736] dark:text-white">
            <Bookmark className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
            <span>Watchlist ({items.length})</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Saved threat intelligence findings stored locally in your browser. View, edit notes/priority, or delete anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search indicator, note..."
              className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] py-1.5 pr-3 pl-8 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
            />
          </div>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter watchlist by priority"
            className="rounded-xl border border-blue-200/80 bg-[#F5F8FF] px-3 py-1.5 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
          >
            <option value="">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-blue-200 p-10 text-center text-xs text-slate-500 dark:border-[#087BFF]/25 dark:text-slate-400">
            <Bookmark className="mx-auto mb-2 h-7 w-7 text-[#0866E9]/50" />
            No watchlist entries yet. Run an investigation and click <strong>Add to Watchlist</strong> to save findings here.
          </div>
        ) : (
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-blue-100 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="pb-2.5 pr-4">Indicator</th>
                <th className="pb-2.5 pr-3">Type</th>
                <th className="pb-2.5 pr-3">Priority</th>
                <th className="pb-2.5 pr-3">Status</th>
                <th className="pb-2.5 pr-4">Notes</th>
                <th className="pb-2.5 pr-4">Added</th>
                <th className="pb-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {filtered.map((it) => (
                <tr key={it.id} className="hover:bg-[#F5F8FF]/85 dark:hover:bg-white/5">
                  <td className="py-3 pr-4 font-mono font-semibold text-[#0b1736] dark:text-white">
                    {it.indicator}
                  </td>
                  <td className="py-3 pr-3 uppercase text-slate-600 dark:text-slate-300">
                    {it.type}
                  </td>
                  <td className="py-3 pr-3 whitespace-nowrap">
                    <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${PRIORITY_BADGE[it.priority] || PRIORITY_BADGE.Medium}`}>
                      {it.priority}
                    </span>
                  </td>
                  <td className="py-3 pr-3 whitespace-nowrap">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${STATUS_BADGE[it.status] || STATUS_BADGE.Monitoring}`}>
                      {it.status}
                    </span>
                  </td>
                  <td className="max-w-[200px] truncate py-3 pr-4 text-slate-600 dark:text-slate-300" title={it.notes || ''}>
                    {it.notes || '—'}
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap text-slate-500 dark:text-slate-400">
                    {it.createdAt ? new Date(it.createdAt).toLocaleString() : '—'}
                  </td>
                  <td className="py-3 whitespace-nowrap">
                    <div className="inline-flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setViewingItem(it)}
                        className="inline-flex items-center gap-1 font-semibold text-[#0866E9] hover:underline dark:text-[#43D9F5]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(it)}
                        className="inline-flex items-center gap-1 font-semibold text-amber-600 hover:underline dark:text-amber-400"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingItem(it)}
                        className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline dark:text-red-400"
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

      {/* View Modal */}
      {viewingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-blue-200 bg-white shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]">
            <div className="flex items-center justify-between border-b border-blue-100 px-5 py-4 dark:border-[#087BFF]/25">
              <div>
                <h4 className="font-mono text-base font-bold text-[#0b1736] dark:text-white">
                  {viewingItem.indicator}
                </h4>
                <p className="text-[11px] text-slate-500">
                  {viewingItem.title} · Source: {viewingItem.source}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingItem(null)}
                aria-label="Close watchlist details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 dark:hover:bg-[#0D2545]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-[#F5F8FF] p-3 dark:bg-[#0B1932]">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">Type</p>
                  <p className="mt-0.5 font-bold uppercase text-[#0b1736] dark:text-white">{viewingItem.type}</p>
                </div>
                <div className="rounded-xl bg-[#F5F8FF] p-3 dark:bg-[#0B1932]">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">Priority</p>
                  <p className="mt-0.5 font-bold text-[#0b1736] dark:text-white">{viewingItem.priority}</p>
                </div>
                <div className="rounded-xl bg-[#F5F8FF] p-3 dark:bg-[#0B1932]">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">Status</p>
                  <p className="mt-0.5 font-bold text-[#0b1736] dark:text-white">{viewingItem.status}</p>
                </div>
              </div>
              <div className="rounded-xl border border-blue-100 bg-[#F5F8FF]/70 p-3.5 dark:border-[#087BFF]/25 dark:bg-[#0B1932]">
                <p className="text-[10px] font-semibold uppercase text-slate-500">Analyst Notes</p>
                <p className="mt-1 text-slate-700 dark:text-slate-200">{viewingItem.notes || 'No notes added.'}</p>
              </div>
              {viewingItem.snapshot && (
                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-[#0b1736] dark:text-white">
                    Saved Investigation Snapshot
                  </p>
                  <pre className="max-h-72 overflow-auto rounded-xl border border-blue-100 bg-slate-950 p-3.5 font-mono text-[11px] text-blue-100">
                    {JSON.stringify(viewingItem.snapshot, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md space-y-4 rounded-2xl border border-blue-200 bg-white p-6 shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]"
          >
            <h4 className="text-base font-bold text-[#0b1736] dark:text-white">
              Edit Watchlist Entry
            </h4>
            <p className="font-mono text-xs text-slate-500">{editingItem.indicator}</p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">Priority</label>
                <select
                  value={editForm.priority}
                  onChange={(e) => setEditForm((f) => ({ ...f, priority: e.target.value }))}
                  className="w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-2 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}
                  className="w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-2 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
                >
                  <option value="Monitoring">Monitoring</option>
                  <option value="Escalated">Escalated</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
            </div>
            <div className="text-xs">
              <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">Notes</label>
              <textarea
                rows={3}
                value={editForm.notes}
                onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Add investigation context or follow-up notes..."
                className="w-full rounded-xl border border-blue-200 bg-[#F5F8FF] p-3 outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-xl border border-blue-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-[#087BFF]/30 dark:text-slate-200"
              >
                Cancel
              </button>
              <button type="submit" className="cbs-btn-primary rounded-xl px-4 py-2 text-xs font-semibold">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-blue-200 bg-white p-6 shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]">
            <h4 className="text-base font-bold text-[#0b1736] dark:text-white">
              Remove from Watchlist?
            </h4>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Permanently remove <strong className="font-mono">{deletingItem.indicator}</strong> from your Watchlist?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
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
