import React from 'react';
import { Link } from 'react-router-dom';
import {
  BellRing,
  CloudCog,
  Compass,
  Globe2,
  Milestone,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { PWAInstallCard } from '../components/PWAInstallCard.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';

const ROADMAP_PHASES = [
  {
    phase: 'Available Now',
    title: 'Multi-University Opportunity Companion & PWA',
    icon: Compass,
    points: [
      '14 expandable categories with multi-institution, mode, and deadline filters',
      'Personal Saved & Application Deadline Tracker with .ics calendar export',
      'Grounded AI Opportunity Assistant & interactive Preparation Guides',
      'Authenticated Contributor Portal with draft saving & Admin moderation queue',
    ],
  },
  {
    phase: 'Next Milestone',
    title: 'Cross-Device Account Sync & Smart Reminders',
    icon: CloudCog,
    points: [
      'Optional student cloud sync so bookmarks and tracker notes follow across phone and laptop',
      'Automated weekly email digests tailored strictly to your chosen categories',
    ],
  },
  {
    phase: 'Campus Network',
    title: 'Automated Official University Notice Feeds',
    icon: Globe2,
    points: [
      'Direct verified feeds from university career centres, research offices, and student guilds',
      'Campus ambassador verification badges across West African universities',
    ],
  },
  {
    phase: 'Proactive Guidance',
    title: 'Deadline Readiness & Peer Cohorts',
    icon: BellRing,
    points: [
      '7-day and 48-hour checklist nudges before scholarship and internship cut-offs',
      'Team-matching rooms for inter-university hackathons and case competitions',
    ],
  },
];

export const FuturePage: React.FC = () => {
  const { savedIds } = useAppStorage();

  return (
    <AppShell pageTitle="Roadmap & App Info" savedCount={savedIds.length}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        <section className="relative overflow-hidden rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#173D32] text-[#F7EFE6] p-6 sm:p-10">
          <div className="relative z-10 max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D8C39E]">
              <Milestone className="w-4 h-4" />
              <span>Product Roadmap &amp; Vision</span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold leading-tight">
              Growing into every student&apos;s lifelong opportunity companion.
            </h1>
            <p className="text-sm sm:text-base text-[#DCE6DA]/90 leading-relaxed">
              Here is what is live today, what is actively engineered next, and how Beyond the Classroom connects universities cleanly without noisy group-chat chaos.
            </p>
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {ROADMAP_PHASES.map((item) => {
            const Icon = item.icon;
            return (
              <section
                key={item.title}
                className="rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                    {item.phase}
                  </span>
                  <Icon className="w-5 h-5 text-[#173D32] dark:text-[#D8C39E]" />
                </div>
                <h2 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                  {item.title}
                </h2>
                <ul className="space-y-2 text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC] leading-relaxed">
                  {item.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-[#173D32] dark:text-[#D8C39E] shrink-0 mt-1" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <PWAInstallCard />

        <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm text-[#242A26] dark:text-[#F4EFE7]">
            <Smartphone className="w-5 h-5 text-[#173D32] dark:text-[#D8C39E]" />
            <span>Want to contribute ideas or share an opportunity?</span>
          </div>
          <Link
            to="/contribute"
            className="min-h-[42px] px-4 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center"
          >
            Go to Contribute Portal
          </Link>
        </div>
      </div>
    </AppShell>
  );
};
