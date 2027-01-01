import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Code2,
  FileText,
  ShieldAlert,
  UploadCloud,
} from 'lucide-react';
import { WORKFLOW_STEPS } from '../data/siteContent.js';
import {
  GlassCard,
  RevealSection,
  StaggerGrid,
  StaggerItem,
} from '../components/motion/MotionPrimitives.jsx';

const STEP_ICONS = {
  UploadCloud,
  BarChart3,
  ShieldAlert,
  Code2,
  AlertTriangle,
  FileText,
};

export default function HowItWorksPage({ onOpenNotice }) {
  const prefersReduced = useReducedMotion();

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <RevealSection className="mx-auto max-w-3xl text-center">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#087BFF] dark:text-[#43D9F5]">
          How It Works
        </span>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0b1736] sm:text-4xl dark:text-white">
          From Logs to Reports  A Complete Workflow
        </h1>
        <p className="mt-4 text-base text-slate-600 dark:text-slate-300">
          A simple and efficient process that turns raw security data into actionable insights.
        </p>
      </RevealSection>

      {/* Desktop Horizontal Workflow with Progressive Drawing Line / Mobile Vertical Timeline */}
      <div className="relative mt-14">
        <motion.div
          aria-hidden="true"
          initial={prefersReduced ? false : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute top-5 right-[8%] left-[8%] hidden h-0.5 origin-left bg-gradient-to-r from-[#087BFF] via-[#00B9FF] to-[#43D9F5] lg:block"
        />

        <StaggerGrid className="grid grid-cols-1 gap-5 lg:grid-cols-6 lg:gap-3.5">
          {WORKFLOW_STEPS.map((item) => {
            const Icon = STEP_ICONS[item.icon] || UploadCloud;
            return (
              <StaggerItem key={item.step} className="relative flex flex-col items-center">
                {/* Numbered Circular Marker */}
                <div className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#087BFF] bg-white text-xs font-bold text-[#087BFF] shadow-[0_0_16px_rgba(8,123,255,0.22)] dark:border-[#43D9F5] dark:bg-[#071329] dark:text-[#43D9F5]">
                  {item.step}
                </div>

                {/* Workflow Glass Card */}
                <GlassCard className="group mt-4 flex h-full w-full flex-col items-center p-5 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#087BFF] transition duration-300 group-hover:scale-105 group-hover:bg-[#087BFF] group-hover:text-white dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-3.5 text-sm font-bold text-[#0b1736] dark:text-white">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {item.description}
                  </p>
                </GlassCard>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </div>

      {/* Prominent Bottom Banner */}
      <RevealSection className="mt-14">
        <div className="cbs-glass-elevated flex flex-col items-center justify-between gap-6 bg-gradient-to-r from-[#087BFF] to-[#0095FF] p-8 text-white sm:flex-row dark:from-[#0B234F] dark:to-[#071329]">
          <div>
            <h2 className="text-xl font-bold sm:text-2xl">
              A Complete SOC Workflow in One Platform
            </h2>
            <p className="mt-1.5 text-sm text-blue-50/90 dark:text-slate-300">
              Start analysing logs, investigating indicators, and generating evidence-backed PDF reports.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onOpenNotice(
                'Workspace Access (Phase 5B)',
                'Interactive login and the six-module SOC workspace will be enabled in Phase 5B once Phase 5A is approved.'
              )
            }
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-[#087BFF] shadow-sm transition hover:-translate-y-0.5 hover:bg-blue-50 dark:bg-[#087BFF] dark:text-white dark:hover:bg-[#00B9FF]"
          >
            Get Started
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </RevealSection>
    </div>
  );
}
