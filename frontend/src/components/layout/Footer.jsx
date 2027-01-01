import React from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from '../shared/BrandLogo.jsx';

export default function Footer() {
  return (
    <footer className="relative z-10 border-t border-blue-100/60 bg-white/80 backdrop-blur-xl transition-colors duration-300 dark:border-[#087BFF]/15 dark:bg-[#030817]/85">
      {/* Theme-matched top neon glow line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 left-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#087BFF]/65 to-transparent shadow-[0_1px_10px_rgba(8,123,255,0.3)] dark:via-[#43D9F5]/90 dark:shadow-[0_0_12px_rgba(67,217,245,0.7),0_1px_18px_rgba(8,123,255,0.5)]"
      />

      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 py-8 text-slate-600 sm:flex-row sm:px-6 lg:px-8 dark:text-slate-300">
        <Link to="/" className="inline-flex items-center">
          <BrandLogo variant="full" className="h-14 w-auto" />
        </Link>

        <div className="flex flex-col items-center gap-1 text-center sm:items-end sm:text-right">
          <p className="text-base font-bold tracking-tight text-[#0b1736] sm:text-lg dark:text-white">
            © {new Date().getFullYear()} Cyber Black Sentinel
          </p>
          <p className="text-xs font-medium text-slate-600 sm:text-sm dark:text-slate-300">
            Central Management System in Security Operations
          </p>
        </div>
      </div>
    </footer>
  );
}
