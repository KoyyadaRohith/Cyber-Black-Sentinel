import React from 'react';
import {
  AlertTriangle,
  Code2,
  FileSearch,
  FileText,
  LayoutDashboard,
  ShieldAlert,
} from 'lucide-react';
import { MODULES } from '../data/siteContent.js';
import {
  GlassCard,
  RevealSection,
  StaggerGrid,
  StaggerItem,
} from '../components/motion/MotionPrimitives.jsx';

const MODULE_ICONS = {
  LayoutDashboard,
  FileSearch,
  ShieldAlert,
  Code2,
  AlertTriangle,
  FileText,
};

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <RevealSection className="mx-auto max-w-2xl text-center">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#087BFF] dark:text-[#43D9F5]">
          Key Features
        </span>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0b1736] sm:text-4xl dark:text-white">
          Six Powerful Modules in One Platform
        </h1>
        <p className="mt-4 text-base text-slate-600 dark:text-slate-300">
          A complete SOC analyst workspace with practical security tools for analysis, investigation and reporting.
        </p>
      </RevealSection>

      {/* 3-Column, 2-Row Glass Grid */}
      <StaggerGrid className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((mod) => {
          const Icon = MODULE_ICONS[mod.icon] || LayoutDashboard;
          return (
            <StaggerItem key={mod.id}>
              <GlassCard className="group flex h-full flex-col items-center p-7 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF2FF] text-[#087BFF] transition duration-300 group-hover:scale-105 group-hover:bg-[#087BFF] group-hover:text-white dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
                  <Icon className="h-7 w-7" />
                </div>
                <h2 className="mt-5 text-lg font-bold text-[#0b1736] dark:text-white">
                  {mod.name}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {mod.shortDesc}
                </p>
              </GlassCard>
            </StaggerItem>
          );
        })}
      </StaggerGrid>
    </div>
  );
}
