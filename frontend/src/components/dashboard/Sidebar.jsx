import React from 'react';
import { LogOut, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import BrandLogo from '../shared/BrandLogo.jsx';
import SidebarNavigation from './SidebarNavigation.jsx';

export default function Sidebar({
  activeId = 'dashboard',
  collapsed = false,
  mobileOpen = false,
  onCloseMobile,
  onToggleDesktopSidebar,
  onSelectModule,
  onSignOut,
}) {

  const sidebarBody = (isMobileDrawer = false) => {
    const isCompact = !isMobileDrawer && collapsed;
    return (
      <div className="flex h-full flex-col bg-white text-[#0b1736] transition-colors duration-300 dark:bg-gradient-to-b dark:from-[#061329] dark:via-[#091B35] dark:to-[#0D2545] dark:text-white">
        {/* Top Branding + Right-Side Collapse/Expand Symbol */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-blue-100/90 px-4 dark:border-white/10 ${
            isCompact ? 'justify-center gap-1 px-2' : 'justify-between gap-2'
          }`}
        >
          <div className={`flex min-w-0 items-center ${isCompact ? 'gap-0' : 'gap-3'}`}>
            <BrandLogo
              variant="icon"
              className={isCompact ? 'h-8 w-8 shrink-0' : 'h-10 w-10 shrink-0'}
            />
            {!isCompact && (
              <div className="min-w-0 leading-snug">
                <span className="block truncate text-[15px] font-bold tracking-tight text-[#0b1736] dark:text-white">
                  Cyber Black Sentinel
                </span>
                <span className="block text-[10.5px] leading-tight text-slate-500 dark:text-blue-200/80">
                  Central Management System in
                  <br />
                  Security Operations
                </span>
              </div>
            )}
          </div>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation drawer"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#0866E9] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleDesktopSidebar}
              title={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
              className="shrink-0 rounded-lg border border-blue-200/40 bg-blue-50/40 p-1.5 text-slate-600/80 transition hover:border-[#087BFF]/50 hover:bg-[#EAF2FF]/70 hover:text-[#0866E9] dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300/75 dark:hover:border-[#43D9F5]/40 dark:hover:bg-white/10 dark:hover:text-[#43D9F5]"
            >
              {isCompact ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Sections */}
        <SidebarNavigation
          activeId={activeId}
          collapsed={isCompact}
          onSelectModule={(item) => {
            onSelectModule(item);
            if (isMobileDrawer) onCloseMobile();
          }}
        />

        {/* Bottom Direct Sign Out Action */}
        <div className="border-t border-blue-100/90 p-3 dark:border-white/10">
          <button
            type="button"
            onClick={onSignOut}
            title={isCompact ? 'Sign Out' : undefined}
            className={`flex w-full items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-600 transition hover:border-red-300 hover:bg-red-100 dark:border-red-400/20 dark:bg-red-500/10 dark:text-red-300 dark:hover:border-red-400/40 dark:hover:bg-red-500/20 dark:hover:text-red-200 ${
              isCompact ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="h-4.5 w-4.5 shrink-0" />
            {!isCompact && <span>Sign Out</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Fixed Full-Height Sidebar + Layout Spacer */}
      <div
        aria-hidden="true"
        className={`hidden shrink-0 transition-[width] duration-200 lg:block ${
          collapsed ? 'w-20' : 'w-72'
        }`}
      />
      <aside
        className={`fixed top-0 left-0 z-40 hidden h-dvh border-r border-blue-100/90 transition-[width] duration-200 lg:block dark:border-blue-900/30 ${
          collapsed ? 'w-20' : 'w-72'
        }`}
      >
        {sidebarBody(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {sidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
