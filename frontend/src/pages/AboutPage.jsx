import React from 'react';
import { AlertTriangle, Flag, ShieldCheck, Target } from 'lucide-react';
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

export default function AboutPage() {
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
    </div>
  );
}
