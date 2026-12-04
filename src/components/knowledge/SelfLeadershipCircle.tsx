import React, { useState } from 'react';
import { Compass } from 'lucide-react';

type CircleLayer = 'why' | 'how' | 'what';

const LAYERS: Record<
  CircleLayer,
  {
    title: string;
    prompt: string;
    studentContrast: string;
    color: string;
  }
> = {
  why: {
    title: 'WHY · Core Purpose & Belief',
    prompt: 'Why do you do what you do?',
    studentContrast:
      'Understanding the community problem to solve, the people served, and the change you hope to create.',
    color: '#0F766E',
  },
  how: {
    title: 'HOW · Daily Integrity & Behaviour',
    prompt: 'How do you demonstrate that belief?',
    studentContrast:
      'Keeping commitments, listening to peers, taking responsibility for mistakes, and showing up even when motivation dips.',
    color: '#FF6B4A',
  },
  what: {
    title: 'WHAT · Projects, Roles & Execution',
    prompt: 'What do you actually do?',
    studentContrast:
      'Organising a programme, planning an intervention, or leading a project—now anchored in clear purpose rather than just a title.',
    color: '#18181B',
  },
};

export const SelfLeadershipCircle: React.FC<{ darkSurface?: boolean }> = ({
  darkSurface = false,
}) => {
  const [selected, setSelected] = useState<CircleLayer>('why');
  const active = LAYERS[selected];

  return (
    <section
      aria-label="Leading Yourself Golden Circle interactive diagram"
      className={`rounded-3xl border p-5 sm:p-7 ${
        darkSurface
          ? 'border-[#FFFFFF]/15 bg-[#08241C]/95 text-[#F8FAFC]'
          : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FBF9F5] dark:bg-[#171B30] text-[#18181B] dark:text-[#F8FAFC]'
      }`}
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-5 flex flex-col items-center">
          <svg
            viewBox="0 0 260 260"
            className="w-full max-w-[230px] h-auto select-none"
            role="img"
            aria-label="Concentric Golden Circle diagram showing WHY at center, HOW in middle ring, WHAT in outer ring"
          >
            {/* WHAT outer ring */}
            <g
              role="button"
              tabIndex={0}
              onClick={() => setSelected('what')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelected('what');
                }
              }}
              style={{ cursor: 'pointer' }}
              aria-label="Inspect WHAT layer"
            >
              <circle
                cx="130"
                cy="130"
                r="116"
                fill={
                  selected === 'what'
                    ? '#18181B'
                    : darkSurface
                      ? '#0F362B'
                      : '#EAE6DC'
                }
                stroke={selected === 'what' ? '#5EEAD4' : 'rgba(100,116,139,0.3)'}
                strokeWidth={selected === 'what' ? 2.5 : 1.2}
              />
              <text
                x="130"
                y="34"
                textAnchor="middle"
                fill={selected === 'what' ? '#FFFFFF' : darkSurface ? '#CBD5E1' : '#3F3F46'}
                fontSize="12"
                fontWeight="700"
              >
                WHAT
              </text>
            </g>

            {/* HOW middle ring */}
            <g
              role="button"
              tabIndex={0}
              onClick={() => setSelected('how')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelected('how');
                }
              }}
              style={{ cursor: 'pointer' }}
              aria-label="Inspect HOW layer"
            >
              <circle
                cx="130"
                cy="130"
                r="78"
                fill={
                  selected === 'how'
                    ? '#FF6B4A'
                    : darkSurface
                      ? '#134436'
                      : '#F5F2EA'
                }
                stroke={selected === 'how' ? '#FFFFFF' : 'rgba(255,107,74,0.45)'}
                strokeWidth={selected === 'how' ? 2.5 : 1.5}
              />
              <text
                x="130"
                y="72"
                textAnchor="middle"
                fill={selected === 'how' ? '#FFFFFF' : darkSurface ? '#FFD6CC' : '#9A3412'}
                fontSize="12"
                fontWeight="700"
              >
                HOW
              </text>
            </g>

            {/* WHY inner circle */}
            <g
              role="button"
              tabIndex={0}
              onClick={() => setSelected('why')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelected('why');
                }
              }}
              style={{ cursor: 'pointer' }}
              aria-label="Inspect WHY layer"
            >
              <circle
                cx="130"
                cy="130"
                r="42"
                fill={selected === 'why' ? '#0F766E' : darkSurface ? '#0A2920' : '#FFFFFF'}
                stroke="#0F766E"
                strokeWidth="2.5"
              />
              <text
                x="130"
                y="134"
                textAnchor="middle"
                fill={selected === 'why' ? '#FFFFFF' : '#0F766E'}
                fontSize="14"
                fontWeight="800"
              >
                WHY
              </text>
            </g>
          </svg>
        </div>

        <div className="md:col-span-7 space-y-4">
          <div className="space-y-1">
            <p
              className={`text-xs font-semibold tracking-wide flex items-center gap-1.5 ${
                darkSurface ? 'text-[#5EEAD4]' : 'text-[#0F766E] dark:text-[#5EEAD4]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Take The Lead 3.0 · Leading Yourself</span>
            </p>
            <h3 className="font-display text-lg sm:text-xl font-bold">
              Before you guide others, understand what guides you
            </h3>
          </div>

          <div className="flex flex-wrap gap-2">
            {(['why', 'how', 'what'] as CircleLayer[]).map((key) => {
              const isSelected = key === selected;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelected(key)}
                  aria-pressed={isSelected}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors ${
                    isSelected
                      ? 'bg-[#0F766E] text-[#FFFFFF]'
                      : darkSurface
                        ? 'bg-[#0E3228] text-[#CBD5E1] hover:text-[#FFFFFF]'
                        : 'bg-[#FFFFFF] dark:bg-[#111424] border border-[#E2E8F0] dark:border-[#2E325C] text-[#52525B] dark:text-[#B9BFE3]'
                  }`}
                >
                  {key}
                </button>
              );
            })}
          </div>

          <div
            className={`rounded-2xl border p-4 space-y-2 ${
              darkSurface
                ? 'border-[#FFFFFF]/15 bg-[#061B15]/90'
                : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424]'
            }`}
          >
            <p
              className={`text-xs font-semibold ${
                darkSurface ? 'text-[#5EEAD4]' : 'text-[#0F766E] dark:text-[#5EEAD4]'
              }`}
            >
              {active.title}
            </p>
            <p className="font-display text-base font-bold">&ldquo;{active.prompt}&rdquo;</p>
            <p
              className={`text-sm leading-relaxed ${
                darkSurface ? 'text-[#CBD5E1]' : 'text-[#52525B] dark:text-[#B9BFE3]'
              }`}
            >
              {active.studentContrast}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
