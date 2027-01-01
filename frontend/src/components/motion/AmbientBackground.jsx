import React from 'react';

export default function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Ambient radial light orbs */}
      <div className="cbs-float-gentle absolute -top-28 -right-24 h-96 w-96 rounded-full bg-[#087BFF]/10 blur-3xl dark:bg-[#087BFF]/22" />
      <div className="cbs-float-gentle absolute top-1/3 -left-32 h-80 w-80 rounded-full bg-[#00B9FF]/10 blur-3xl dark:bg-[#00B9FF]/16" />
      <div className="cbs-float-gentle absolute -bottom-28 right-1/4 h-96 w-96 rounded-full bg-[#43D9F5]/10 blur-3xl dark:bg-[#087BFF]/15" />

      {/* Flowing subtle cyber wave SVG at bottom */}
      <svg
        className="absolute bottom-0 left-0 w-full opacity-20 dark:opacity-30"
        viewBox="0 0 1440 220"
        fill="none"
        preserveAspectRatio="none"
      >
        <path
          d="M0 160 C 320 90, 620 210, 960 130 C 1200 75, 1340 120, 1440 100"
          stroke="url(#cbsWaveGrad)"
          strokeWidth="1.5"
        />
        <path
          d="M0 190 C 380 120, 720 220, 1080 150 C 1260 115, 1360 145, 1440 130"
          stroke="url(#cbsWaveGrad)"
          strokeWidth="1"
          strokeOpacity="0.6"
        />
        <defs>
          <linearGradient id="cbsWaveGrad" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#087BFF" stopOpacity="0" />
            <stop offset="35%" stopColor="#00B9FF" stopOpacity="0.85" />
            <stop offset="70%" stopColor="#43D9F5" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#087BFF" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
