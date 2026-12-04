import React, { useState } from 'react';
import { ArrowRight, Compass, Hammer, Sparkles, Users } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

interface FlowStage {
  id: string;
  step: string;
  label: string;
  question: string;
  summary: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STAGES: FlowStage[] = [
  {
    id: 'purpose',
    step: '01',
    label: 'Purpose',
    question: 'Why are we doing the work?',
    summary:
      'Clarifying the community need before seeking titles, budgets, or recognition.',
    accent: '#0F766E',
    icon: Compass,
  },
  {
    id: 'people',
    step: '02',
    label: 'People',
    question: 'How do we build together?',
    summary:
      'Leading through trust, listening communication, fair mediation, service, and collaboration.',
    accent: '#7C6AF2',
    icon: Users,
  },
  {
    id: 'action',
    step: '03',
    label: 'Action',
    question: 'How do intentions become results?',
    summary:
      'Planning realistic interventions, clarifying safety and permissions, and keeping people accountable.',
    accent: '#FF6B4A',
    icon: Hammer,
  },
  {
    id: 'impact',
    step: '04',
    label: 'Impact',
    question: 'Can this progress continue without us?',
    summary:
      'Sharing knowledge, equipping others to lead, and building initiatives that outlast any single founder.',
    accent: '#10B981',
    icon: Sparkles,
  },
];

export const PurposeToImpactFlow: React.FC<{ darkSurface?: boolean }> = ({
  darkSurface = false,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const shouldReduceMotion = useReducedMotion();
  const activeStage = STAGES[activeIdx];

  return (
    <section
      aria-label="Purpose to People to Action to Impact Leadership Framework"
      className={`rounded-3xl border p-5 sm:p-7 space-y-5 ${
        darkSurface
          ? 'border-[#FFFFFF]/15 bg-[#08241C]/95 text-[#F8FAFC]'
          : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#18181B] dark:text-[#F8FAFC]'
      }`}
    >
      <div className="space-y-1">
        <p
          className={`text-xs font-semibold tracking-wide ${
            darkSurface ? 'text-[#5EEAD4]' : 'text-[#0F766E] dark:text-[#5EEAD4]'
          }`}
        >
          Team Diamond Synthesis Framework
        </p>
        <h3 className="font-display text-lg sm:text-xl font-bold">
          Purpose → People → Action → Impact
        </h3>
      </div>

      {/* Connected 4-Stage Stepper */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          const isSelected = idx === activeIdx;
          return (
            <motion.button
              key={stage.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              aria-pressed={isSelected}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: idx * 0.06 }}
              className={`relative rounded-2xl border p-4 text-left transition-all duration-150 flex flex-col justify-between gap-3 ${
                isSelected
                  ? darkSurface
                    ? 'border-[#5EEAD4] bg-[#0E362B] shadow-md'
                    : 'border-[#0F766E] bg-[#F0FDFA] dark:bg-[#132927] shadow-sm'
                  : darkSurface
                    ? 'border-[#FFFFFF]/12 bg-[#061B15] hover:border-[#FFFFFF]/30'
                    : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] hover:border-[#0F766E]/45'
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-[#FFFFFF]"
                  style={{ backgroundColor: stage.accent }}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <span
                  className={`font-mono tabular-nums text-xs font-semibold ${
                    darkSurface ? 'text-[#94A3B8]' : 'text-[#52525B] dark:text-[#B9BFE3]'
                  }`}
                >
                  {stage.step}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-base font-bold">{stage.label}</span>
                  {idx < STAGES.length - 1 && (
                    <ArrowRight
                      className="w-3.5 h-3.5 opacity-50 hidden lg:inline"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <p
                  className={`text-xs leading-snug ${
                    darkSurface ? 'text-[#CBD5E1]' : 'text-[#52525B] dark:text-[#B9BFE3]'
                  }`}
                >
                  {stage.question}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Focused Stage Takeaway */}
      <div
        className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          darkSurface
            ? 'border-[#FFFFFF]/15 bg-[#061B15]'
            : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FBF9F5] dark:bg-[#111424]'
        }`}
      >
        <div className="space-y-1">
          <p className="text-xs font-semibold" style={{ color: activeStage.accent }}>
            Stage {activeStage.step} · {activeStage.label}
          </p>
          <p
            className={`text-sm leading-relaxed ${
              darkSurface ? 'text-[#E2E8F0]' : 'text-[#18181B]/90 dark:text-[#E2E8F0]'
            }`}
          >
            {activeStage.summary}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveIdx((prev) => (prev + 1) % STAGES.length)}
          className="min-h-[38px] px-3.5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0D5F59] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <span>Next step</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
