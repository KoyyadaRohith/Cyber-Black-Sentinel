import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.jsx';

export default function ThemeSwitch() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
      data-testid="theme-switch"
      className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50/80 p-1 text-[#0b1736] transition-all duration-300 hover:border-blue-300 dark:border-blue-500/35 dark:bg-[#091834] dark:text-slate-200"
    >
      <span
        className={`inline-flex h-7 w-8 items-center justify-center rounded-full transition-all duration-200 ${
          !isDark
            ? 'bg-blue-600 text-white shadow-xs'
            : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        <Sun className="h-4 w-4" />
      </span>
      <span
        className={`inline-flex h-7 w-8 items-center justify-center rounded-full transition-all duration-200 ${
          isDark
            ? 'bg-blue-600 text-white shadow-xs'
            : 'text-slate-500 hover:text-slate-800'
        }`}
      >
        <Moon className="h-4 w-4" />
      </span>
    </button>
  );
}
