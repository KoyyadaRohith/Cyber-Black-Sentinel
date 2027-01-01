import React, { useEffect, useState } from 'react';
import { Bookmark, X } from 'lucide-react';

export default function AddToWatchlistModal({ open, defaultName = '', tool, operation, onSave, onClose }) {
  const [name, setName] = useState(defaultName);

  useEffect(() => {
    if (open) setName(defaultName);
  }, [open, defaultName]);

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave(name.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-2xl border border-blue-200 bg-white p-6 shadow-2xl dark:border-[#087BFF]/35 dark:bg-[#061329]"
      >
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#0b1736] dark:text-white">
            <Bookmark className="h-4.5 w-4.5 text-[#0866E9] dark:text-[#43D9F5]" />
            <span>Add to Watchlist</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-blue-50 dark:hover:bg-[#0D2545]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Save this <strong>{tool}</strong> ({operation}) result with a custom name. Passwords, keys, and secrets are never saved.
        </p>

        <div>
          <label htmlFor="decode-wl-name" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Custom Name
          </label>
          <input
            id="decode-wl-name"
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Suspicious Base64 Header"
            className="w-full rounded-xl border border-blue-200 bg-[#F5F8FF] px-3 py-2 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white"
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-blue-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-[#087BFF]/30 dark:text-slate-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="cbs-btn-primary rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
          >
            Save to Watchlist
          </button>
        </div>
      </form>
    </div>
  );
}
