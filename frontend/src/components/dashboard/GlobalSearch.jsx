import React, { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';

export default function GlobalSearch({ value, onChange, onClear }) {
  const inputRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="relative w-full max-w-md">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
      />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search incidents, indicators, logs..."
        aria-label="Filter dashboard events and activities"
        className="w-full rounded-xl border border-blue-200/80 bg-[#F5F8FF] py-2 pr-20 pl-10 text-xs text-[#0b1736] placeholder-slate-400 transition outline-none focus:border-[#087BFF] focus:bg-white focus:ring-2 focus:ring-[#087BFF]/15 sm:text-sm dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:placeholder-slate-400 dark:focus:border-[#43D9F5] dark:focus:bg-[#0D2142] dark:focus:ring-[#43D9F5]/20"
      />
      <div className="absolute top-1/2 right-2.5 flex -translate-y-1/2 items-center gap-1.5">
        {value && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear search"
            className="rounded p-0.5 text-slate-400 hover:text-[#087BFF] dark:hover:text-[#43D9F5]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <kbd className="hidden rounded-md border border-blue-200/80 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 sm:inline-block dark:border-[#087BFF]/35 dark:bg-[#071329] dark:text-slate-300">
          Ctrl + K
        </kbd>
      </div>
    </div>
  );
}
