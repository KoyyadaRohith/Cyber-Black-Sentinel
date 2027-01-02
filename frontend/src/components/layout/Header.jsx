import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { NAV_LINKS } from '../../data/siteContent.js';
import BrandLogo from '../shared/BrandLogo.jsx';
import ThemeSwitch from './ThemeSwitch.jsx';

const SECTION_PATH_MAP = [
  { id: 'home', path: '/' },
  { id: 'about', path: '/about' },
  { id: 'features', path: '/features' },
  { id: 'how-it-works', path: '/how-it-works' },
  { id: 'faq', path: '/faq' },
];

export default function Header({ onOpenNotice }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const [activePath, setActivePath] = useState(pathname || '/');
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    setActivePath(pathname || '/');
  }, [pathname]);

  useEffect(() => {
    const isLandingRoute = SECTION_PATH_MAP.some((s) => s.path === pathname);
    if (!isLandingRoute) return undefined;

    let rafId = null;
    const updateActiveOnScroll = () => {
      rafId = null;
      const doc = document.documentElement;
      // Ensure the final section highlights when scrolled near the bottom of the page
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 40) {
        const last = SECTION_PATH_MAP[SECTION_PATH_MAP.length - 1];
        if (document.getElementById(last.id)) {
          setActivePath(last.path);
          return;
        }
      }

      const probeY = window.scrollY + 140;
      let current = '/';
      for (const sec of SECTION_PATH_MAP) {
        const el = document.getElementById(sec.id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top + window.scrollY;
        if (probeY >= top) {
          current = sec.path;
        }
      }
      setActivePath(current);
    };

    const handleScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateActiveOnScroll);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [pathname]);

  return (
    <motion.header
      initial={prefersReduced ? false : { y: -12, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="sticky top-0 z-40 border-b border-blue-100/60 bg-white/80 backdrop-blur-xl transition-colors duration-300 dark:border-[#087BFF]/15 dark:bg-[#030817]/80"
    >
      {/* Theme-matched bottom neon glow line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 left-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#087BFF]/65 to-transparent shadow-[0_1px_10px_rgba(8,123,255,0.3)] dark:via-[#43D9F5]/90 dark:shadow-[0_0_12px_rgba(67,217,245,0.7),0_1px_18px_rgba(8,123,255,0.5)]"
      />
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 lg:px-8">
        {/* Left: Official Shield Logo + Wordmark */}
        <Link to="/" className="min-w-0 shrink">
          <BrandLogo variant="compact" showSubtitle />
        </Link>

        {/* Center: 5 Navigation Links with scroll-synced active underline */}
        <nav aria-label="Main navigation" className="hidden items-center gap-5 lg:flex xl:gap-7">
          {NAV_LINKS.map((item) => {
            const isItemActive = activePath === item.to;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setActivePath(item.to)}
                className={`relative py-1 whitespace-nowrap text-sm font-medium transition-colors duration-200 ${
                  isItemActive
                    ? 'text-[#087BFF] dark:text-[#43D9F5]'
                    : 'text-slate-600 hover:text-[#087BFF] dark:text-slate-300 dark:hover:text-[#43D9F5]'
                }`}
              >
                <span>{item.label}</span>
                {isItemActive && (
                  <motion.span
                    layoutId="cbs-nav-indicator"
                    className="absolute right-0 -bottom-0.5 left-0 h-0.5 rounded-full bg-gradient-to-r from-[#087BFF] to-[#43D9F5]"
                  />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Right: Theme Switch */}
        <div className="hidden items-center lg:flex">
          <ThemeSwitch />
        </div>

        {/* Mobile controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:hidden">
          <ThemeSwitch />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="rounded-lg border border-blue-100 p-2 text-slate-700 hover:bg-blue-50 dark:border-[#087BFF]/30 dark:text-slate-200 dark:hover:bg-[#0B1932]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-t border-blue-100 bg-white/95 px-4 py-4 backdrop-blur-xl dark:border-[#087BFF]/20 dark:bg-[#071329]/95 lg:hidden">
          <nav className="flex flex-col gap-3">
            {NAV_LINKS.map((item) => {
              const isItemActive = activePath === item.to;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => {
                    setActivePath(item.to);
                    setMobileOpen(false);
                  }}
                  className={`text-sm font-medium transition-colors ${
                    isItemActive
                      ? 'text-[#087BFF] dark:text-[#43D9F5]'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </div>
      )}
    </motion.header>
  );
}
