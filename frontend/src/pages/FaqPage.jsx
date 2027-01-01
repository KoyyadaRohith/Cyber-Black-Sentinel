import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, Headphones, Send } from 'lucide-react';
import { FAQ_ITEMS } from '../data/siteContent.js';
import { GlassCard, RevealSection } from '../components/motion/MotionPrimitives.jsx';

export default function FaqPage({ onOpenNotice }) {
  const [openIndex, setOpenIndex] = useState(0);
  const prefersReduced = useReducedMotion();

  const toggleItem = (idx) => {
    setOpenIndex((prev) => (prev === idx ? -1 : idx));
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="grid items-start gap-10 lg:grid-cols-12">
        {/* Left: Smooth Accordion */}
        <RevealSection className="lg:col-span-7">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#087BFF] dark:text-[#43D9F5]">
            FAQ &amp; Support
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0b1736] sm:text-4xl dark:text-white">
            Frequently Asked Questions
          </h1>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
            Find answers to common questions and get the help you need to get started.
          </p>

          <div className="mt-8 space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <GlassCard key={item.question} spotlight={false} className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleItem(idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <span className="text-sm font-semibold text-[#0b1736] sm:text-base dark:text-white">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#087BFF] transition-transform duration-200 dark:text-[#43D9F5] ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key="content"
                        initial={prefersReduced ? false : { height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={prefersReduced ? undefined : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-blue-100/80 px-5 py-4 text-sm leading-relaxed text-slate-600 dark:border-[#087BFF]/20 dark:text-slate-300">
                          {item.answer}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </GlassCard>
              );
            })}
          </div>
        </RevealSection>

        {/* Right: Elevated Support Glass Card */}
        <RevealSection delay={0.12} className="lg:col-span-5 lg:mt-20">
          <div className="cbs-glass-elevated flex flex-col items-center p-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EAF2FF] text-[#087BFF] shadow-[0_0_24px_rgba(8,123,255,0.18)] dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
              <Headphones className="h-8 w-8" />
            </div>
            <h2 className="mt-5 text-xl font-bold text-[#0b1736] dark:text-white">
              Need Further Support?
            </h2>
            <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Can&apos;t find the answer you&apos;re looking for? Get in touch through our support channel within the platform.
            </p>
            <button
              type="button"
              onClick={() =>
                onOpenNotice(
                  'Platform Support',
                  'In-platform analyst support guidance will be available inside the authenticated workspace in Phase 5B.'
                )
              }
              className="cbs-btn-primary mt-6 inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
            >
              <Send className="h-4 w-4" />
              Contact Support
            </button>
          </div>
        </RevealSection>
      </div>
    </div>
  );
}
