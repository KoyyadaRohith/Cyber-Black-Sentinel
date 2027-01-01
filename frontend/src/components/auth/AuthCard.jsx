import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export default function AuthCard({ children, className = '' }) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 18, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`cbs-glass-elevated relative overflow-hidden border-[#087BFF]/25 p-5 shadow-[0_20px_60px_rgba(8,123,255,0.12)] sm:p-6 lg:p-7 dark:border-[#087BFF]/45 dark:shadow-[0_0_50px_rgba(8,123,255,0.22),0_20px_50px_rgba(2,8,23,0.7)] ${className}`}
    >
      {/* Subtle top-edge cyan/blue highlight reflection */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-4 left-4 h-[1.5px] bg-gradient-to-r from-transparent via-[#087BFF]/65 to-transparent dark:via-[#43D9F5]/85"
      />
      {children}
    </motion.div>
  );
}
