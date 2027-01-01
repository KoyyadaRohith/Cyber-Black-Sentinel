import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { BarChart3, Layers, Lock, ShieldCheck } from 'lucide-react';
import BrandLogo from '../shared/BrandLogo.jsx';

const SECURITY_TILES = [
  { icon: ShieldCheck, label: 'Secure' },
  { icon: BarChart3, label: 'Analyze' },
  { icon: Layers, label: 'Manage' },
  { icon: Lock, label: 'Protect' },
];

export default function AuthBrandPanel({ variant = 'login' }) {
  const prefersReduced = useReducedMotion();
  const isLogin = variant === 'login';

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="relative z-10 mx-auto flex w-full max-w-lg flex-col items-center text-center"
    >
      {/* Restrained electric-blue backlight behind branding panel */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-6 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full opacity-55 dark:opacity-95"
        style={{
          background:
            'radial-gradient(circle closest-side, rgba(8, 123, 255, 0.2) 0%, rgba(0, 185, 255, 0.08) 55%, transparent 100%)',
        }}
      />

      {/* Scaled Official Cyber Black Sentinel Logo matched to page container proportions */}
      <div className="relative z-10 flex w-full justify-center">
        <BrandLogo
          variant="full"
          className={
            isLogin
              ? 'h-36 w-auto sm:h-48 lg:h-52'
              : 'h-44 w-auto sm:h-56 lg:h-80'
          }
        />
      </div>

      {/* Prominent Heading & Supporting Text */}
      <h1
        className={`relative z-10 font-extrabold tracking-tight text-[#0b1736] dark:text-white ${
          isLogin
            ? 'mt-5 text-4xl sm:text-5xl lg:text-[3.25rem] lg:leading-[1.08]'
            : 'mt-6 text-4xl sm:text-5xl lg:text-[4rem] lg:leading-[1.06]'
        }`}
      >
        {isLogin ? (
          <>
            Welcome <span className="cbs-text-gradient">Back</span>
          </>
        ) : (
          <>
            Create Your <span className="cbs-text-gradient">Account</span>
          </>
        )}
      </h1>

      <p
        className={`relative z-10 leading-relaxed text-slate-600 dark:text-slate-300 ${
          isLogin
            ? 'mt-4 max-w-md text-base sm:text-lg lg:text-xl'
            : 'mt-5 max-w-lg text-base sm:text-lg lg:text-2xl'
        }`}
      >
        {isLogin
          ? 'Sign in to access your centralized SOC analyst workspace.'
          : 'Start managing security operations through one centralized workspace.'}
      </p>

      {isLogin && (
        /* Four equal-spaced horizontal feature tiles */
        <div className="relative z-10 mt-7 grid w-full max-w-md grid-cols-4 gap-3 sm:gap-3.5">
          {SECURITY_TILES.map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="cbs-glass flex flex-col items-center justify-center gap-2 rounded-xl border-[#087BFF]/25 px-2.5 py-3.5 text-[#087BFF] shadow-[0_4px_14px_rgba(8,123,255,0.1)] transition hover:-translate-y-0.5 hover:border-[#087BFF]/55 dark:border-[#087BFF]/40 dark:text-[#43D9F5] dark:shadow-[0_0_18px_rgba(8,123,255,0.16)]"
            >
              <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
              <span className="text-xs font-semibold tracking-wide text-[#0b1736] sm:text-[13px] dark:text-slate-200">
                {label}
              </span>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
