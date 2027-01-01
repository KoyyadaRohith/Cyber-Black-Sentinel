import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, User } from 'lucide-react';

export default function UserProfileMenu({
  displayName,
  email,
  initials,
  role,
  avatarUrl = '',
  onOpenProfile,
  onSignOut,
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Account menu"
        className="flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/90 py-1 pr-3 pl-1 text-left transition hover:border-[#087BFF] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:hover:border-[#43D9F5]"
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={`${displayName} avatar`}
            className="h-7 w-7 shrink-0 rounded-full border border-blue-200/70 object-cover dark:border-[#087BFF]/40"
          />
        ) : (
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0866E9] to-[#00B9E8] text-xs font-bold text-white">
            {initials}
          </div>
        )}
        <div className="hidden min-w-0 sm:block">
          <span className="block max-w-[140px] truncate text-xs font-semibold text-[#0b1736] dark:text-white">
            {displayName}
          </span>
        </div>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform dark:text-slate-300 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-blue-100 bg-white p-2 shadow-xl dark:border-[#087BFF]/30 dark:bg-[#071329]">
          <div className="border-b border-blue-100 px-3 py-2.5 dark:border-[#087BFF]/20">
            <p className="truncate text-sm font-bold text-[#0b1736] dark:text-white">
              {displayName}
            </p>
            {email && (
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{email}</p>
            )}
            {role && (
              <span className="mt-1.5 inline-block rounded-full bg-[#EAF2FF] px-2 py-0.5 text-[10px] font-semibold text-[#0866E9] dark:bg-[#087BFF]/20 dark:text-[#43D9F5]">
                {role}
              </span>
            )}
          </div>

          <div className="mt-1 space-y-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenProfile();
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-blue-50 hover:text-[#0866E9] dark:text-slate-200 dark:hover:bg-[#0D2545] dark:hover:text-[#43D9F5]"
            >
              <User className="h-3.5 w-3.5" />
              <span>Profile</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
