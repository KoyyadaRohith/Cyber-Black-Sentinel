import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import socHeroBanner from '../../assets/visuals/soc-hero-banner.webp';

function getGreeting(date) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardHero({ userName = 'Analyst' }) {
  const prefersReduced = useReducedMotion();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const greeting = getGreeting(now);

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(now);

  const formattedTime = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(now);

  return (
    <motion.section
      initial={prefersReduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-2xl border border-blue-200/90 bg-gradient-to-r from-white via-[#F5F8FF] to-[#EAF2FF] px-5 py-5 text-[#0b1736] shadow-[0_8px_24px_rgba(8,123,255,0.08)] transition duration-300 hover:border-[#087BFF]/55 hover:shadow-[0_12px_30px_rgba(8,123,255,0.16)] sm:px-7 sm:py-6 dark:border-[#087BFF]/25 dark:from-[#061329] dark:via-[#091B35] dark:to-[#0D2545] dark:text-white dark:shadow-[0_14px_34px_rgba(2,8,23,0.45)] dark:hover:border-[#43D9F5]/55 dark:hover:shadow-[0_0_28px_rgba(67,217,245,0.2)]"
    >
      {/* Authentic SOC control room visual in both Light and Dark themes */}
      <img
        src={socHeroBanner}
        alt=""
        aria-hidden="true"
        loading="eager"
        decoding="async"
        className="pointer-events-none absolute top-0 right-0 hidden h-full w-3/5 object-cover opacity-60 md:block dark:opacity-50"
        style={{
          maskImage: 'linear-gradient(to right, transparent 0%, black 40%, black 100%)',
          WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 40%, black 100%)',
        }}
      />

      <div className="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-extrabold tracking-tight text-[#0b1736] sm:text-3xl lg:text-[2.25rem] lg:leading-tight dark:text-white">
            {greeting},{' '}
            <span className="text-[#0866E9] dark:text-[#43D9F5]">{userName}</span>
          </h2>
          <p className="mt-1 text-base font-bold tracking-tight text-[#0b1736]/90 sm:text-lg dark:text-slate-100">
            SOC Operations <span className="text-[#0866E9] dark:text-[#43D9F5]">Dashboard</span>
          </p>
          <p className="mt-1 text-xs leading-relaxed font-normal text-slate-600 sm:text-[13px] dark:text-blue-100/85">
            Real-time security monitoring, threats, incidents and operations overview.
          </p>
        </div>

        {/* Right: Live Date, Day & Time in Cambria Bold without container box */}
        <div
          className="shrink-0 lg:text-right"
          style={{ fontFamily: 'Cambria, Georgia, serif' }}
        >
          <p className="text-base font-bold tracking-wide text-white drop-shadow-[0_1px_4px_rgba(6,19,41,0.85)] sm:text-lg dark:text-blue-100/95">
            {formattedDate}
          </p>
          <p className="mt-0.5 text-2xl font-bold tracking-wide text-white tabular-nums drop-shadow-[0_1px_6px_rgba(6,19,41,0.85)] sm:text-3xl dark:text-[#43D9F5]">
            {formattedTime}
          </p>
        </div>
      </div>
    </motion.section>
  );
}
