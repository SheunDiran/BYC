import React, { useState } from 'react';
import { Gem, Scale } from 'lucide-react';

export interface GemstoneTeam {
  id: string;
  name: string;
  quality: string;
  primaryColor: string;
  facetLight: string;
  facetDark: string;
  meaning: string;
  practiceNote: string;
}

export const GEMSTONE_TEAMS: GemstoneTeam[] = [
  {
    id: 'diamond',
    name: 'Diamond',
    quality: 'Communication',
    primaryColor: '#0EA5E9',
    facetLight: '#E0F2FE',
    facetDark: '#0369A1',
    meaning:
      'Not simply speaking confidently or being the loudest voice in the room—also listening deeply and helping peers contribute meaningfully.',
    practiceNote:
      'In the Pressure Room, Team Diamond mediated disagreements honestly while keeping task accountability intact.',
  },
  {
    id: 'ruby',
    name: 'Ruby',
    quality: 'Emotional Intelligence',
    primaryColor: '#E11D48',
    facetLight: '#FFE4E6',
    facetDark: '#9F1239',
    meaning:
      'Recognising how emotions shape decisions, pressure responses, and team trust before reacting impulsively.',
    practiceNote:
      'Notice frustration or disengagement early so quiet problems do not derail the whole group.',
  },
  {
    id: 'sapphire',
    name: 'Sapphire',
    quality: 'Conflict Resolution',
    primaryColor: '#2563EB',
    facetLight: '#DBEAFE',
    facetDark: '#1E3A8A',
    meaning:
      'Disagreements are not automatically signs of failure; handled fairly, they sharpen clarity and build stronger respect.',
    practiceNote:
      'Address tensions directly without humiliating people or sweeping difficult issues under the rug.',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    quality: 'Collaboration',
    primaryColor: '#059669',
    facetLight: '#D1FAE5',
    facetDark: '#065F46',
    meaning:
      'Valuing diverse strengths, personalities, and perspectives beyond our own individual credit.',
    practiceNote:
      'Complex community goals require residents, peers, schools, and partners working together.',
  },
  {
    id: 'pearl',
    name: 'Pearl',
    quality: 'Service Leadership',
    primaryColor: '#64748B',
    facetLight: '#F1F5F9',
    facetDark: '#334155',
    meaning:
      'Shifting focus from personal applause and status to the growth, dignity, and well-being of the people you serve.',
    practiceNote:
      'People are human contributors whose abilities and lives matter—not tools to hit a target.',
  },
  {
    id: 'onyx',
    name: 'Onyx',
    quality: 'Resilience',
    primaryColor: '#18181B',
    facetLight: '#E4E4E7',
    facetDark: '#09090B',
    meaning:
      'Staying steady when timelines tighten, plans shift, or obstacles test a team’s resolve under real pressure.',
    practiceNote:
      'Repeatedly showing up and correcting course beats waiting for smooth, trouble-free conditions.',
  },
  {
    id: 'alexandrite',
    name: 'Alexandrite',
    quality: 'Creativity & Humility',
    primaryColor: '#7C3AED',
    facetLight: '#EDE9FE',
    facetDark: '#5B21B6',
    meaning:
      'Adapting thoughtfully with fresh solutions while staying grounded enough to learn from others and welcome correction.',
    practiceNote:
      'Like Alexandrite shifting hue in different light, adaptive leaders balance resourcefulness with teachability.',
  },
];

const GemFacetSvg: React.FC<{ team: GemstoneTeam; size?: number }> = ({ team, size = 44 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      {/* Top crown */}
      <polygon
        points="18,12 46,12 56,26 8,26"
        fill={team.facetLight}
        stroke={team.facetDark}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Center table */}
      <polygon
        points="24,16 40,16 44,26 20,26"
        fill={team.primaryColor}
        fillOpacity="0.82"
      />
      {/* Lower pavilion */}
      <polygon
        points="8,26 56,26 32,54"
        fill={team.primaryColor}
        stroke={team.facetDark}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Internal facets */}
      <polygon
        points="20,26 44,26 32,54"
        fill={team.facetDark}
        fillOpacity="0.45"
      />
      <line x1="18" y1="12" x2="20" y2="26" stroke={team.facetDark} strokeWidth="1.5" />
      <line x1="46" y1="12" x2="44" y2="26" stroke={team.facetDark} strokeWidth="1.5" />
    </svg>
  );
};

export const GemstoneTeamsShowcase: React.FC<{ darkSurface?: boolean }> = ({
  darkSurface = false,
}) => {
  const [selectedId, setSelectedId] = useState<string>('diamond');
  const active = GEMSTONE_TEAMS.find((g) => g.id === selectedId) || GEMSTONE_TEAMS[0];

  return (
    <section
      aria-label="Interactive Seven Gemstone Teams Presentation"
      className={`rounded-3xl border p-5 sm:p-7 space-y-5 ${
        darkSurface
          ? 'border-[#FFFFFF]/15 bg-[#08241C]/95 text-[#F8FAFC]'
          : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#18181B] dark:text-[#F8FAFC]'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <p
            className={`text-xs font-semibold tracking-wide flex items-center gap-1.5 ${
              darkSurface ? 'text-[#5EEAD4]' : 'text-[#0F766E] dark:text-[#5EEAD4]'
            }`}
          >
            <Gem className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Take The Lead 3.0 · Stage 2 Interactive Showcase</span>
          </p>
          <h3 className="font-display text-lg sm:text-xl font-bold">
            The Seven Gemstone Teams
          </h3>
          <p
            className={`text-xs sm:text-sm ${
              darkSurface ? 'text-[#CBD5E1]' : 'text-[#52525B] dark:text-[#B9BFE3]'
            }`}
          >
            Seven complementary leadership qualities designed to move together as one team.
          </p>
        </div>
      </div>

      {/* 7 Interactive Gem Selectors */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {GEMSTONE_TEAMS.map((team) => {
          const isSelected = team.id === active.id;
          return (
            <button
              key={team.id}
              type="button"
              onClick={() => setSelectedId(team.id)}
              aria-pressed={isSelected}
              className={`rounded-2xl border p-3 text-center flex flex-col items-center gap-2 transition-all duration-150 ${
                isSelected
                  ? darkSurface
                    ? 'border-[#5EEAD4] bg-[#0F382C] shadow-md -translate-y-0.5'
                    : 'border-[#0F766E] bg-[#F0FDFA] dark:bg-[#132C2A] shadow-sm -translate-y-0.5'
                  : darkSurface
                    ? 'border-[#FFFFFF]/12 bg-[#061D17] hover:border-[#FFFFFF]/30'
                    : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] hover:border-[#0F766E]/50'
              }`}
            >
              <GemFacetSvg team={team} size={38} />
              <div className="space-y-0.5">
                <p className="font-display text-xs font-bold leading-tight">{team.name}</p>
                <p
                  className={`text-[11px] leading-tight line-clamp-2 ${
                    darkSurface ? 'text-[#CBD5E1]' : 'text-[#52525B] dark:text-[#B9BFE3]'
                  }`}
                >
                  {team.quality}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Gem Detail Panel */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center ${
          darkSurface
            ? 'border-[#FFFFFF]/15 bg-[#061A14]'
            : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FBF9F5] dark:bg-[#111424]'
        }`}
      >
        <div className="md:col-span-4 flex items-center gap-4">
          <div
            className={`w-16 h-16 rounded-2xl border flex items-center justify-center shrink-0 ${
              darkSurface
                ? 'border-[#FFFFFF]/15 bg-[#0C2F25]'
                : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36]'
            }`}
          >
            <GemFacetSvg team={active} size={46} />
          </div>
          <div>
            <p
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: active.primaryColor }}
            >
              Team {active.name}
            </p>
            <h4 className="font-display text-lg font-bold">{active.quality}</h4>
          </div>
        </div>

        <div className="md:col-span-8 space-y-2">
          <p
            className={`text-sm leading-relaxed ${
              darkSurface ? 'text-[#E2E8F0]' : 'text-[#18181B]/90 dark:text-[#E2E8F0]'
            }`}
          >
            {active.meaning}
          </p>
          <p
            className={`text-xs leading-relaxed flex items-start gap-2 ${
              darkSurface ? 'text-[#94A3B8]' : 'text-[#52525B] dark:text-[#B9BFE3]'
            }`}
          >
            <Scale className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
            <span>{active.practiceNote}</span>
          </p>
        </div>
      </div>
    </section>
  );
};
