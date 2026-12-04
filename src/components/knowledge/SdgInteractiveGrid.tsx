import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  Droplets,
  Factory,
  Fish,
  Globe2,
  GraduationCap,
  Handshake,
  HeartPulse,
  Leaf,
  Recycle,
  Scale,
  Sprout,
  Sun,
  Trees,
  Users,
  Wallet,
} from 'lucide-react';

export type FivePGroup = 'All' | 'People' | 'Planet' | 'Prosperity' | 'Peace' | 'Partnership';

export interface SdgGoalItem {
  number: number;
  title: string;
  color: string;
  textColor: string;
  pGroup: Exclude<FivePGroup, 'All'>;
  officialFocus: string;
  studentActionExample: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const SDG_GOALS: SdgGoalItem[] = [
  {
    number: 1,
    title: 'No Poverty',
    color: '#E5243B',
    textColor: '#FFFFFF',
    pGroup: 'People',
    officialFocus: 'End poverty in all its forms everywhere.',
    studentActionExample:
      'Expanding access to scholarships, paid internships, and financial literacy across campuses.',
    icon: Wallet,
  },
  {
    number: 2,
    title: 'Zero Hunger',
    color: '#DDA63A',
    textColor: '#18181B',
    pGroup: 'People',
    officialFocus: 'End hunger, achieve food security and improved nutrition, and promote sustainable agriculture.',
    studentActionExample:
      'Supporting student agritech prototypes, campus food drives, and post-harvest waste reduction.',
    icon: Sprout,
  },
  {
    number: 3,
    title: 'Good Health and Well-Being',
    color: '#4C9F38',
    textColor: '#FFFFFF',
    pGroup: 'People',
    officialFocus: 'Ensure healthy lives and promote well-being for all at all ages.',
    studentActionExample:
      'Connecting clean neighbourhood sanitation, public health education, and community outreach.',
    icon: HeartPulse,
  },
  {
    number: 4,
    title: 'Quality Education',
    color: '#C5192D',
    textColor: '#FFFFFF',
    pGroup: 'People',
    officialFocus: 'Ensure inclusive and equitable quality education and promote lifelong learning opportunities.',
    studentActionExample:
      'Running peer tutoring, STEM clinics, and inclusive learning workshops that prepare youth for work.',
    icon: GraduationCap,
  },
  {
    number: 5,
    title: 'Gender Equality',
    color: '#FF3A21',
    textColor: '#FFFFFF',
    pGroup: 'People',
    officialFocus: 'Achieve gender equality and empower all women and girls.',
    studentActionExample:
      'Ensuring fair representation in student leadership, fellowships, technical labs, and community teams.',
    icon: Users,
  },
  {
    number: 6,
    title: 'Clean Water and Sanitation',
    color: '#26BDE2',
    textColor: '#18181B',
    pGroup: 'Planet',
    officialFocus: 'Ensure availability and sustainable management of water and sanitation for all.',
    studentActionExample:
      'Tackling clogged drainage, local waste hotspots, and safe campus/community water access.',
    icon: Droplets,
  },
  {
    number: 7,
    title: 'Affordable and Clean Energy',
    color: '#FCC30B',
    textColor: '#18181B',
    pGroup: 'Prosperity',
    officialFocus: 'Ensure access to affordable, reliable, sustainable and modern energy for all.',
    studentActionExample:
      'Designing resourceful solar, micro-grid, or wind solutions for study spaces and households.',
    icon: Sun,
  },
  {
    number: 8,
    title: 'Decent Work and Economic Growth',
    color: '#A21942',
    textColor: '#FFFFFF',
    pGroup: 'Prosperity',
    officialFocus: 'Promote sustained, inclusive and sustainable economic growth and decent work for all.',
    studentActionExample:
      'Preparing young people with workplace readiness, SIWES placements, and ethical enterprise skills.',
    icon: Briefcase,
  },
  {
    number: 9,
    title: 'Industry, Innovation and Infrastructure',
    color: '#FD6925',
    textColor: '#FFFFFF',
    pGroup: 'Prosperity',
    officialFocus: 'Build resilient infrastructure, promote inclusive industrialization and foster innovation.',
    studentActionExample:
      'Using engineering and civic tech to build practical tools for transport, information, and energy.',
    icon: Factory,
  },
  {
    number: 10,
    title: 'Reduced Inequalities',
    color: '#DD1367',
    textColor: '#FFFFFF',
    pGroup: 'Prosperity',
    officialFocus: 'Reduce inequality within and among countries.',
    studentActionExample:
      'Opening verified opportunity access to underserved schools, rural campuses, and first-gen scholars.',
    icon: Scale,
  },
  {
    number: 11,
    title: 'Sustainable Cities and Communities',
    color: '#FD9D24',
    textColor: '#18181B',
    pGroup: 'Prosperity',
    officialFocus: 'Make cities and human settlements inclusive, safe, resilient and sustainable.',
    studentActionExample:
      'Organising structured neighbourhood clean-ups with local authorities and measurable safety steps.',
    icon: Building2,
  },
  {
    number: 12,
    title: 'Responsible Consumption and Production',
    color: '#BF8B2E',
    textColor: '#FFFFFF',
    pGroup: 'Planet',
    officialFocus: 'Ensure sustainable consumption and production patterns.',
    studentActionExample:
      'Reducing single-use plastic waste on campus and encouraging repair, recycling, and reuse.',
    icon: Recycle,
  },
  {
    number: 13,
    title: 'Climate Action',
    color: '#3F7E44',
    textColor: '#FFFFFF',
    pGroup: 'Planet',
    officialFocus: 'Take urgent action to combat climate change and its impacts.',
    studentActionExample:
      'Leading tree-planting drives, flood-resilience awareness, and low-emission campus habits.',
    icon: Leaf,
  },
  {
    number: 14,
    title: 'Life Below Water',
    color: '#0A97D9',
    textColor: '#FFFFFF',
    pGroup: 'Planet',
    officialFocus: 'Conserve and sustainably use the oceans, seas and marine resources.',
    studentActionExample:
      'Preventing plastic runoff from reaching lagoons, rivers, and coastal fishing communities.',
    icon: Fish,
  },
  {
    number: 15,
    title: 'Life on Land',
    color: '#56C02B',
    textColor: '#18181B',
    pGroup: 'Planet',
    officialFocus: 'Protect, restore and promote sustainable use of terrestrial ecosystems.',
    studentActionExample:
      'Protecting community trees and soil health—echoing community reforestation movements in East Africa.',
    icon: Trees,
  },
  {
    number: 16,
    title: 'Peace, Justice and Strong Institutions',
    color: '#00689D',
    textColor: '#FFFFFF',
    pGroup: 'Peace',
    officialFocus: 'Promote peaceful and inclusive societies, justice for all, and accountable institutions.',
    studentActionExample:
      'Practising fair mediation, transparent accountability, and civic participation in youth bodies.',
    icon: Globe2,
  },
  {
    number: 17,
    title: 'Partnerships for the Goals',
    color: '#19486A',
    textColor: '#FFFFFF',
    pGroup: 'Partnership',
    officialFocus: 'Strengthen the means of implementation and revitalize global partnerships for sustainable development.',
    studentActionExample:
      'Connecting residents, schools, local authorities, businesses, and student clubs to solve problems together.',
    icon: Handshake,
  },
];

interface SdgInteractiveGridProps {
  compact?: boolean;
  darkSurface?: boolean;
}

export const SdgInteractiveGrid: React.FC<SdgInteractiveGridProps> = ({
  compact = false,
  darkSurface = false,
}) => {
  const [selectedNumber, setSelectedNumber] = useState<number>(17);
  const [groupFilter, setGroupFilter] = useState<FivePGroup>('All');

  const selectedGoal = useMemo(
    () => SDG_GOALS.find((g) => g.number === selectedNumber) || SDG_GOALS[0],
    [selectedNumber]
  );

  const visibleGoals = useMemo(
    () =>
      groupFilter === 'All'
        ? SDG_GOALS
        : SDG_GOALS.filter((g) => g.pGroup === groupFilter),
    [groupFilter]
  );

  const wrapperClass = darkSurface
    ? 'rounded-3xl border border-[#FFFFFF]/15 bg-[#0A2920]/90 text-[#F8FAFC] p-5 sm:p-7 space-y-5'
    : 'rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FBF9F5] dark:bg-[#171B30] text-[#18181B] dark:text-[#F8FAFC] p-5 sm:p-7 space-y-5';

  const SelectedIcon = selectedGoal.icon;

  return (
    <section
      aria-label="Interactive 17 Sustainable Development Goals Explorer"
      className={wrapperClass}
    >
      <div className="flex flex-col gap-3.5">
        <div className="space-y-1">
          <p
            className={`text-xs font-semibold tracking-wide ${
              darkSurface ? 'text-[#5EEAD4]' : 'text-[#0F766E] dark:text-[#5EEAD4]'
            }`}
          >
            United Nations 2030 Agenda · Interactive Atlas
          </p>
          <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight">
            The 17 Sustainable Development Goals
          </h3>
          <p
            className={`text-xs sm:text-sm ${
              darkSurface ? 'text-[#CBD5E1]' : 'text-[#52525B] dark:text-[#B9BFE3]'
            }`}
          >
            Select any goal below to inspect its official purpose and local youth action link.
          </p>
        </div>

        {/* 5 Ps Filter Control */}
        <div
          role="group"
          aria-label="Filter goals by the Five Ps"
          className={`inline-flex items-center gap-1 p-1 rounded-xl overflow-x-auto no-scrollbar max-w-full self-start ${
            darkSurface ? 'bg-[#061C15]' : 'bg-[#EFECE4] dark:bg-[#111424]'
          }`}
        >
          {(['All', 'People', 'Planet', 'Prosperity', 'Peace', 'Partnership'] as FivePGroup[]).map(
            (group) => {
              const active = groupFilter === group;
              return (
                <button
                  key={group}
                  type="button"
                  onClick={() => setGroupFilter(group)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? darkSurface
                        ? 'bg-[#10B981] text-[#052E24] font-semibold'
                        : 'bg-[#FFFFFF] dark:bg-[#1F2442] text-[#18181B] dark:text-[#FFFFFF] shadow-xs font-semibold'
                      : darkSurface
                        ? 'text-[#CBD5E1] hover:text-[#FFFFFF]'
                        : 'text-[#52525B] dark:text-[#B9BFE3] hover:text-[#18181B] dark:hover:text-[#FFFFFF]'
                  }`}
                >
                  {group}
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* 17 Official Colour Tiles */}
      <div
        className={`grid gap-2 ${
          compact
            ? 'grid-cols-4 sm:grid-cols-6 md:grid-cols-9'
            : 'grid-cols-3 sm:grid-cols-6 lg:grid-cols-6'
        }`}
      >
        {visibleGoals.map((goal) => {
          const Icon = goal.icon;
          const isSelected = goal.number === selectedGoal.number;
          return (
            <button
              key={goal.number}
              type="button"
              onClick={() => setSelectedNumber(goal.number)}
              aria-pressed={isSelected}
              aria-label={`Goal ${goal.number}: ${goal.title}`}
              style={{ backgroundColor: goal.color, color: goal.textColor }}
              className={`group relative rounded-xl p-2.5 text-left transition-all duration-150 flex flex-col justify-between min-h-[78px] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#18181B] ${
                isSelected
                  ? 'ring-2 ring-offset-2 ring-[#18181B] dark:ring-[#FFFFFF] scale-[1.03] shadow-md'
                  : 'opacity-92 hover:opacity-100 hover:-translate-y-0.5'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono tabular-nums text-xs font-bold leading-none">
                  {String(goal.number).padStart(2, '0')}
                </span>
                <Icon className="w-4 h-4 shrink-0 opacity-90" aria-hidden="true" />
              </div>
              <span className="text-[11px] font-semibold leading-tight line-clamp-2 mt-1.5">
                {goal.title}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Goal Detail Bar */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 transition-colors ${
          darkSurface
            ? 'border-[#FFFFFF]/15 bg-[#061C15]/85'
            : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424]'
        }`}
      >
        <div
          style={{ backgroundColor: selectedGoal.color, color: selectedGoal.textColor }}
          className="w-14 h-14 rounded-2xl shrink-0 flex flex-col items-center justify-center shadow-xs"
        >
          <span className="font-mono tabular-nums text-xs font-bold leading-none">
            SDG {selectedGoal.number}
          </span>
          <SelectedIcon className="w-5 h-5 mt-1" aria-hidden="true" />
        </div>

        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <span
              className={`font-semibold ${
                darkSurface ? 'text-[#5EEAD4]' : 'text-[#0F766E] dark:text-[#5EEAD4]'
              }`}
            >
              Goal {selectedGoal.number} · {selectedGoal.pGroup} Pillar
            </span>
          </div>
          <h4 className="font-display text-base sm:text-lg font-bold">
            {selectedGoal.title}
          </h4>
          <p
            className={`text-xs sm:text-sm leading-relaxed ${
              darkSurface ? 'text-[#E2E8F0]' : 'text-[#18181B]/90 dark:text-[#E2E8F0]'
            }`}
          >
            {selectedGoal.officialFocus}
          </p>
          <p
            className={`text-xs leading-relaxed ${
              darkSurface ? 'text-[#94A3B8]' : 'text-[#52525B] dark:text-[#B9BFE3]'
            }`}
          >
            <strong className="font-semibold">In community practice:</strong>{' '}
            {selectedGoal.studentActionExample}
          </p>
        </div>
      </div>
    </section>
  );
};
