import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Code2,
  Eye,
  FileCheck2,
  FileSearch,
  FileText,
  Layers,
  LayoutDashboard,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import { BENEFITS, MODULES } from '../data/siteContent.js';
import { LaptopWorkspaceIllustration } from '../components/shared/WorkspaceIllustration.jsx';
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

const BENEFIT_ICONS = {
  Layers,
  Zap,
  Eye,
  FileCheck2,
};

export default function HomePage({ onOpenNotice }) {
  const prefersReduced = useReducedMotion();

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-x-clip">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 pt-2 pb-2 sm:px-6 sm:pt-3 sm:pb-4 lg:grid-cols-12 lg:px-8 lg:pt-3 lg:pb-4">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-[#087BFF]/30 bg-[#EAF2FF] px-3.5 py-1 text-xs font-semibold tracking-wider text-[#087BFF] uppercase dark:border-[#00B9FF]/35 dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#087BFF] dark:bg-[#43D9F5]" />
              SOC Analyst Workspace
            </span>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[#0b1736] sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12] dark:text-white">
              A Centralized{' '}
              <span className="cbs-text-gradient">SOC Analyst</span>{' '}
              Workspace
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              Analyse logs, detect threats, decode data, manage incidents and generate security reports  all in one platform.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/signup"
                className="cbs-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="rounded-xl border border-blue-200 bg-white/85 px-6 py-3 text-sm font-semibold text-[#0b1736] backdrop-blur-md transition hover:border-[#087BFF] hover:bg-blue-50 dark:border-[#087BFF]/35 dark:bg-[#0B1932]/85 dark:text-white dark:hover:border-[#43D9F5] dark:hover:bg-[#13294B]"
              >
                Login
              </Link>
            </div>
          </motion.div>

          <div className="lg:col-span-6">
            <LaptopWorkspaceIllustration />
          </div>
        </div>

        {/* Six Compact Glass Module Tiles */}
        <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <StaggerGrid className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
            {MODULES.map((mod) => {
              const Icon = MODULE_ICONS[mod.icon] || LayoutDashboard;
              return (
                <StaggerItem key={mod.id}>
                  <Link to="/features" className="block h-full">
                    <GlassCard className="group flex h-full flex-col items-center p-4 text-center">
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#087BFF] transition duration-300 group-hover:scale-105 group-hover:bg-[#087BFF] group-hover:text-white dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="mt-3 block text-xs font-semibold text-[#0b1736] sm:text-sm dark:text-slate-100">
                        {mod.name}
                      </span>
                    </GlassCard>
                  </Link>
                </StaggerItem>
              );
            })}
          </StaggerGrid>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <RevealSection className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold tracking-tight text-[#0b1736] sm:text-3xl dark:text-white">
            Built for Practical Security Operations
          </h2>
          <p className="mt-3 text-sm text-slate-600 sm:text-base dark:text-slate-300">
            Designed for students, trainees and junior SOC analysts to investigate efficiently without fragmented tools.
          </p>
        </RevealSection>

        <StaggerGrid className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b) => {
            const Icon = BENEFIT_ICONS[b.icon] || Layers;
            return (
              <StaggerItem key={b.title}>
                <GlassCard className="group h-full p-6">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#087BFF] transition duration-300 group-hover:bg-[#087BFF] group-hover:text-white dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#0b1736] dark:text-white">
                    {b.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {b.description}
                  </p>
                </GlassCard>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>

      {/* Bottom Get Started CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <RevealSection>
          <div className="cbs-glass-elevated flex flex-col items-center justify-between gap-6 p-8 sm:flex-row">
            <div>
              <h2 className="text-xl font-bold text-[#0b1736] sm:text-2xl dark:text-white">
                Ready to Explore the Six-Module SOC Workflow?
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                See how Cyber Black Sentinel connects raw security logs to verified PDF reports.
              </p>
            </div>
            <Link
              to="/how-it-works"
              className="cbs-btn-primary inline-flex shrink-0 items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </RevealSection>
      </section>
    </div>
  );
}
