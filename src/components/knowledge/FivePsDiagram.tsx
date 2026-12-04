import React, { useState } from 'react';
import { Globe, Handshake, Leaf, ShieldCheck, TrendingUp, Users } from 'lucide-react';

interface PillarItem {
  id: 'people' | 'planet' | 'prosperity' | 'peace' | 'partnership';
  label: string;
  color: string;
  goals: string;
  summary: string;
  icon: React.ComponentType<{ className?: string }>;
  cx: number;
  cy: number;
}

const PILLARS: PillarItem[] = [
  {
    id: 'people',
    label: 'People',
    color: '#0F766E',
    goals: 'Goals 1 – 5',
    summary:
      'Ending poverty and hunger while advancing health, quality education, and gender equality in dignity.',
    icon: Users,
    cx: 160,
    cy: 44,
  },
  {
    id: 'planet',
    label: 'Planet',
    color: '#15803D',
    goals: 'Goals 6, 12, 13, 14, 15',
    summary:
      'Protecting clean water, responsible resources, climate resilience, oceans, and life on land.',
    icon: Leaf,
    cx: 268,
    cy: 118,
  },
  {
    id: 'prosperity',
    label: 'Prosperity',
    color: '#D97706',
    goals: 'Goals 7 – 11',
    summary:
      'Clean energy, decent work, inclusive innovation, reduced inequality, and sustainable communities.',
    icon: TrendingUp,
    cx: 226,
    cy: 238,
  },
  {
    id: 'peace',
    label: 'Peace',
    color: '#1D4ED8',
    goals: 'Goal 16',
    summary:
      'Fostering fair, inclusive societies, accountability, access to justice, and trustworthy institutions.',
    icon: ShieldCheck,
    cx: 94,
    cy: 238,
  },
  {
    id: 'partnership',
    label: 'Partnership',
    color: '#FF6B4A',
    goals: 'Goal 17',
    summary:
      'Uniting residents, schools, businesses, governments, and youth leaders around shared progress.',
    icon: Handshake,
    cx: 52,
    cy: 118,
  },
];

export const FivePsDiagram: React.FC<{ darkSurface?: boolean }> = ({ darkSurface = false }) => {
  const [activeId, setActiveId] = useState<PillarItem['id']>('people');
  const active = PILLARS.find((p) => p.id === activeId) || PILLARS[0];
  const ActiveIcon = active.icon;

  return (
    <section
      aria-label="The Five Ps of Sustainable Development"
      className={`rounded-3xl border p-5 sm:p-7 ${
        darkSurface
          ? 'border-[#FFFFFF]/15 bg-[#08241C]/95 text-[#F8FAFC]'
          : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#18181B] dark:text-[#F8FAFC]'
      }`}
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Interactive Pentagon SVG Diagram */}
        <div className="md:col-span-5 flex flex-col items-center">
          <svg
            viewBox="0 0 320 286"
            className="w-full max-w-[300px] h-auto select-none"
            role="img"
            aria-label="Interconnected pentagon showing People, Planet, Prosperity, Peace, and Partnership"
          >
            {/* Outer Polygon */}
            <polygon
              points="160,44 268,118 226,238 94,238 52,118"
              fill="none"
              stroke={darkSurface ? 'rgba(255,255,255,0.18)' : 'rgba(15,118,110,0.22)'}
              strokeWidth="1.5"
            />
            {/* Inner Cross Connections */}
            {PILLARS.map((pillar) => {
              const isCurrent = pillar.id === active.id;
              return (
                <g key={`links-${pillar.id}`}>
                  <line
                    x1={160}
                    y1={150}
                    x2={pillar.cx}
                    y2={pillar.cy}
                    stroke={isCurrent ? pillar.color : darkSurface ? 'rgba(255,255,255,0.16)' : 'rgba(100,116,139,0.25)'}
                    strokeWidth={isCurrent ? 2.8 : 1.2}
                    strokeDasharray={isCurrent ? undefined : '4 4'}
                  />
                </g>
              );
            })}

            {/* Center 2030 Vision Node */}
            <circle
              cx="160"
              cy="150"
              r="30"
              fill={darkSurface ? '#0D3B2E' : '#F0FDFA'}
              stroke="#0F766E"
              strokeWidth="1.8"
            />
            <text
              x="160"
              y="147"
              textAnchor="middle"
              fill={darkSurface ? '#ECFDF5' : '#0F766E'}
              fontSize="10"
              fontWeight="700"
            >
              SHARED
            </text>
            <text
              x="160"
              y="160"
              textAnchor="middle"
              fill={darkSurface ? '#A7F3D0' : '#52525B'}
              fontSize="9"
              fontWeight="600"
            >
              FUTURE
            </text>

            {/* Selectable Node Circles */}
            {PILLARS.map((pillar) => {
              const selected = pillar.id === active.id;
              return (
                <g
                  key={pillar.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveId(pillar.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveId(pillar.id);
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                  aria-label={`Inspect ${pillar.label}`}
                >
                  <circle
                    cx={pillar.cx}
                    cy={pillar.cy}
                    r={selected ? 25 : 20}
                    fill={selected ? pillar.color : darkSurface ? '#10352A' : '#F8FAFC'}
                    stroke={pillar.color}
                    strokeWidth={selected ? 3 : 2}
                  />
                  <text
                    x={pillar.cx}
                    y={pillar.cy + 3.5}
                    textAnchor="middle"
                    fill={selected ? '#FFFFFF' : darkSurface ? '#E2E8F0' : '#18181B'}
                    fontSize="10"
                    fontWeight="700"
                  >
                    {pillar.label.slice(0, 2).toUpperCase()}
                  </text>
                  <text
                    x={pillar.cx}
                    y={pillar.cy + (pillar.cy < 100 ? -29 : 36)}
                    textAnchor="middle"
                    fill={darkSurface ? '#E2E8F0' : '#18181B'}
                    fontSize="11"
                    fontWeight={selected ? '700' : '600'}
                  >
                    {pillar.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Interactive Details */}
        <div className="md:col-span-7 space-y-4">
          <div className="space-y-1">
            <p
              className={`text-xs font-semibold tracking-wide flex items-center gap-1.5 ${
                darkSurface ? 'text-[#5EEAD4]' : 'text-[#0F766E] dark:text-[#5EEAD4]'
              }`}
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>United Nations 2030 Framework · 5 Interconnected Areas</span>
            </p>
            <h3 className="font-display text-lg sm:text-xl font-bold">
              People · Planet · Prosperity · Peace · Partnership
            </h3>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PILLARS.map((pillar) => {
              const selected = pillar.id === active.id;
              return (
                <button
                  key={pillar.id}
                  type="button"
                  onClick={() => setActiveId(pillar.id)}
                  aria-pressed={selected}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    selected
                      ? 'text-[#FFFFFF]'
                      : darkSurface
                        ? 'bg-[#0E3228] text-[#CBD5E1] hover:text-[#FFFFFF]'
                        : 'bg-[#F8FAFC] dark:bg-[#111424] text-[#52525B] dark:text-[#B9BFE3] border border-[#E2E8F0] dark:border-[#2E325C]'
                  }`}
                  style={selected ? { backgroundColor: pillar.color } : undefined}
                >
                  {pillar.label}
                </button>
              );
            })}
          </div>

          <div
            className={`rounded-2xl border p-4 space-y-2 ${
              darkSurface
                ? 'border-[#FFFFFF]/15 bg-[#061B15]/90'
                : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FBF9F5] dark:bg-[#111424]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-[#FFFFFF]"
                  style={{ backgroundColor: active.color }}
                >
                  <ActiveIcon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h4 className="font-display text-base font-bold">{active.label}</h4>
                  <p
                    className={`font-mono text-[11px] ${
                      darkSurface ? 'text-[#94A3B8]' : 'text-[#52525B] dark:text-[#B9BFE3]'
                    }`}
                  >
                    {active.goals}
                  </p>
                </div>
              </div>
            </div>
            <p
              className={`text-sm leading-relaxed ${
                darkSurface ? 'text-[#E2E8F0]' : 'text-[#18181B]/90 dark:text-[#E2E8F0]'
              }`}
            >
              {active.summary}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
