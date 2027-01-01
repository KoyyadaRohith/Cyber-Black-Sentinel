import React from 'react';
import { AlertTriangle, Flag, Play, ShieldCheck, Target } from 'lucide-react';
import { ABOUT_CARDS } from '../data/siteContent.js';
import { AboutShieldIllustration } from '../components/shared/WorkspaceIllustration.jsx';
import {
  GlassCard,
  RevealSection,
  StaggerGrid,
  StaggerItem,
} from '../components/motion/MotionPrimitives.jsx';

const ABOUT_ICONS = {
  Target,
  Flag,
  AlertTriangle,
  ShieldCheck,
};

export default function AboutPage({ onOpenNotice }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      {/* Top Intro + AI SOC Laptop Visual */}
      <div className="grid items-center gap-10 lg:grid-cols-12">
        <RevealSection className="lg:col-span-7">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#087BFF] dark:text-[#43D9F5]">
            About Us
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0b1736] sm:text-4xl dark:text-white">
            About Cyber Black Sentinel
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
            A practical Central Management System in Security Operations designed to help security teams, students and junior analysts analyse logs, detect threats, investigate indicators and manage security incidents efficiently.
          </p>
        </RevealSection>

        <RevealSection delay={0.12} className="lg:col-span-5">
          <AboutShieldIllustration />
        </RevealSection>
      </div>

      {/* 2-Column Vision / Mission / Problem / Solution Glass Cards */}
      <StaggerGrid className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2">
        {ABOUT_CARDS.map((card) => {
          const Icon = ABOUT_ICONS[card.icon] || ShieldCheck;
          return (
            <StaggerItem key={card.title}>
              <GlassCard className="group h-full p-6">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#087BFF] transition duration-300 group-hover:bg-[#087BFF] group-hover:text-white dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-[#0b1736] dark:text-white">
                      {card.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {card.description}
                    </p>
                  </div>
                </div>
              </GlassCard>
            </StaggerItem>
          );
        })}
      </StaggerGrid>

      {/* Product Demo Video Placeholder + Development Overview */}
      <RevealSection className="mt-12">
        <div className="cbs-glass-elevated grid items-center gap-8 p-6 sm:p-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-xl border border-[#087BFF]/25 bg-gradient-to-br from-[#EAF2FF] via-white to-[#dbeafe] p-6 text-center dark:border-[#00B9FF]/30 dark:from-[#071329] dark:via-[#030817] dark:to-[#0d2856]">
              <button
                type="button"
                onClick={() =>
                  onOpenNotice(
                    'Product Demo Placeholder',
                    'No demonstration video file has been supplied yet. A recorded walkthrough will be embedded here once available.'
                  )
                }
                aria-label="Product demo placeholder"
                className="cbs-btn-primary flex h-16 w-16 items-center justify-center rounded-full"
              >
                <Play className="ml-0.5 h-7 w-7" />
              </button>
              <span className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#087BFF] dark:text-[#43D9F5]">
                Video Placeholder
              </span>
              <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Product demonstration video will be added when supplied
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <h2 className="text-2xl font-bold text-[#0b1736] dark:text-white">
              Product Demo &amp; Development Overview
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Watch a short overview of Cyber Black Sentinel in action. The platform is built with React, Vite, Tailwind CSS, Python Flask, Scikit-learn anomaly detection, and Supabase PostgreSQL &amp; Storage across six connected SOC modules.
            </p>
            <button
              type="button"
              onClick={() =>
                onOpenNotice(
                  'Product Demo Placeholder',
                  'No demonstration video file has been supplied yet. A recorded walkthrough will be embedded here once available.'
                )
              }
              className="cbs-btn-primary mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              <Play className="h-4 w-4" />
              Watch Demo 
            </button>
          </div>
        </div>
      </RevealSection>
    </div>
  );
}
