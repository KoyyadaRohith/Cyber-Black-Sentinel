import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';

export default function VerificationStatus({
  status = 'loading',
  title,
  message,
  primaryTo = '/login',
  primaryLabel = 'Go to Sign In',
  secondaryTo = '/signup',
  secondaryLabel = 'Back to Sign Up',
}) {
  const prefersReduced = useReducedMotion();

  if (status === 'loading') {
    return (
      <div className="py-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#087BFF]/30 bg-[#EAF2FF] text-[#087BFF] dark:border-[#43D9F5]/35 dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
        <h1 className="mt-5 text-2xl font-bold text-[#0b1736] dark:text-white">
          Verifying Email...
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Confirming your verification link with Supabase Auth.
        </p>
      </div>
    );
  }

  const isSuccess = status === 'success';

  return (
    <div className="py-4 text-center">
      <motion.div
        initial={prefersReduced ? false : { scale: 0.75, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full border ${
          isSuccess
            ? 'border-emerald-400/60 bg-emerald-50 text-emerald-600 shadow-[0_0_32px_rgba(16,185,129,0.28)] dark:border-emerald-400/50 dark:bg-emerald-500/15 dark:text-emerald-400 dark:shadow-[0_0_36px_rgba(16,185,129,0.4)]'
            : 'border-amber-400/60 bg-amber-50 text-amber-600 shadow-[0_0_28px_rgba(245,158,11,0.2)] dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-300'
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 className="h-10 w-10" />
        ) : (
          <AlertTriangle className="h-10 w-10" />
        )}
      </motion.div>

      <h1 className="mt-6 text-2xl font-extrabold tracking-tight text-[#0b1736] sm:text-3xl dark:text-white">
        {title}
      </h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {message}
      </p>

      <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link
          to={primaryTo}
          className="cbs-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold sm:w-auto"
        >
          <span>{primaryLabel}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
        {!isSuccess && (
          <Link
            to={secondaryTo}
            className="inline-flex w-full items-center justify-center rounded-xl border border-blue-200/90 bg-white/80 px-5 py-3 text-sm font-semibold text-[#0b1736] transition hover:border-[#087BFF] hover:bg-blue-50 sm:w-auto dark:border-[#087BFF]/35 dark:bg-[#0B1932]/80 dark:text-white dark:hover:border-[#43D9F5] dark:hover:bg-[#13294B]"
          >
            {secondaryLabel}
          </Link>
        )}
      </div>
    </div>
  );
}
