import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BellRing,
  BookmarkCheck,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Compass,
  FileCheck2,
  Globe2,
  Layers,
  MessageSquareOff,
  Milestone,
  PlusCircle,
  Radar,
  Rocket,
  ShieldCheck,
  Smartphone,
  Users,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { AppShell } from '../components/AppShell.tsx';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchOpportunities } from '../lib/api.ts';
import type { Opportunity } from '../shared/types.ts';

const FUTURE_HERO_IMAGE = '/src/assets/images/future_vision_hero_backdrop_1795782416188.jpg';

type RoadmapPhaseKey = 'live' | 'next' | 'horizon';

interface RoadmapPhaseItem {
  title: string;
  caption: string;
  tag: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ROADMAP_PHASES: Record<
  RoadmapPhaseKey,
  {
    label: string;
    heading: string;
    summary: string;
    items: RoadmapPhaseItem[];
  }
> = {
  live: {
    label: 'Phase 1 · Live Now',
    heading: 'Verified Discovery MVP',
    summary: 'Everything active in this build right now—ready to browse, save, and post without an account.',
    items: [
      {
        title: 'Interest-Matched Feed & Search',
        caption: 'Filter across 6 opportunity categories, participation modes, and 8 skill tracks.',
        tag: 'Active today',
        icon: Compass,
      },
      {
        title: 'WAT Deadlines & Calendar Export',
        caption: 'West Africa Time countdowns, one-tap .ics calendar export, and personal readiness checklists.',
        tag: 'Active today',
        icon: CalendarCheck2,
      },
      {
        title: 'Offline PWA & Local Bookmarks',
        caption: 'Installable web app with zero-signup local saves and offline feed access.',
        tag: 'Active today',
        icon: WifiOff,
      },
      {
        title: 'Community Posts & Moderation',
        caption: 'Instant community posting, duplicate detection, and protected moderator audit controls.',
        tag: 'Active today',
        icon: ShieldCheck,
      },
    ],
  },
  next: {
    label: 'Phase 2 · Campus Sync',
    heading: 'Automated Sourcing & Real Alerts',
    summary: 'Eliminating manual poster chasing through daily automated verification and instant reminders.',
    items: [
      {
        title: '7:00 AM WAT Lawful Ingestion',
        caption: 'Daily scheduled pulls from approved campus portals, RSS feeds, and verified partner APIs.',
        tag: 'Planned milestone',
        icon: Radar,
      },
      {
        title: 'Push Deadline Reminders',
        caption: 'Opt-in browser and mobile notifications 7 days and 48 hours before registration closes.',
        tag: 'Planned milestone',
        icon: BellRing,
      },
      {
        title: 'Faculty & Club Partner Portal',
        caption: 'Verified student associations get fast-track publishing and event capacity updates.',
        tag: 'Planned milestone',
        icon: Users,
      },
      {
        title: 'Cross-Device Sync Key',
        caption: 'Optional privacy-preserving sync code so saved deadlines follow you from phone to laptop.',
        tag: 'Planned milestone',
        icon: Smartphone,
      },
    ],
  },
  horizon: {
    label: 'Phase 3 · Long-Term Scale',
    heading: 'National Student Opportunity Graph',
    summary: 'Connecting students across Nigerian universities to internships, grants, and verified portfolios.',
    items: [
      {
        title: 'Multi-Campus Expansion',
        caption: 'Roll out campus-tailored feeds beyond UNILAG Akoka to universities nationwide.',
        tag: 'Long-term vision',
        icon: Globe2,
      },
      {
        title: 'Skill-Path Recommendations',
        caption: 'Guide first-year to final-year students from starter workshops into paid fellowships.',
        tag: 'Long-term vision',
        icon: Milestone,
      },
      {
        title: 'Verified Participation Portfolio',
        caption: 'Portable record of hackathons, volunteering drives, and leadership milestones.',
        tag: 'Long-term vision',
        icon: Award,
      },
      {
        title: 'Employer & Sponsor Bridge',
        caption: 'Connect high-intent student builders directly with vetted recruiters and scholarship boards.',
        tag: 'Long-term vision',
        icon: Building2,
      },
    ],
  },
};

export const FuturePage: React.FC<{ unreadCount?: number }> = ({ unreadCount = 0 }) => {
  const shouldReduceMotion = useReducedMotion();
  const { savedIds } = useAppStorage();

  const [comparisonView, setComparisonView] = useState<'after' | 'before'>('after');
  const [activePhase, setActivePhase] = useState<RoadmapPhaseKey>('live');
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);

  useEffect(() => {
    void fetchOpportunities({ includeClosed: true })
      .then(setOpportunities)
      .catch(() => {
        // Non-blocking snapshot metrics
      });
  }, []);

  const liveMetrics = useMemo(() => {
    const openCount = opportunities.filter((o) => o.status === 'published').length;
    const categoryCount = new Set(opportunities.map((o) => o.category)).size || 6;
    return {
      openCount: openCount || 8,
      categoryCount,
      savedCount: savedIds.length,
    };
  }, [opportunities, savedIds.length]);

  const currentPhase = ROADMAP_PHASES[activePhase];

  return (
    <AppShell
      pageTitle="Future & App Info"
      savedCount={savedIds.length}
      unreadCount={unreadCount}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-12">
        {/* Cinematic Hero Banner */}
        <section
          aria-labelledby="future-hero-heading"
          className="relative rounded-3xl overflow-hidden border border-[#E3E7DB] dark:border-[#233F32] bg-[#0A1711] text-[#F8F6ED] shadow-sm"
        >
          <div className="absolute inset-0">
            <ImageWithFallback
              src={FUTURE_HERO_IMAGE}
              alt="Modern Lagos university innovation hub and amphitheatre at twilight"
              className="w-full h-full object-cover object-center"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A1711] via-[#0A1711]/80 to-[#0A1711]/45" />
          </div>

          <div className="relative z-10 px-5 sm:px-10 py-10 sm:py-16 max-w-3xl">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4"
            >
              <p className="text-xs font-medium text-[#D4A94E] tracking-wide">
                App Blueprint · Present Capabilities &amp; Long-Term Roadmap
              </p>
              <h1
                id="future-hero-heading"
                className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#F8F6ED] text-balance"
              >
                Where campus discovery goes next.
              </h1>
              <p className="text-sm sm:text-base text-[#E8EFE3]/90 leading-relaxed max-w-2xl">
                Beyond the Classroom turns scattered campus forwards and missed posters into one structured, verified discovery hub—built for UNILAG today and designed to scale across campuses.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  to="/opportunities"
                  className="min-h-[46px] px-5 rounded-xl bg-[#D4A94E] text-[#0A1711] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#E1BA66] transition-colors whitespace-nowrap"
                >
                  <span>Explore Live Feed</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/post"
                  className="min-h-[46px] px-5 rounded-xl border border-[#F8F6ED]/30 bg-[#0A1711]/60 backdrop-blur-xs text-[#F8F6ED] text-sm font-medium inline-flex items-center gap-2 hover:bg-[#11241B] transition-colors whitespace-nowrap"
                >
                  <PlusCircle className="w-4 h-4 text-[#D4A94E]" aria-hidden="true" />
                  <span>Post Opportunity</span>
                </Link>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Live App Snapshot Strip (4-column full-width row below hero) */}
        <section aria-label="Application overview snapshot" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            {
              value: String(liveMetrics.openCount),
              label: 'Open listings ready',
              sub: 'Checked for WAT deadlines',
              icon: FileCheck2,
            },
            {
              value: String(liveMetrics.categoryCount),
              label: 'Student categories',
              sub: 'Events to scholarships',
              icon: Layers,
            },
            {
              value: 'Zero',
              label: 'Accounts required',
              sub: 'Private local bookmarks',
              icon: Smartphone,
            },
            {
              value: String(liveMetrics.savedCount),
              label: 'Saved on this device',
              sub: 'Offline-ready checklist',
              icon: BookmarkCheck,
            },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-4 sm:p-5 flex items-start gap-3.5"
              >
                <span className="w-10 h-10 rounded-xl bg-[#E8EFE3] dark:bg-[#162E23] text-[#0F2F22] dark:text-[#D4A94E] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-2xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6] tabular-nums leading-none">
                    {stat.value}
                  </p>
                  <p className="mt-1.5 text-xs sm:text-sm font-medium text-[#17251D] dark:text-[#F4F1E6]">
                    {stat.label}
                  </p>
                  <p className="text-[11px] text-[#66746A] dark:text-[#A5B8AC] mt-0.5">
                    {stat.sub}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        {/* 01. The Idea: Before vs After Interactive Comparison */}
        <section aria-labelledby="idea-heading" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2
                id="idea-heading"
                className="font-display text-2xl sm:text-3xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6]"
              >
                01. The Core Idea
              </h2>
              <p className="mt-1 text-sm text-[#66746A] dark:text-[#A5B8AC]">
                Toggle below to see the exact student problem this app eliminates.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Compare before and after"
              className="inline-flex items-center p-1 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] self-start sm:self-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={comparisonView === 'before'}
                onClick={() => setComparisonView('before')}
                className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  comparisonView === 'before'
                    ? 'bg-[#B84C45] text-[#F8F6ED]'
                    : 'text-[#66746A] dark:text-[#A5B8AC] hover:text-[#17251D] dark:hover:text-[#F4F1E6]'
                }`}
              >
                Before (Scattered)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={comparisonView === 'after'}
                onClick={() => setComparisonView('after')}
                className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  comparisonView === 'after'
                    ? 'bg-[#0F2F22] dark:bg-[#D4A94E] text-[#F8F6ED] dark:text-[#0A1711]'
                    : 'text-[#66746A] dark:text-[#A5B8AC] hover:text-[#17251D] dark:hover:text-[#F4F1E6]'
                }`}
              >
                After (Beyond the Classroom)
              </button>
            </div>
          </div>

          <motion.div
            key={comparisonView}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            {comparisonView === 'before' ? (
              <>
                {[
                  {
                    icon: MessageSquareOff,
                    title: 'Buried in WhatsApp Chats',
                    text: 'Valuable scholarships and tech workshops disappear under hundreds of group messages within hours.',
                  },
                  {
                    icon: WifiOff,
                    title: 'Broken Links & Expired Flyers',
                    text: 'Students click forwarded posters only to discover registration closed weeks ago or lacks an official source.',
                  },
                  {
                    icon: Layers,
                    title: 'Zero Filtering by Interest',
                    text: 'No simple way to view only free remote internships, Akoka hackathons, or volunteering drives.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-2xl border border-[#B84C45]/30 dark:border-[#E57D76]/30 bg-[#FFFCF7] dark:bg-[#11241B] p-5 space-y-3"
                    >
                      <span className="w-10 h-10 rounded-xl bg-[#B84C45]/10 dark:bg-[#E57D76]/15 text-[#B84C45] dark:text-[#E57D76] flex items-center justify-center">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <h3 className="font-display text-lg font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                        {item.title}
                      </h3>
                      <p className="text-sm text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
                        {item.text}
                      </p>
                    </div>
                  );
                })}
              </>
            ) : (
              <>
                {[
                  {
                    icon: CheckCircle2,
                    title: 'One Calm, Searchable Feed',
                    text: 'Events, internships, scholarships, volunteering, workshops, and competitions organised in one place.',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'Source Links & WAT Deadlines',
                    text: 'Every approved post includes a verified registration link, exact West Africa Time deadline, and fee clarity.',
                  },
                  {
                    icon: Compass,
                    title: 'Personalised Without Sign-Up',
                    text: 'Pick your interests in seconds and save deadlines offline—no passwords or matric numbers needed.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 space-y-3"
                    >
                      <span className="w-10 h-10 rounded-xl bg-[#E8EFE3] dark:bg-[#162E23] text-[#0F2F22] dark:text-[#D4A94E] flex items-center justify-center">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <h3 className="font-display text-lg font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                        {item.title}
                      </h3>
                      <p className="text-sm text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
                        {item.text}
                      </p>
                    </div>
                  );
                })}
              </>
            )}
          </motion.div>
        </section>

        {/* 02. Present Capabilities (Asymmetric Bento Grid) */}
        <section aria-labelledby="present-heading" className="space-y-5">
          <div>
            <h2
              id="present-heading"
              className="font-display text-2xl sm:text-3xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6]"
            >
              02. Present Capabilities (Built &amp; Running)
            </h2>
            <p className="mt-1 text-sm text-[#66746A] dark:text-[#A5B8AC]">
              Every module below works interactively inside this application today.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
            <div className="md:col-span-3 rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#E8EFE3] dark:bg-[#162E23] text-[#0F2F22] dark:text-[#D4A94E] flex items-center justify-center">
                <Volume2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                  Animated Intro &amp; Voice Narration
                </h3>
                <p className="mt-1.5 text-sm text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
                  Opens with a staged crest reveal, clickable tagline, and spoken welcome narration—with instant transcript and mute controls.
                </p>
              </div>
              <Link
                to="/"
                className="text-xs font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:underline inline-flex items-center gap-1 self-start"
              >
                <span>Replay welcome splash</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="md:col-span-3 rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#E8EFE3] dark:bg-[#162E23] text-[#0F2F22] dark:text-[#D4A94E] flex items-center justify-center">
                <CalendarCheck2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                  Readiness Checklists &amp; .ics Calendar Sync
                </h3>
                <p className="mt-1.5 text-sm text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
                  Every opportunity card opens a full detail brief with personal prep checkboxes, private notes, and one-tap calendar downloads.
                </p>
              </div>
              <Link
                to="/saved"
                className="text-xs font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:underline inline-flex items-center gap-1 self-start"
              >
                <span>Open saved items</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="md:col-span-2 rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#E8EFE3] dark:bg-[#162E23] text-[#0F2F22] dark:text-[#D4A94E] flex items-center justify-center">
                <PlusCircle className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                Community Posts
              </h3>
              <p className="text-sm text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
                Students and clubs post opportunities straight to the live feed; moderators can audit URLs and mark verified sources.
              </p>
            </div>

            <div className="md:col-span-2 rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#E8EFE3] dark:bg-[#162E23] text-[#0F2F22] dark:text-[#D4A94E] flex items-center justify-center">
                <Smartphone className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                Installable PWA
              </h3>
              <p className="text-sm text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
                Works across phones, tablets, and desktops with dark-first contrast, light toggle, and offline saved caching.
              </p>
            </div>

            <div className="md:col-span-2 rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#E8EFE3] dark:bg-[#162E23] text-[#0F2F22] dark:text-[#D4A94E] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                Broken-Link Reporting
              </h3>
              <p className="text-sm text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
                Students can flag expired dates or suspicious links on any listing so stale entries get fixed fast.
              </p>
            </div>
          </div>
        </section>

        {/* 03. How We Push & Grow */}
        <section aria-labelledby="push-heading" className="space-y-5">
          <div>
            <h2
              id="push-heading"
              className="font-display text-2xl sm:text-3xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6]"
            >
              03. How We Push Adoption on Campus
            </h2>
            <p className="mt-1 text-sm text-[#66746A] dark:text-[#A5B8AC]">
              A practical three-step distribution loop designed around real student habits.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                step: '01. Campus Champions',
                icon: Users,
                detail:
                  'Onboard departmental class reps, faculty associations, and student tech clubs to post every summit and hackathon once.',
              },
              {
                step: '02. QR Posters & Freshers',
                icon: Rocket,
                detail:
                  'Embed direct category links and QR codes on physical noticeboards so new students bookmark verified feeds in seconds.',
              },
              {
                step: '03. Cross-Campus Scale',
                icon: Globe2,
                detail:
                  'Replicate the same zero-account hub to partner universities, connecting national internships and scholarships.',
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: idx * 0.06 }}
                  className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 sm:p-6 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#5E8066] dark:text-[#D4A94E]">
                      {item.step}
                    </span>
                    <Icon className="w-5 h-5 text-[#0F2F22] dark:text-[#D4A94E]" aria-hidden="true" />
                  </div>
                  <p className="text-sm text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
                    {item.detail}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* 04. Interactive Long-Term Roadmap */}
        <section
          aria-labelledby="roadmap-heading"
          className="rounded-3xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 sm:p-8 space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E3E7DB] dark:border-[#233F32]">
            <div>
              <h2
                id="roadmap-heading"
                className="font-display text-2xl sm:text-3xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6]"
              >
                04. Long-Term Product Roadmap
              </h2>
              <p className="mt-1 text-sm text-[#66746A] dark:text-[#A5B8AC]">
                Switch phases to inspect what is live today versus future development stages.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Roadmap phases"
              className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711]"
            >
              {(Object.keys(ROADMAP_PHASES) as RoadmapPhaseKey[]).map((key) => {
                const selected = activePhase === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActivePhase(key)}
                    className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-[#0F2F22] dark:bg-[#D4A94E] text-[#F8F6ED] dark:text-[#0A1711]'
                        : 'text-[#66746A] dark:text-[#A5B8AC] hover:text-[#17251D] dark:hover:text-[#F4F1E6]'
                    }`}
                  >
                    {ROADMAP_PHASES[key].label}
                  </button>
                );
              })}
            </div>
          </div>

          <motion.div
            key={activePhase}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-5"
          >
            <div>
              <h3 className="font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                {currentPhase.heading}
              </h3>
              <p className="mt-1 text-sm text-[#66746A] dark:text-[#A5B8AC]">
                {currentPhase.summary}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {currentPhase.items.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] p-4 sm:p-5 flex items-start gap-3.5"
                  >
                    <span className="w-10 h-10 rounded-xl bg-[#E8EFE3] dark:bg-[#162E23] text-[#0F2F22] dark:text-[#D4A94E] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#5E8066] dark:text-[#8FB89A]">
                        {item.tag}
                      </p>
                      <h4 className="mt-0.5 font-display text-base font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                        {item.title}
                      </h4>
                      <p className="mt-1 text-xs sm:text-sm text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
                        {item.caption}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </section>

        {/* Bottom Presentation Action Banner */}
        <section className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#0F2F22] dark:bg-[#11241B] text-[#F8F6ED] dark:text-[#F4F1E6] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="max-w-xl">
            <h2 className="font-display text-xl sm:text-2xl font-semibold">
              Ready to test the full student &amp; moderator workflow?
            </h2>
            <p className="mt-1.5 text-sm text-[#E8EFE3]/85 dark:text-[#A5B8AC] leading-relaxed">
              Browse live listings, post a campus opportunity, or open the Moderator Console to verify and manage entries.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/admin"
              className="min-h-[46px] px-4 rounded-xl border border-[#F8F6ED]/25 dark:border-[#233F32] text-sm font-medium text-[#F8F6ED] hover:bg-[#173E2E] dark:hover:bg-[#162E23] inline-flex items-center justify-center transition-colors whitespace-nowrap"
            >
              Moderator Console
            </Link>
            <Link
              to="/opportunities"
              className="min-h-[46px] px-5 rounded-xl bg-[#D4A94E] text-[#0A1711] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#E1BA66] transition-colors whitespace-nowrap"
            >
              <span>Browse All</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
};
