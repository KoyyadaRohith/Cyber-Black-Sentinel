import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import BrandLogo from './BrandLogo.jsx';
import cyberGlobe from '../../assets/visuals/cyber-ambient-globe.webp';
import aboutLaptop from '../../assets/visuals/about-soc-laptop.webp';

export function LaptopWorkspaceIllustration() {
  const prefersReduced = useReducedMotion();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMouseMove = (e) => {
    if (prefersReduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 8, ry: x * 8 });
  };

  const handleMouseLeave = () => setTilt({ rx: 0, ry: 0 });

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={
        prefersReduced
          ? undefined
          : {
              transform: `perspective(950px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition: 'transform 0.25s ease-out',
            }
      }
      className="relative mx-auto flex h-[310px] w-full max-w-[540px] items-center justify-center sm:h-[420px] lg:h-[450px]"
    >
      {/* Smooth radial ambient glow (clean sky-blue in light mode, deeper electric-blue in dark mode) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full dark:hidden"
        style={{
          background:
            'radial-gradient(circle closest-side, rgba(8, 123, 255, 0.14) 0%, rgba(0, 185, 255, 0.07) 48%, transparent 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden rounded-full dark:block"
        style={{
          background:
            'radial-gradient(circle closest-side, rgba(8, 123, 255, 0.24) 0%, rgba(0, 185, 255, 0.12) 45%, transparent 100%)',
        }}
      />

      {/* Light-mode crisp electric-blue cyber globe wireframe (avoids dark-bg muddiness) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 360 360"
        className="pointer-events-none absolute h-72 w-72 opacity-55 sm:h-[380px] sm:w-[380px] lg:h-[420px] lg:w-[420px] dark:hidden"
      >
        <defs>
          <radialGradient id="cbsLightGlobeMaskGrad" cx="50%" cy="50%" r="50%">
            <stop offset="55%" stopColor="white" stopOpacity="1" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <mask id="cbsLightGlobeMask">
            <rect width="360" height="360" fill="url(#cbsLightGlobeMaskGrad)" />
          </mask>
        </defs>
        <g mask="url(#cbsLightGlobeMask)" fill="none" stroke="#087BFF">
          <circle cx="180" cy="180" r="142" strokeWidth="1.2" strokeOpacity="0.45" />
          <ellipse cx="180" cy="180" rx="142" ry="52" strokeWidth="1" strokeOpacity="0.35" />
          <ellipse cx="180" cy="180" rx="142" ry="102" strokeWidth="1" strokeOpacity="0.25" />
          <ellipse cx="180" cy="180" rx="56" ry="142" strokeWidth="1" strokeOpacity="0.35" />
          <ellipse cx="180" cy="180" rx="108" ry="142" strokeWidth="1" strokeOpacity="0.25" />
          <line x1="38" y1="180" x2="322" y2="180" strokeWidth="1" strokeOpacity="0.3" />
          <line x1="180" y1="38" x2="180" y2="322" strokeWidth="1" strokeOpacity="0.3" />
          <circle cx="102" cy="144" r="3" fill="#00B9FF" fillOpacity="0.65" stroke="none" />
          <circle cx="256" cy="136" r="3" fill="#087BFF" fillOpacity="0.65" stroke="none" />
          <circle cx="238" cy="232" r="3" fill="#00B9FF" fillOpacity="0.65" stroke="none" />
          <circle cx="118" cy="226" r="2.5" fill="#087BFF" fillOpacity="0.55" stroke="none" />
        </g>
      </svg>

      {/* Dark-mode Generated Gemini Cyber Globe Backdrop */}
      <img
        src={cyberGlobe}
        alt=""
        aria-hidden="true"
        loading="eager"
        decoding="async"
        className="pointer-events-none hidden h-72 w-72 rounded-full object-cover opacity-70 mix-blend-screen sm:h-[400px] sm:w-[400px] lg:h-[440px] lg:w-[440px] dark:block"
        style={{
          maskImage: 'radial-gradient(circle closest-side, black 42%, transparent 96%)',
          WebkitMaskImage: 'radial-gradient(circle closest-side, black 42%, transparent 96%)',
        }}
      />

      {/* Animated SVG Orbital Rings */}
      <svg
        aria-hidden="true"
        viewBox="0 0 360 360"
        className="cbs-orbit-spin pointer-events-none absolute h-[300px] w-[300px] opacity-80 sm:h-[410px] sm:w-[410px] lg:h-[445px] lg:w-[445px] dark:opacity-60"
      >
        <circle
          cx="180"
          cy="180"
          r="158"
          fill="none"
          stroke="url(#cbsOrbGrad1)"
          strokeWidth="1.4"
          strokeDasharray="10 14"
        />
        <defs>
          <linearGradient id="cbsOrbGrad1" x1="0" y1="0" x2="360" y2="360" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#087BFF" />
            <stop offset="50%" stopColor="#43D9F5" />
            <stop offset="100%" stopColor="#087BFF" stopOpacity="0.15" />
          </linearGradient>
        </defs>
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 360 360"
        className="cbs-orbit-spin-reverse pointer-events-none absolute h-64 w-64 opacity-70 sm:h-[340px] sm:w-[340px] lg:h-[380px] lg:w-[380px] dark:opacity-50"
      >
        <circle
          cx="180"
          cy="180"
          r="134"
          fill="none"
          stroke="#00B9FF"
          strokeWidth="1"
          strokeDasharray="4 10"
        />
      </svg>

      {/* Official Shield-and-Eagle Emblem centered in the animation */}
      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
        <div className="cbs-float-gentle">
          <BrandLogo
            variant="icon"
            className="h-48 w-48 drop-shadow-[0_18px_36px_rgba(8,123,255,0.28)] sm:h-64 sm:w-64 lg:h-72 lg:w-72 dark:drop-shadow-[0_0_48px_rgba(0,185,255,0.5)]"
          />
        </div>
      </div>
    </motion.div>
  );
}

export function AboutShieldIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-md overflow-hidden rounded-3xl p-1">
      <div className="absolute inset-0 rounded-3xl bg-gradient-to-tr from-[#087BFF]/20 via-[#00B9FF]/10 to-transparent blur-2xl dark:from-[#087BFF]/35 dark:via-[#43D9F5]/20" />
      <div className="cbs-glass-elevated relative overflow-hidden p-2.5">
        <div className="relative overflow-hidden rounded-xl">
          <img
            src={aboutLaptop}
            alt="Cyber Black Sentinel SOC Analytics Workspace Preview"
            loading="lazy"
            decoding="async"
            className="aspect-video w-full object-cover"
          />
          <div className="absolute right-3 bottom-3 rounded-xl border border-white/20 bg-[#030817]/75 p-2 backdrop-blur-md">
            <BrandLogo variant="icon" className="h-8 w-8" />
          </div>
        </div>
      </div>
    </div>
  );
}
