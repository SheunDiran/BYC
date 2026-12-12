import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  Compass,
  Copy,
  FileCheck2,
  HeartHandshake,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react';
import careerHeroImg from '../assets/images/hero_career_internship_1795779548836.jpg';
import workshopHeroImg from '../assets/images/welcome_students_workshop_1795779547728.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import {
  CV_READINESS_CATEGORIES,
  calculateCvReadinessProgress,
  type CvChecklistCategoryId,
} from '../lib/cvReadiness.ts';

type CategoryFilter = 'ALL' | CvChecklistCategoryId;

const AnimatedPercentage: React.FC<{ value: number; reduceMotion: boolean | null }> = ({
  value,
  reduceMotion,
}) => {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    if (reduceMotion) {
      setDisplay(value);
      prevRef.current = value;
      return undefined;
    }
    const controls = animate(prevRef.current, value, {
      duration: 0.35,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    prevRef.current = value;
    return () => controls.stop();
  }, [value, reduceMotion]);

  return <>{display}%</>;
};

export const CareerPage: React.FC = () => {
  const {
    savedIds,
    cvChecklistIds,
    toggleCvChecklistItem,
    resetCvChecklist,
    restoreCvChecklist,
  } = useAppStorage();

  const shouldReduceMotion = useReducedMotion();
  const [activeFilter, setActiveFilter] = useState<CategoryFilter>('ALL');
  const [lastClearedIds, setLastClearedIds] = useState<string[] | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Proof-of-Work & Impact Bullet Builder state (persisted locally)
  const BULLET_SOURCES = [
    'Coursework',
    'Volunteering',
    'Campus Event',
    'Hackathon',
    'Creative & Sports',
    'Club Role',
  ] as const;
  const ACTION_VERBS = ['Built', 'Led', 'Organised', 'Researched', 'Coordinated', 'Designed', 'Directed', 'Coached'] as const;

  const [bulletSource, setBulletSource] = useState<string>('Volunteering');
  const [bulletVerb, setBulletVerb] = useState<string>('Organised');
  const [bulletWork, setBulletWork] = useState('');
  const [bulletTools, setBulletTools] = useState('');
  const [bulletOutcome, setBulletOutcome] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedBullets, setSavedBullets] = useState<{ id: string; source: string; text: string }[]>(() => {
    try {
      const raw = window.localStorage.getItem('btc_career_bullets_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return [
      {
        id: 'sample-bullet-1',
        source: 'Campus Event',
        text: 'Organised a 3-day faculty career & portfolio showcase using Canva and Google Forms, attracting 240+ undergraduates and 6 guest alumni mentors.',
      },
    ];
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('btc_career_bullets_v1', JSON.stringify(savedBullets));
    } catch {
      // Ignore storage error
    }
  }, [savedBullets]);

  const liveBulletPreview = useMemo(() => {
    const work = bulletWork.trim() || 'a peer mentoring & portfolio review clinic';
    const tools = bulletTools.trim() ? ` using ${bulletTools.trim()}` : '';
    const outcome = bulletOutcome.trim()
      ? `, ${bulletOutcome.trim().replace(/^[,\s]+/, '')}`
      : ', supporting 45+ first-year students';
    return `${bulletVerb} ${work}${tools}${outcome}.`.replace(/\.\.$/, '.');
  }, [bulletVerb, bulletWork, bulletTools, bulletOutcome]);

  const copyTextSafe = async (id: string, text: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Ignore clipboard rejection
    }
  };

  const handleSaveBullet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulletWork.trim()) return;
    const item = {
      id: `b-${Date.now().toString(36)}`,
      source: bulletSource,
      text: liveBulletPreview,
    };
    setSavedBullets((prev) => [item, ...prev].slice(0, 20));
    setBulletWork('');
    setBulletTools('');
    setBulletOutcome('');
  };

  const progress = useMemo(
    () => calculateCvReadinessProgress(cvChecklistIds),
    [cvChecklistIds]
  );

  const visibleCategories = useMemo(
    () =>
      activeFilter === 'ALL'
        ? CV_READINESS_CATEGORIES
        : CV_READINESS_CATEGORIES.filter((cat) => cat.id === activeFilter),
    [activeFilter]
  );

  const handleToggleItem = (id: string) => {
    setLastClearedIds(null);
    toggleCvChecklistItem(id);
  };

  const handleReset = () => {
    if (cvChecklistIds.length === 0) return;
    setLastClearedIds([...cvChecklistIds]);
    resetCvChecklist();
  };

  const handleUndoReset = () => {
    if (!lastClearedIds || lastClearedIds.length === 0) return;
    restoreCvChecklist(lastClearedIds);
    setLastClearedIds(null);
  };

  const scrollToChecklist = () => {
    const el = document.getElementById('cv-readiness-checklist');
    if (el) {
      el.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  return (
    <AppShell pageTitle="Career Hub" savedCount={savedIds.length} transparentHero={true}>
      {/* HERO — Warm Sunlit Studio Backdrop + Neutral Ivory Wash (Zero Blue Flood) */}
      <section
        aria-labelledby="career-hero-heading"
        className="relative overflow-hidden border-b border-[#E2E8F0] dark:border-[#2E325C] bg-[#FAFBFD] dark:bg-[#151930]"
      >
        <motion.div
          aria-hidden="true"
          initial={shouldReduceMotion ? false : { scale: 1.05, opacity: 0.6 }}
          animate={shouldReduceMotion ? undefined : { scale: 1, opacity: 1 }}
          transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 pointer-events-none"
        >
          <img
            src={careerHeroImg}
            alt=""
            className="w-full h-full object-cover object-center opacity-28 dark:opacity-18"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#FFFFFF]/95 via-[#FAFBFD]/85 to-[#FAFBFD]/55 dark:from-[#111424]/92 dark:via-[#151930]/85 dark:to-[#1A1E36]/75" />
        </motion.div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-24 sm:pt-28 pb-12 sm:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 space-y-5"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                Career &amp; Experience Hub
              </p>

              <h1
                id="career-hero-heading"
                className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.06] text-[#18181B] dark:text-[#FFFFFF] text-balance"
              >
                Discover what you need. Build your skills. Gain experience. Show what you can do.
              </h1>

              <p className="text-base sm:text-lg text-[#52525B] dark:text-[#B9BFE3] max-w-xl leading-relaxed">
                Start with beginner-friendly preparation steps—checking whether your CV covers the essentials before you apply.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={scrollToChecklist}
                  className="min-h-[48px] px-6 rounded-xl bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0D5F59] text-sm font-semibold inline-flex items-center gap-2 transition-all duration-200 hover:-translate-y-0.5 shadow-sm"
                >
                  <span>Start CV Check</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <Link
                  to="/opportunities"
                  className="min-h-[48px] px-5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#18181B] dark:text-[#FFFFFF] hover:border-[#0F766E] text-sm font-semibold inline-flex items-center transition-colors"
                >
                  Browse opportunities
                </Link>
              </div>

              <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#52525B] dark:text-[#B9BFE3]">
                <span className="font-mono tabular-nums text-[#0F766E] dark:text-[#5EEAD4] font-semibold">
                  {progress.completedCount}/{progress.totalCount} CV checks ready (
                  <AnimatedPercentage value={progress.percentage} reduceMotion={shouldReduceMotion} />)
                </span>
                <span aria-hidden="true">·</span>
                <span>No formal job history required</span>
              </div>
            </motion.div>

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5"
            >
              <div className="rounded-3xl overflow-hidden border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] shadow-lg">
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#F1F5F9] dark:bg-[#1A1E36]">
                  {heroImgFailed ? (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#0F766E] dark:text-[#5EEAD4]">
                      <Compass className="w-10 h-10 mb-2" aria-hidden="true" />
                      <p className="font-display text-lg font-bold text-[#18181B] dark:text-[#FFFFFF]">
                        Career &amp; Experience Roadmap
                      </p>
                    </div>
                  ) : (
                    <img
                      src={workshopHeroImg}
                      alt="Students collaborating on laptops in a sunlit study workshop"
                      decoding="async"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* SECTION 2: THE 4 GUIDED JOURNEY STAGES */}
      <section
        aria-labelledby="pillars-heading"
        className="bg-[#FFFFFF] dark:bg-[#111424] border-b border-[#E2E8F0] dark:border-[#2E325C]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
          <div className="max-w-xl space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
              The 4 Stages
            </p>
            <h2
              id="pillars-heading"
              className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF] text-balance"
            >
              From preparation to proof
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
            {/* Stage 01 — Emerald Teal Active Focal Card */}
            <motion.article
              initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              whileHover={shouldReduceMotion ? undefined : { y: -3 }}
              className="md:col-span-7 rounded-3xl bg-[#0F766E] text-[#FFFFFF] p-6 sm:p-8 flex flex-col justify-between gap-6 border border-[#0F766E] shadow-sm"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-semibold text-[#CCFBF1]">
                    01 · Active Interactive Tool
                  </span>
                  <FileCheck2 className="w-5 h-5 text-[#99F6E4]" aria-hidden="true" />
                </div>

                <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  CV Readiness
                </h3>

                <p className="text-sm sm:text-base text-[#ECFDF5] leading-relaxed max-w-xl">
                  Verify all five sections every strong student CV needs—contact info, education, skills, coursework or volunteering, and formatting.
                </p>
              </div>

              <div className="pt-4 border-t border-[#FFFFFF]/20 flex flex-wrap items-center justify-between gap-4">
                <span className="font-mono tabular-nums text-xs font-semibold text-[#CCFBF1]">
                  {progress.completedCount} / {progress.totalCount} ready ({progress.percentage}%)
                </span>
                <button
                  type="button"
                  onClick={scrollToChecklist}
                  className="min-h-[44px] px-5 rounded-xl bg-[#FFFFFF] text-[#0F766E] hover:bg-[#F0FDFA] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <span>Go to checklist</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </motion.article>

            {/* Stage 02 — Crisp White */}
            <motion.article
              initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              whileHover={shouldReduceMotion ? undefined : { y: -3 }}
              className="md:col-span-5 rounded-3xl bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#18181B] dark:text-[#FFFFFF] p-6 sm:p-7 flex flex-col justify-between gap-5 border border-[#E2E8F0] dark:border-[#2E325C]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                    02 · Guides &amp; Skill Tracks
                  </span>
                  <BookOpen className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                </div>

                <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                  Skill Development
                </h3>

                <p className="text-sm text-[#52525B] dark:text-[#CBD5E1] leading-relaxed">
                  Guided skill tracks mapped to real student internships, research fellowships, and technical roles.
                </p>
              </div>

              <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#2E325C] flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#52525B] dark:text-[#CBD5E1]">
                  Prep Guides live
                </span>
                <Link
                  to="/resources"
                  className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                >
                  <span>Open guides</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </motion.article>

            {/* Stage 03 — Soft Lavender */}
            <motion.article
              initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              whileHover={shouldReduceMotion ? undefined : { y: -3 }}
              className="md:col-span-6 rounded-3xl bg-[#F5F3FF] dark:bg-[#221E42] text-[#18181B] dark:text-[#FFFFFF] p-6 sm:p-7 flex flex-col justify-between gap-5 border border-[#DDD6FE] dark:border-[#3A357A]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-semibold text-[#5B21B6] dark:text-[#C4B5FD]">
                    03 · Hands-On Volunteering
                  </span>
                  <HeartHandshake className="w-5 h-5 text-[#5B21B6] dark:text-[#C4B5FD]" aria-hidden="true" />
                </div>

                <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                  Volunteering &amp; Experience
                </h3>

                <p className="text-sm text-[#52525B] dark:text-[#CBD5E1] leading-relaxed">
                  Curated campus leadership, peer tutoring, and community initiatives to help you gain hands-on experience early.
                </p>
              </div>

              <div className="pt-4 border-t border-[#DDD6FE] dark:border-[#3A357A] flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#52525B] dark:text-[#CBD5E1]">
                  Listings available now
                </span>
                <Link
                  to="/opportunities?category=Volunteering"
                  className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B21B6] dark:text-[#C4B5FD] hover:underline whitespace-nowrap"
                >
                  <span>Browse volunteering</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </motion.article>

            {/* Stage 04 — Warm Coral Tint */}
            <motion.article
              initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              whileHover={shouldReduceMotion ? undefined : { y: -3 }}
              className="md:col-span-6 rounded-3xl bg-[#FFF4F0] dark:bg-[#2D1B1A] text-[#18181B] dark:text-[#FFFFFF] p-6 sm:p-7 flex flex-col justify-between gap-5 border border-[#FED7C7] dark:border-[#5C312B]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-semibold text-[#C2410C] dark:text-[#FF8A70]">
                    04 · Interactive Proof Builder
                  </span>
                  <Briefcase className="w-5 h-5 text-[#C2410C] dark:text-[#FF8A70]" aria-hidden="true" />
                </div>

                <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                  Documenting Your Experience
                </h3>

                <p className="text-sm text-[#52525B] dark:text-[#CBD5E1] leading-relaxed">
                  Turn coursework, society roles, sports, creative work, and volunteering into clear proof-of-work CV bullets.
                </p>
              </div>

              <div className="pt-4 border-t border-[#FED7C7] dark:border-[#5C312B] flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#52525B] dark:text-[#CBD5E1]">
                  Live impact bullet studio
                </span>
                <a
                  href="#proof-bullet-builder"
                  className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#C2410C] dark:text-[#FF8A70] hover:underline whitespace-nowrap"
                >
                  <span>Build proof bullets</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </motion.article>
          </div>
        </div>
      </section>

      {/* SECTION 3: INTERACTIVE CV READINESS CHECKLIST */}
      <section
        id="cv-readiness-checklist"
        aria-labelledby="checklist-heading"
        className="bg-[#F8FAFC] dark:bg-[#111424] py-12 sm:py-16"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
              Interactive Self-Check
            </p>
            <h2
              id="checklist-heading"
              className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF] text-balance"
            >
              CV Readiness Checklist
            </h2>

            <div className="rounded-2xl border border-[#CCFBF1] dark:border-[#1E3A38] bg-[#F0FDFA] dark:bg-[#132625] p-5 sm:p-6 space-y-1.5">
              <p className="font-display text-sm sm:text-base font-bold text-[#18181B] dark:text-[#FFFFFF]">
                First time writing a CV? You do not need formal paid job experience.
              </p>
              <p className="text-sm text-[#52525B] dark:text-[#CBD5E1] leading-relaxed">
                Coursework, volunteering, student club roles, personal builds, and hackathons all count. Nothing checked here leaves your device.
              </p>
            </div>
          </div>

          <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 sm:p-7 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#52525B] dark:text-[#B9BFE3]">
                  Overall CV readiness
                </p>
                <div className="flex items-baseline gap-3">
                  <span
                    data-testid="cv-readiness-percentage"
                    className="font-display text-3xl sm:text-4xl font-bold tabular-nums text-[#0F766E] dark:text-[#5EEAD4]"
                  >
                    <AnimatedPercentage
                      value={progress.percentage}
                      reduceMotion={shouldReduceMotion}
                    />
                  </span>
                  <span className="font-mono text-xs sm:text-sm tabular-nums text-[#52525B] dark:text-[#B9BFE3]">
                    {progress.completedCount} of {progress.totalCount} items checked
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleReset}
                disabled={progress.completedCount === 0}
                className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-xs font-semibold text-[#18181B] dark:text-[#FFFFFF] hover:border-[#0F766E] disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-2 transition-colors self-start sm:self-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset checklist</span>
              </button>
            </div>

            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.percentage}
              aria-label="CV readiness completion percentage"
              className="h-3 w-full rounded-full bg-[#E2E8F0] dark:bg-[#111424] overflow-hidden"
            >
              <motion.div
                className="h-full w-full rounded-full bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#FF6B4A] origin-left"
                initial={false}
                animate={{ scaleX: progress.percentage / 100 }}
                transition={{
                  duration: shouldReduceMotion ? 0.01 : 0.35,
                  ease: [0.16, 1, 0.3, 1],
                }}
              />
            </div>

            <AnimatePresence>
              {lastClearedIds && lastClearedIds.length > 0 && (
                <motion.div
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-[#DDD6FE] dark:border-[#3A357A] bg-[#F5F3FF] dark:bg-[#221E42] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
                >
                  <span className="text-[#18181B] dark:text-[#FFFFFF]">
                    Checklist cleared ({lastClearedIds.length} items).
                  </span>
                  <button
                    type="button"
                    onClick={handleUndoReset}
                    className="min-h-[36px] px-3 rounded-lg bg-[#0F766E] text-[#FFFFFF] font-semibold inline-flex items-center gap-1.5 hover:bg-[#0D5F59]"
                  >
                    <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Undo reset</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div
              role="tablist"
              aria-label="Filter CV checklist by section"
              className="flex flex-wrap items-center gap-2 pt-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeFilter === 'ALL'}
                onClick={() => setActiveFilter('ALL')}
                className={`relative min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeFilter === 'ALL'
                    ? 'text-[#FFFFFF]'
                    : 'bg-[#F8FAFC] dark:bg-[#111424] text-[#52525B] dark:text-[#B9BFE3] border border-[#E2E8F0] dark:border-[#2E325C] hover:border-[#0F766E]'
                }`}
              >
                {activeFilter === 'ALL' && (
                  <motion.span
                    layoutId="cv-filter-active-bg"
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 rounded-xl bg-[#18181B] dark:bg-[#0F766E]"
                  />
                )}
                <span className="relative z-10">
                  All ({progress.completedCount}/{progress.totalCount})
                </span>
              </button>

              {CV_READINESS_CATEGORIES.map((category) => {
                const catProg = progress.byCategory[category.id];
                const selected = activeFilter === category.id;
                return (
                  <button
                    key={category.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveFilter(category.id)}
                    className={`relative min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors tabular-nums ${
                      selected
                        ? 'text-[#FFFFFF]'
                        : 'bg-[#F8FAFC] dark:bg-[#111424] text-[#52525B] dark:text-[#B9BFE3] border border-[#E2E8F0] dark:border-[#2E325C] hover:border-[#0F766E]'
                    }`}
                  >
                    {selected && (
                      <motion.span
                        layoutId="cv-filter-active-bg"
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute inset-0 rounded-xl bg-[#0F766E]"
                      />
                    )}
                    <span className="relative z-10">
                      {category.id}. {category.title.split(' ')[0]} ({catProg.completedCount}/{catProg.totalCount})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence>
            {progress.isComplete && (
              <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.97, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                role="status"
                aria-live="polite"
                className="rounded-3xl border border-[#0F766E] bg-gradient-to-r from-[#0F766E] to-[#115E59] text-[#FFFFFF] p-6 sm:p-8 space-y-5 shadow-md"
              >
                <div className="flex items-start gap-3">
                  <Sparkles className="w-6 h-6 shrink-0 mt-0.5 text-[#99F6E4]" aria-hidden="true" />
                  <div className="space-y-1.5">
                    <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                      Your CV covers all core student readiness essentials.
                    </h3>
                    <p className="text-sm sm:text-base text-[#ECFDF5] leading-relaxed max-w-2xl">
                      Contact clarity, academic profile, grouped skills, real-world activities, and proofread formatting are ready. Put your momentum into an application today.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    to="/opportunities"
                    className="min-h-[44px] px-5 rounded-xl bg-[#FFFFFF] text-[#0F766E] hover:bg-[#F0FDFA] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                  >
                    <span>Apply to open opportunities</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/resources"
                    className="min-h-[44px] px-4 text-xs sm:text-sm font-semibold text-[#CCFBF1] hover:text-[#FFFFFF] underline underline-offset-4 inline-flex items-center"
                  >
                    Prep guides
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="space-y-6">
            {visibleCategories.map((category, catIdx) => {
              const catProgress = progress.byCategory[category.id];
              return (
                <motion.section
                  key={category.id}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{
                    duration: 0.4,
                    delay: Math.min(catIdx * 0.04, 0.15),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  aria-labelledby={`cv-cat-${category.id}`}
                  className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 sm:p-8 space-y-5 shadow-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#E2E8F0] dark:border-[#2E325C]">
                    <div className="space-y-1 max-w-2xl">
                      <p className="font-mono text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                        {category.code}
                      </p>
                      <h3
                        id={`cv-cat-${category.id}`}
                        className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF]"
                      >
                        {category.title}
                      </h3>
                      <p className="text-sm text-[#52525B] dark:text-[#B9BFE3]">
                        {category.subtitle}
                      </p>
                    </div>

                    <span
                      className={`font-mono tabular-nums text-xs sm:text-sm font-semibold shrink-0 ${
                        catProgress.isComplete
                          ? 'text-[#0F766E] dark:text-[#5EEAD4]'
                          : 'text-[#52525B] dark:text-[#B9BFE3]'
                      }`}
                    >
                      {catProgress.completedCount} / {catProgress.totalCount} ready
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-6 rounded-2xl bg-[#F8FAFC] dark:bg-[#111424] p-4 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                        Why this matters
                      </p>
                      <p className="text-xs sm:text-sm text-[#18181B]/90 dark:text-[#E2E8F0] leading-relaxed">
                        {category.whyItMatters}
                      </p>
                    </div>

                    <div className="md:col-span-6 rounded-2xl bg-[#F5F3FF] dark:bg-[#221E42] p-4 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B21B6] dark:text-[#C4B5FD]">
                        Student example
                      </p>
                      <p className="text-xs sm:text-sm text-[#18181B]/90 dark:text-[#FFFFFF]/90 leading-relaxed font-mono">
                        {category.studentExample}
                      </p>
                    </div>
                  </div>

                  <ul className="divide-y divide-[#F1F5F9] dark:divide-[#2E325C]">
                    {category.items.map((item) => {
                      const isChecked = cvChecklistIds.includes(item.id);
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isChecked}
                            onClick={() => handleToggleItem(item.id)}
                            className="w-full min-h-[54px] py-3 px-3 -mx-3 rounded-2xl flex items-start gap-3.5 text-left hover:bg-[#F8FAFC] dark:hover:bg-[#111424]/80 transition-colors group"
                          >
                            <motion.span
                              aria-hidden="true"
                              animate={
                                isChecked && !shouldReduceMotion
                                  ? { scale: [0.85, 1.15, 1] }
                                  : { scale: 1 }
                              }
                              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                              className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                                isChecked
                                  ? 'bg-[#0F766E] border-[#0F766E] text-[#FFFFFF]'
                                  : 'bg-[#FFFFFF] dark:bg-[#111424] border-[#CBD5E1] dark:border-[#3E448A] group-hover:border-[#0F766E]'
                              }`}
                            >
                              {isChecked && (
                                <Check className="w-4 h-4 stroke-[2.5]" />
                              )}
                            </motion.span>

                            <span className="flex-1 min-w-0 space-y-0.5">
                              <span
                                className={`block text-sm sm:text-base font-medium transition-colors ${
                                  isChecked
                                    ? 'text-[#52525B] dark:text-[#B9BFE3] line-through'
                                    : 'text-[#18181B] dark:text-[#FFFFFF]'
                                }`}
                              >
                                {item.label}
                              </span>
                              <span className="block text-xs text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                                {item.hint}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </motion.section>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 4: INTERACTIVE PROOF-OF-WORK & IMPACT BULLET BUILDER */}
      <section
        id="proof-bullet-builder"
        aria-labelledby="proof-builder-heading"
        className="bg-[#FFFFFF] dark:bg-[#151930] border-t border-[#E2E8F0] dark:border-[#2E325C] py-12 sm:py-16"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="space-y-3">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#C2410C] dark:text-[#FF8A70]">
              Stage 04 · Interactive Proof-of-Work Studio
            </p>
            <h2
              id="proof-builder-heading"
              className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF]"
            >
              Turn student experiences into strong CV bullets.
            </h2>
            <p className="text-sm sm:text-base text-[#52525B] dark:text-[#B9BFE3] max-w-2xl leading-relaxed">
              Every campus concert, hackathon, class assignment, sports tournament, or volunteer weekend counts. Craft action-first bullets and save them to your personal bank.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSaveBullet}
              className="lg:col-span-7 rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] p-5 sm:p-6 space-y-5"
            >
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#52525B] dark:text-[#B9BFE3]">
                  Activity Source
                </label>
                <div className="flex flex-wrap gap-2">
                  {BULLET_SOURCES.map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setBulletSource(src)}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                        bulletSource === src
                          ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                          : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-[#52525B] dark:text-[#B9BFE3]'
                      }`}
                    >
                      {src}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="bullet-verb"
                    className="text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF]"
                  >
                    Action Verb
                  </label>
                  <select
                    id="bullet-verb"
                    value={bulletVerb}
                    onChange={(e) => setBulletVerb(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-sm text-[#18181B] dark:text-[#FFFFFF]"
                  >
                    {ACTION_VERBS.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label
                    htmlFor="bullet-work"
                    className="text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF]"
                  >
                    What did you build, lead, or deliver? *
                  </label>
                  <input
                    id="bullet-work"
                    type="text"
                    required
                    value={bulletWork}
                    onChange={(e) => setBulletWork(e.target.value)}
                    placeholder="e.g. a campus mental-health awareness film screening"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-sm text-[#18181B] dark:text-[#FFFFFF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="bullet-tools"
                    className="text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF]"
                  >
                    Tools, skills, or method (optional)
                  </label>
                  <input
                    id="bullet-tools"
                    type="text"
                    value={bulletTools}
                    onChange={(e) => setBulletTools(e.target.value)}
                    placeholder="e.g. Figma, Python, Canva, audio editing"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-sm text-[#18181B] dark:text-[#FFFFFF]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="bullet-outcome"
                    className="text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF]"
                  >
                    Measurable outcome or scale (optional)
                  </label>
                  <input
                    id="bullet-outcome"
                    type="text"
                    value={bulletOutcome}
                    onChange={(e) => setBulletOutcome(e.target.value)}
                    placeholder="e.g. reaching 180 students & raising ₦250k"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-sm text-[#18181B] dark:text-[#FFFFFF]"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-[#0F766E]/30 bg-[#FFFFFF] dark:bg-[#111424] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                    Live Bullet Preview · {bulletSource}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyTextSafe('preview', liveBulletPreview)}
                    className="min-h-[34px] px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold inline-flex items-center gap-1.5 text-[#18181B] dark:text-[#FFFFFF]"
                  >
                    {copiedId === 'preview' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-sm font-medium text-[#18181B] dark:text-[#FFFFFF] leading-relaxed">
                  • {liveBulletPreview}
                </p>
              </div>

              <button
                type="submit"
                disabled={!bulletWork.trim()}
                className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-50 text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Save Bullet to My Bank</span>
              </button>
            </form>

            <div className="lg:col-span-5 rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#18181B] dark:text-[#FFFFFF]">
                  Saved Proof Bank ({savedBullets.length})
                </h3>
                <span className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                  Stored on this device
                </span>
              </div>

              {savedBullets.length === 0 ? (
                <p className="text-xs text-[#52525B] dark:text-[#B9BFE3] py-6 text-center">
                  Craft your first resume bullet on the left and save it here for instant pasting into CV or scholarship applications.
                </p>
              ) : (
                <ul className="space-y-3">
                  {savedBullets.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#0F766E] dark:text-[#5EEAD4]">
                        <span>{item.source}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void copyTextSafe(item.id, item.text)}
                            className="min-h-[32px] px-2 rounded-lg border border-[#E2E8F0] dark:border-[#2E325C] text-[#18181B] dark:text-[#FFFFFF] inline-flex items-center gap-1"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="w-3 h-3 text-[#0F766E]" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSavedBullets((prev) => prev.filter((b) => b.id !== item.id))
                            }
                            aria-label="Delete saved bullet"
                            className="min-h-[32px] min-w-[32px] rounded-lg border border-[#E2E8F0] dark:border-[#2E325C] text-[#52525B] hover:text-[#DC2626] inline-flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm text-[#18181B] dark:text-[#F4F6FF] leading-relaxed">
                        {item.text}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>
    </AppShell>
  );
};
