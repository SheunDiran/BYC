import React from 'react';
import { Link } from 'react-router-dom';
import {
  BellRing,
  CloudCog,
  Compass,
  Globe2,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import futureVisionImg from '../assets/images/future_vision_hero_backdrop_1795782416188.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { PageHeroBanner } from '../components/PageHeroBanner.tsx';
import { PWAInstallCard } from '../components/PWAInstallCard.tsx';
import { ScrollReveal } from '../components/ScrollReveal.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';

const ROADMAP_PHASES = [
  {
    phase: 'Available Now',
    title: 'Multi-University Opportunity Companion & PWA',
    icon: Compass,
    points: [
      '20 structured opportunity categories with A–G multi-facet, mode, funding, and deadline filters',
      'Personal Saved & Application Deadline Tracker with .ics calendar export',
      'Personalised Opportunity Recommendations & Career Readiness Guides',
      'Authenticated Contributor Portal with duplicate check & Admin moderation queue',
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
    <AppShell pageTitle="Roadmap & App Info" savedCount={savedIds.length} transparentHero={true}>
      <PageHeroBanner
        withNavOffset
        scrimVariant="gold"
        imageSrc={futureVisionImg}
        imageAlt="Futuristic sunlit student campus pathway"
        eyebrow="Product Roadmap & Vision"
        title="Growing into every student's lifelong opportunity companion."
        subtitle="Here is what is live today, what is actively engineered next, and how Beyond the Classroom connects universities cleanly without noisy group-chat chaos."
        compact
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {ROADMAP_PHASES.map((item, idx) => {
            const Icon = item.icon;
            return (
              <ScrollReveal key={item.title} delay={idx * 0.05}>
                <section className="h-full rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                      {item.phase}
                    </span>
                    <Icon className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" />
                  </div>
                  <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                    {item.title}
                  </h2>
                  <ul className="space-y-2 text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                    {item.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-1" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </ScrollReveal>
            );
          })}
        </div>

        <ScrollReveal>
          <PWAInstallCard />
        </ScrollReveal>

        <ScrollReveal>
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-sm text-[#18181B] dark:text-[#F4F6FF]">
              <Smartphone className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" />
              <span>Want to contribute ideas or share an opportunity?</span>
            </div>
            <Link
              to="/contribute"
              className="min-h-[42px] px-4 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center hover:bg-[#0D5F59] transition-colors"
            >
              Go to Contribute Portal
            </Link>
          </div>
        </ScrollReveal>
      </div>
    </AppShell>
  );
};
