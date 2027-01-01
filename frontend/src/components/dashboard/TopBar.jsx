import React, { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import BrandLogo from '../shared/BrandLogo.jsx';
import ThemeToggle from '../auth/ThemeToggle.jsx';
import GlobalSearch from './GlobalSearch.jsx';
import UserProfileMenu from './UserProfileMenu.jsx';

export default function TopBar({
  onOpenMobileSidebar,
  searchQuery,
  onSearchChange,
  onClearSearch,
  notifications = [],
  userDisplayName,
  userEmail,
  userInitials,
  userRole,
  userAvatarUrl = '',
  onOpenProfile,
  onSignOut,
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-blue-100/90 bg-white/90 px-4 py-2.5 backdrop-blur-xl transition-colors sm:px-6 md:flex md:h-16 md:items-center md:py-0 dark:border-[#087BFF]/20 dark:bg-[#061329]/90">
      <div className="flex w-full flex-wrap items-center justify-between gap-3">
        {/* Mobile: Logo button opens drawer; Desktop: empty left spacer so GlobalSearch centers cleanly */}
        <div className="flex items-center">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation menu"
            className="inline-flex items-center gap-2 rounded-lg p-1 text-[#0b1736] transition hover:bg-blue-50 lg:hidden dark:text-white dark:hover:bg-[#0D2545]"
          >
            <BrandLogo variant="icon" className="h-8 w-8" />
          </button>
        </div>

        {/* Center: Global Search */}
        <div className="order-3 w-full md:order-2 md:max-w-sm lg:max-w-md">
          <GlobalSearch
            value={searchQuery}
            onChange={onSearchChange}
            onClear={onClearSearch}
          />
        </div>

        {/* Right: Theme Switch + Notifications + Full Profile Pill */}
        <div className="order-2 flex items-center gap-2.5 md:order-3">
          <ThemeToggle />

          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-expanded={notifOpen}
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-blue-200/80 bg-white/90 text-slate-600 transition hover:border-[#087BFF] hover:text-[#0866E9] dark:border-[#087BFF]/35 dark:bg-[#0B1932] dark:text-slate-300 dark:hover:border-[#43D9F5] dark:hover:text-[#43D9F5]"
            >
              <Bell className="h-4 w-4" />
              {notifications.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                  {notifications.length > 9 ? '9+' : notifications.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-blue-100 bg-white p-3 shadow-xl dark:border-[#087BFF]/30 dark:bg-[#071329]">
                <div className="flex items-center justify-between border-b border-blue-100 pb-2 dark:border-[#087BFF]/20">
                  <span className="text-xs font-bold text-[#0b1736] dark:text-white">
                    Notifications
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {notifications.length} recent
                  </span>
                </div>
                {notifications.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    No new SOC alerts or activity notifications.
                  </p>
                ) : (
                  <ul className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                    {notifications.slice(0, 5).map((item, idx) => (
                      <li
                        key={`${item.reference || item.title}-${idx}`}
                        className="rounded-xl bg-[#F5F8FF] p-2 text-xs dark:bg-[#0B1932]"
                      >
                        <p className="truncate font-semibold text-[#0b1736] dark:text-slate-100">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                          {item.module}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <UserProfileMenu
            displayName={userDisplayName}
            email={userEmail}
            initials={userInitials}
            role={userRole}
            avatarUrl={userAvatarUrl}
            onOpenProfile={onOpenProfile}
            onSignOut={onSignOut}
          />
        </div>
      </div>
    </header>
  );
}
