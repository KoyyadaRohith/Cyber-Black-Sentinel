import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import AmbientBackground from '../motion/AmbientBackground.jsx';
import ThemeToggle from './ThemeToggle.jsx';

export default function AuthLayout({ children, maxWidth = 'max-w-6xl', showHeader = true }) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-[#F4F8FF] text-[#0b1736] transition-colors duration-300 lg:h-dvh lg:overflow-hidden dark:bg-[#030817] dark:text-slate-100">
      <AmbientBackground />

      {showHeader && (
        <header className={`relative z-20 mx-auto flex w-full ${maxWidth} shrink-0 items-center justify-between px-4 pt-3 pb-1 sm:px-6 sm:pt-4 lg:px-8`}>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-[#0b1736] backdrop-blur-md transition hover:border-[#087BFF] hover:text-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932]/80 dark:text-slate-200 dark:hover:border-[#43D9F5] dark:hover:text-[#43D9F5]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>

          <ThemeToggle />
        </header>
      )}

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-3 sm:px-6 lg:px-8 lg:py-2">
        <div className={`w-full ${maxWidth}`}>{children}</div>
      </main>
    </div>
  );
}
