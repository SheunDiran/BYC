import React, { useMemo, useState } from 'react';
import {
  ArrowUp,
  BookOpen,
  Check,
  Clock,
  Download,
  Film,
  Headphones,
  ListOrdered,
  Loader2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type {
  ArticleMode,
  KnowledgeArticle,
  VisualEmbedKey,
} from '../../data/knowledgeArticles.ts';
import { useTheme } from '../../hooks/useTheme.ts';
import { downloadKnowledgeArticlePdf } from '../../lib/knowledgePdf.ts';
import { ThemeToggle } from '../ThemeToggle.tsx';
import { FivePsDiagram } from './FivePsDiagram.tsx';
import { FollowAlongText, getFollowAlongStatus } from './FollowAlongText.tsx';
import { GemstoneTeamsShowcase } from './GemstoneTeamsShowcase.tsx';
import { KNOWLEDGE_MEDIA_MAP } from './knowledgeMedia.ts';
import { LeadershipStoriesSplit } from './LeadershipStoriesSplit.tsx';
import { PurposeToImpactFlow } from './PurposeToImpactFlow.tsx';
import { SdgInteractiveGrid } from './SdgInteractiveGrid.tsx';
import { SelfLeadershipCircle } from './SelfLeadershipCircle.tsx';

interface ReadModeViewProps {
  article: KnowledgeArticle;
  activeMode: ArticleMode;
  onSelectMode: (mode: ArticleMode) => void;
  activeSectionIndex: number;
  activeSegmentId: string;
  speechCharIndex?: number;
  activeVoiceName?: string;
  autoFollowScroll?: boolean;
  isPlayingAudio: boolean;
  onTogglePlayPause?: () => void;
  readProgressPct: number;
  onStartReading: () => void;
  onJumpToSection: (sectionId: string, sectionIndex: number) => void;
  onListenFromSegment: (segmentId: string) => void;
  showReturnTop: boolean;
  onReturnTop: () => void;
  ambientMuted?: boolean;
  onToggleAmbientMute?: () => void;
}

const renderVisualEmbed = (key: VisualEmbedKey) => {
  switch (key) {
    case 'sdgs-17':
      return <SdgInteractiveGrid />;
    case 'five-ps':
      return <FivePsDiagram />;
    case 'self-leadership-circle':
      return <SelfLeadershipCircle />;
    case 'seven-gemstones':
      return <GemstoneTeamsShowcase />;
    case 'leadership-stories':
      return <LeadershipStoriesSplit />;
    case 'purpose-to-impact':
      return <PurposeToImpactFlow />;
    default:
      return null;
  }
};

export const ReadModeView: React.FC<ReadModeViewProps> = ({
  article,
  activeMode,
  onSelectMode,
  activeSectionIndex,
  activeSegmentId,
  speechCharIndex = 0,
  activeVoiceName = 'Zephyr',
  autoFollowScroll = true,
  isPlayingAudio,
  onTogglePlayPause,
  readProgressPct,
  onStartReading,
  onJumpToSection,
  onListenFromSegment,
  showReturnTop,
  onReturnTop,
  ambientMuted = false,
  onToggleAmbientMute,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [comfortableText, setComfortableText] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfSaved, setPdfSaved] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const coverPhoto = KNOWLEDGE_MEDIA_MAP[article.coverImageKey];

  const handleDownloadPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    setPdfError(null);
    try {
      await downloadKnowledgeArticlePdf(article);
      setPdfSaved(true);
      window.setTimeout(() => setPdfSaved(false), 2800);
    } catch {
      setPdfError('Unable to build PDF right now. Please try again.');
    } finally {
      setPdfBusy(false);
    }
  };

  const visualExhibits = useMemo(
    () => [
      { id: 'exhibit-sdgs', label: '17 Sustainable Development Goals', sectionId: 'young-leaders-big-questions' },
      { id: 'exhibit-five-ps', label: 'The Five Ps Framework', sectionId: 'young-leaders-big-questions' },
      { id: 'exhibit-golden-circle', label: 'Leading Yourself Circle', sectionId: 'learn-to-lead-yourself' },
      { id: 'exhibit-gemstones', label: 'Seven Gemstone Teams', sectionId: 'learning-to-move-with-people' },
      { id: 'exhibit-purpose-impact', label: 'Purpose → Action → Impact', sectionId: 'good-intentions-to-real-impact' },
    ],
    []
  );

  const jumpToExhibit = (exhibitId: string) => {
    const el = document.getElementById(exhibitId);
    if (el) {
      el.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth', block: 'center' });
    }
  };

  return (
    <div className="bg-[#FBF9F5] dark:bg-[#071612] text-[#1C1917] dark:text-[#ECFDF5] transition-colors duration-200">
      {/* Documentary Editorial Hero Cover — Sunlit Warm Ivory in Light Mode / Deep Forest Obsidian in Dark Mode */}
      <section
        aria-labelledby="article-hero-title"
        className="relative overflow-hidden bg-[#F2ECE0] dark:bg-[#051B15] text-[#06231B] dark:text-[#FFFFFF] border-b border-[#E2D9C8] dark:border-[#12382B] transition-colors duration-200"
      >
        <motion.div
          aria-hidden="true"
          initial={shouldReduceMotion ? false : { scale: 1.05, opacity: 0.35 }}
          animate={shouldReduceMotion ? undefined : { scale: 1, opacity: isDark ? 0.38 : 0.22 }}
          transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 pointer-events-none"
        >
          <img
            src={coverPhoto.src}
            alt=""
            className="w-full h-full object-cover object-center"
            referrerPolicy="no-referrer"
          />
        </motion.div>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#F4EFE4]/88 via-[#F4EFE4]/78 to-[#FBF9F5] dark:from-[#051B15]/82 dark:via-[#051B15]/74 dark:to-[#071612] pointer-events-none"
        />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className="max-w-3xl space-y-6">
            {/* Clean unboxed editorial metadata */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#0F766E] dark:text-[#A7F3D0]"
            >
              <span>{article.publicationTag}</span>
              <span aria-hidden="true">·</span>
              <span>{article.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {article.readingTimeMinutes} min read
              </span>
            </motion.div>

            {/* Sleek word-by-word masked editorial headline reveal */}
            <div className="space-y-4">
              <h1
                id="article-hero-title"
                className="font-display text-3xl sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight leading-[1.08] text-[#06231B] dark:text-[#FFFFFF] text-balance"
              >
                {shouldReduceMotion ? (
                  article.title
                ) : (
                  article.title.split(' ').map((word, wIdx) => (
                    <span key={`${word}-${wIdx}`} className="inline-block overflow-hidden align-bottom mr-[0.26em] pb-[0.04em]">
                      <motion.span
                        className="inline-block"
                        initial={{ y: '112%', opacity: 0 }}
                        animate={{ y: '0%', opacity: 1 }}
                        transition={{
                          duration: 0.58,
                          delay: 0.08 + wIdx * 0.036,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                      >
                        {word}
                      </motion.span>
                    </span>
                  ))
                )}
              </h1>

              {/* Animated hairline accent rule */}
              <motion.div
                aria-hidden="true"
                initial={shouldReduceMotion ? false : { scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ duration: 0.72, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
                className="h-[2px] w-24 origin-left rounded-full bg-gradient-to-r from-[#0F766E] via-[#10B981] to-[#FF6B4A]"
              />
            </div>

            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14, filter: 'blur(5px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.65, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="text-lg sm:text-xl text-[#0D3B2E]/90 dark:text-[#ECFDF5]/94 leading-relaxed font-medium max-w-2xl"
            >
              {article.subtitle}
            </motion.p>

            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.52, ease: [0.16, 1, 0.3, 1] }}
              className="text-sm sm:text-base text-[#44403C] dark:text-[#CBD5E1] leading-relaxed max-w-2xl"
            >
              {article.editorialDescription}
            </motion.p>

            {/* Primary Reading Action + Discoverable 3-Mode Selector + Illustrated PDF Download */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.62, ease: [0.16, 1, 0.3, 1] }}
              className="pt-2 space-y-3"
            >
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onStartReading}
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#FF6B4A] hover:bg-[#E85738] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-lg transition-all duration-150 whitespace-nowrap"
                >
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                  <span>Start Reading</span>
                </button>

                <button
                  type="button"
                  disabled={pdfBusy}
                  onClick={() => void handleDownloadPdf()}
                  className="min-h-[48px] px-5 py-3 rounded-xl border border-[#06231B]/25 dark:border-[#FFFFFF]/25 bg-[#FFFFFF]/92 dark:bg-[#0B3327]/95 hover:border-[#0F766E] dark:hover:border-[#5EEAD4] text-[#06231B] dark:text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-all duration-150 whitespace-nowrap disabled:opacity-65"
                >
                  {pdfBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                  ) : pdfSaved ? (
                    <Check className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                  ) : (
                    <Download className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                  )}
                  <span>
                    {pdfBusy
                      ? 'Creating PDF Edition…'
                      : pdfSaved
                        ? 'PDF Downloaded'
                        : 'Download Full PDF'}
                  </span>
                </button>

                <div
                  role="tablist"
                  aria-label="Choose article experience mode"
                  className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FFFFFF]/90 dark:bg-[#0B3327]/95 border border-[#D6CEBE] dark:border-[#FFFFFF]/18 shadow-xs"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeMode === 'read'}
                    onClick={() => onSelectMode('read')}
                    className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                      activeMode === 'read'
                        ? 'bg-[#06231B] text-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#06231B]'
                        : 'text-[#44403C] dark:text-[#E2E8F0] hover:text-[#06231B] dark:hover:text-[#FFFFFF]'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Read</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeMode === 'listen'}
                    onClick={() => onSelectMode('listen')}
                    className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                      activeMode === 'listen'
                        ? 'bg-[#0F766E] text-[#FFFFFF] dark:bg-[#10B981] dark:text-[#052E24]'
                        : 'text-[#44403C] dark:text-[#E2E8F0] hover:text-[#06231B] dark:hover:text-[#FFFFFF]'
                    }`}
                  >
                    <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Listen</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeMode === 'cinematic'}
                    onClick={() => onSelectMode('cinematic')}
                    className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                      activeMode === 'cinematic'
                        ? 'bg-[#FF6B4A] text-[#FFFFFF]'
                        : 'text-[#44403C] dark:text-[#E2E8F0] hover:text-[#06231B] dark:hover:text-[#FFFFFF]'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Cinematic Experience</span>
                  </button>
                </div>
              </div>
              {pdfError && (
                <p className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]">{pdfError}</p>
              )}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Sticky Compact Chapter, Reading Comfort, Theme & Mode Utility Bar */}
      <div className="sticky top-14 lg:top-[68px] z-20 border-b border-[#E7E2D8] dark:border-[#143D30] bg-[#FBF9F5]/95 dark:bg-[#071612]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-mono tabular-nums text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] shrink-0">
              {article.sections[activeSectionIndex]?.number || '01'} / 0{article.sections.length}
            </span>
            <span className="text-xs sm:text-sm font-medium truncate text-[#1C1917] dark:text-[#FFFFFF]">
              {article.sections[activeSectionIndex]?.shortTitle}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span className="hidden lg:inline font-mono tabular-nums text-xs text-[#52525B] dark:text-[#A7F3D0]/80">
              {Math.round(readProgressPct)}% read
            </span>

            <button
              type="button"
              onClick={() => setComfortableText((v) => !v)}
              aria-pressed={comfortableText}
              title={comfortableText ? 'Standard reading size' : 'Larger comfortable reading size'}
              className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-mono font-semibold inline-flex items-center transition-colors ${
                comfortableText
                  ? 'border-[#0F766E] bg-[#ECFDF5] dark:bg-[#0D382B] text-[#0F766E] dark:text-[#5EEAD4]'
                  : 'border-[#D6CEBE] dark:border-[#184436] bg-[#FFFFFF] dark:bg-[#0B221B] text-[#1C1917] dark:text-[#FFFFFF] hover:border-[#0F766E]'
              }`}
            >
              {comfortableText ? 'A+' : 'A'}
            </button>

            <ThemeToggle className="!min-h-[34px] !min-w-[34px] !rounded-lg" />

            {onToggleAmbientMute && (
              <button
                type="button"
                onClick={onToggleAmbientMute}
                aria-label={ambientMuted ? 'Unmute background music' : 'Mute background music'}
                className="min-h-[34px] px-2.5 rounded-lg border border-[#D6CEBE] dark:border-[#184436] bg-[#FFFFFF] dark:bg-[#0B221B] text-[#1C1917] dark:text-[#FFFFFF] hover:border-[#0F766E] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                {ambientMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-[#52525B] dark:text-[#A7F3D0]/70" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                )}
                <span className="hidden md:inline">{ambientMuted ? 'Muted' : 'Sound'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={pdfBusy}
              onClick={() => void handleDownloadPdf()}
              title="Download full illustrated PDF edition"
              aria-label="Download full illustrated PDF edition"
              className="min-h-[34px] px-2.5 rounded-lg border border-[#D6CEBE] dark:border-[#184436] bg-[#FFFFFF] dark:bg-[#0B221B] text-[#1C1917] dark:text-[#FFFFFF] hover:border-[#0F766E] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-65"
            >
              {pdfBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
              ) : pdfSaved ? (
                <Check className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
              )}
              <span className="hidden md:inline">
                {pdfBusy ? 'Building…' : pdfSaved ? 'Saved PDF' : 'PDF'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onSelectMode(activeMode === 'listen' ? 'read' : 'listen')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activeMode === 'listen'
                  ? 'bg-[#0F766E] text-[#FFFFFF]'
                  : 'border border-[#D6CEBE] dark:border-[#184436] bg-[#FFFFFF] dark:bg-[#0B221B] text-[#1C1917] dark:text-[#FFFFFF] hover:border-[#0F766E]'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{activeMode === 'listen' ? 'Listening' : 'Listen'}</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectMode('cinematic')}
              className="min-h-[34px] px-3 rounded-lg bg-[#06231B] dark:bg-[#FF6B4A] text-[#FFFFFF] hover:bg-[#0F766E] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Film className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Cinematic</span>
            </button>
          </div>
        </div>
        {/* Reading depth hairline */}
        <div className="h-[2px] w-full bg-[#E7E2D8] dark:bg-[#0E2920]">
          <div
            className="h-full bg-gradient-to-r from-[#0F766E] via-[#10B981] to-[#FF6B4A] origin-left transition-transform duration-150"
            style={{ transform: `scaleX(${Math.max(0.02, readProgressPct / 100)})` }}
          />
        </div>
      </div>

      {/* Main Long-Form Asymmetric Editorial Canvas */}
      <div
        id="article-reading-canvas"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left / Center Full Verbatim Publication Body */}
          <article className="lg:col-span-8 space-y-16">
            {/* Editorial Lead Hook */}
            <div
              id="lead-intro"
              data-segment-id="lead-intro"
              className={`max-w-2xl pb-6 border-b border-[#E7E2D8] dark:border-[#143D30] rounded-2xl transition-colors ${
                activeMode === 'listen' && activeSegmentId === 'lead-intro'
                  ? 'bg-[#ECFDF5]/90 dark:bg-[#0D2E25] p-4 ring-1 ring-[#0F766E]/55'
                  : ''
              }`}
            >
              <p className="font-display text-xl sm:text-2xl font-semibold text-[#0F766E] dark:text-[#5EEAD4] leading-snug">
                <FollowAlongText
                  text={article.subtitle}
                  isActive={activeMode === 'listen' && activeSegmentId === 'lead-intro'}
                  isPlaying={isPlayingAudio}
                  charIndex={Math.max(0, speechCharIndex - (article.title.length + 2))}
                  surface={isDark ? 'dark' : 'light'}
                  lineByLineLayout={activeMode === 'listen' && activeSegmentId === 'lead-intro'}
                  autoScrollActiveLine={autoFollowScroll}
                />
              </p>
            </div>

            {article.sections.map((section, secIdx) => {
              const photo = KNOWLEDGE_MEDIA_MAP[section.imageKey];
              const isHeadingActive =
                activeMode === 'listen' && activeSegmentId === `${section.id}-heading`;

              return (
                <section
                  key={section.id}
                  id={section.id}
                  data-section-index={secIdx}
                  aria-labelledby={`${section.id}-title`}
                  className="space-y-8 scroll-mt-32"
                >
                  {/* Chapter Divider & Heading */}
                  <motion.header
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    id={`${section.id}-heading`}
                    data-segment-id={`${section.id}-heading`}
                    className={`max-w-2xl space-y-3 rounded-2xl transition-colors ${
                      isHeadingActive
                        ? 'bg-[#ECFDF5]/90 dark:bg-[#0D2E25] p-4 ring-1 ring-[#0F766E]/55'
                        : ''
                    }`}
                  >
                    <p className="font-mono tabular-nums text-xs font-semibold tracking-wider text-[#0F766E] dark:text-[#5EEAD4] uppercase">
                      Section {section.number}
                    </p>
                    <h2
                      id={`${section.id}-title`}
                      className="font-display text-2xl sm:text-3xl lg:text-[2.15rem] font-bold tracking-tight leading-[1.15] text-[#1C1917] dark:text-[#FFFFFF] text-balance"
                    >
                      <FollowAlongText
                        text={section.title}
                        isActive={isHeadingActive}
                        isPlaying={isPlayingAudio}
                        charIndex={speechCharIndex}
                        surface={isDark ? 'dark' : 'light'}
                        autoScrollActiveLine={autoFollowScroll}
                      />
                    </h2>
                    <p className="text-sm text-[#57534E] dark:text-[#A7F3D0]/75 leading-relaxed">
                      {section.introNote}
                    </p>
                  </motion.header>

                  {/* Editorial Photography Figure Supporting This Chapter */}
                  <figure className="space-y-2.5">
                    <div className="overflow-hidden rounded-3xl border border-[#E7E2D8] dark:border-[#143D30] bg-[#EBE6DF] dark:bg-[#0B221B] aspect-[16/9]">
                      <img
                        src={photo.src}
                        alt={photo.alt}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                    <figcaption className="text-xs italic text-[#57534E] dark:text-[#A7F3D0]/75">
                      {section.imageCaption}
                    </figcaption>
                  </figure>

                  {/* Paragraphs + Exact Visual Storytelling Embeds */}
                  <div className="space-y-6">
                    {section.paragraphs.map((para, pIdx) => {
                      const isActivePara =
                        activeMode === 'listen' && activeSegmentId === para.id;
                      const isVeryFirstBodyParagraph = secIdx === 0 && pIdx === 0;
                      const lineInfo = isActivePara
                        ? getFollowAlongStatus(para.text, speechCharIndex)
                        : null;

                      const embedIdMap: Partial<Record<VisualEmbedKey, string>> = {
                        'sdgs-17': 'exhibit-sdgs',
                        'five-ps': 'exhibit-five-ps',
                        'self-leadership-circle': 'exhibit-golden-circle',
                        'seven-gemstones': 'exhibit-gemstones',
                        'leadership-stories': 'exhibit-stories',
                        'purpose-to-impact': 'exhibit-purpose-impact',
                      };

                      const bodyProseSize = comfortableText
                        ? 'text-[18px] sm:text-[19.5px] leading-[1.82]'
                        : 'text-[16.5px] sm:text-[17.5px] leading-[1.78]';

                      const dimWhileListening =
                        activeMode === 'listen' && isPlayingAudio && !isActivePara
                          ? 'opacity-72 hover:opacity-100'
                          : 'opacity-100';

                      return (
                        <React.Fragment key={para.id}>
                          {para.pullQuote ? (
                            <blockquote
                              id={para.id}
                              data-segment-id={para.id}
                              className={`group relative max-w-2xl py-6 my-8 border-y border-[#D6CEBE] dark:border-[#184436] text-center space-y-3 rounded-xl transition-all duration-200 ${dimWhileListening} ${
                                isActivePara
                                  ? 'bg-[#ECFDF5]/95 dark:bg-[#0D2E25] px-5 ring-1 ring-[#0F766E]/60 shadow-sm'
                                  : ''
                              }`}
                            >
                              <p
                                className={`font-display font-semibold tracking-tight leading-snug text-balance ${
                                  para.emphasisStatement
                                    ? 'text-2xl sm:text-3xl text-[#0F766E] dark:text-[#5EEAD4]'
                                    : 'text-xl sm:text-2xl text-[#1C1917] dark:text-[#FFFFFF]'
                                }`}
                              >
                                <FollowAlongText
                                  text={para.text}
                                  isActive={isActivePara}
                                  isPlaying={isPlayingAudio}
                                  charIndex={speechCharIndex}
                                  surface={isDark ? 'dark' : 'light'}
                                  lineByLineLayout={isActivePara}
                                  autoScrollActiveLine={autoFollowScroll}
                                />
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  isActivePara && onTogglePlayPause
                                    ? onTogglePlayPause()
                                    : onListenFromSegment(para.id)
                                }
                                aria-label="Listen from this passage"
                                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#0F766E] dark:text-[#5EEAD4] opacity-80 group-hover:opacity-100 focus:opacity-100 hover:underline transition-opacity"
                              >
                                {isActivePara && isPlayingAudio ? (
                                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                                ) : (
                                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                                <span>
                                  {isActivePara && isPlayingAudio
                                    ? 'Pause active passage'
                                    : 'Listen from here'}
                                </span>
                              </button>
                            </blockquote>
                          ) : (
                            <div
                              id={para.id}
                              data-segment-id={para.id}
                              className={`group relative max-w-2xl rounded-2xl transition-all duration-200 ${dimWhileListening} ${
                                isActivePara
                                  ? 'bg-[#FFFFFF] dark:bg-[#0B261E] px-5 py-4 -mx-5 ring-1 ring-[#0F766E]/55 dark:ring-[#34D399]/50 shadow-[0_12px_36px_-14px_rgba(15,118,110,0.22)]'
                                  : ''
                              }`}
                            >
                              {isActivePara && lineInfo && (
                                <div className="mb-2.5 pb-2 border-b border-[#E2E8F0] dark:border-[#184436] flex items-center justify-between gap-2 text-[11px] font-mono text-[#0F766E] dark:text-[#5EEAD4]">
                                  <div className="inline-flex items-center gap-2">
                                    {isPlayingAudio && (
                                      <span aria-hidden="true" className="inline-flex items-end gap-0.5 h-3">
                                        {[0.6, 1, 0.45, 0.85].map((h, bIdx) => (
                                          <motion.span
                                            key={bIdx}
                                            animate={
                                              !shouldReduceMotion
                                                ? { scaleY: [0.3, h, 0.35] }
                                                : { scaleY: h }
                                            }
                                            transition={{
                                              duration: 0.52,
                                              repeat: Infinity,
                                              delay: bIdx * 0.1,
                                              ease: 'easeInOut',
                                            }}
                                            className="w-0.5 h-full origin-bottom rounded-full bg-[#0F766E] dark:bg-[#5EEAD4]"
                                          />
                                        ))}
                                      </span>
                                    )}
                                    <span className="font-semibold">
                                      {isPlayingAudio ? `Reading · ${activeVoiceName}` : `Paused · ${activeVoiceName}`}
                                    </span>
                                    <span className="text-[#57534E] dark:text-[#A7F3D0]/70">
                                      · Line {lineInfo.activeChunkIdx + 1}/{lineInfo.totalChunks}
                                    </span>
                                  </div>
                                  {onTogglePlayPause && (
                                    <button
                                      type="button"
                                      onClick={onTogglePlayPause}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] dark:bg-[#133C30] hover:bg-[#D1FAE5] dark:hover:bg-[#194E3F] font-semibold transition-colors"
                                    >
                                      {isPlayingAudio ? (
                                        <>
                                          <Pause className="w-3 h-3" aria-hidden="true" />
                                          <span>Pause</span>
                                        </>
                                      ) : (
                                        <>
                                          <Play className="w-3 h-3" aria-hidden="true" />
                                          <span>Resume</span>
                                        </>
                                      )}
                                    </button>
                                  )}
                                </div>
                              )}

                              <p
                                className={`${bodyProseSize} text-[#292524] dark:text-[#E2E8F0] ${
                                  isVeryFirstBodyParagraph && !isActivePara
                                    ? 'first-letter:font-display first-letter:text-5xl first-letter:font-bold first-letter:text-[#0F766E] dark:first-letter:text-[#5EEAD4] first-letter:float-left first-letter:mr-3 first-letter:leading-[0.9] first-letter:mt-1'
                                    : ''
                                }`}
                              >
                                <FollowAlongText
                                  text={para.text}
                                  isActive={isActivePara}
                                  isPlaying={isPlayingAudio}
                                  charIndex={speechCharIndex}
                                  surface={isDark ? 'dark' : 'light'}
                                  lineByLineLayout={isActivePara}
                                  autoScrollActiveLine={autoFollowScroll}
                                />
                              </p>
                              {!isActivePara && (
                                <div className="mt-1.5 flex items-center justify-end">
                                  <button
                                    type="button"
                                    onClick={() => onListenFromSegment(para.id)}
                                    aria-label="Listen from this paragraph"
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E] dark:text-[#5EEAD4] opacity-0 group-hover:opacity-95 focus:opacity-100 transition-opacity"
                                  >
                                    <Volume2 className="w-3 h-3" aria-hidden="true" />
                                    <span>Listen from here</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Contextual Interactive Visual Right Beside Its Matching Narrative */}
                          {para.embedAfter && (
                            <div
                              id={embedIdMap[para.embedAfter]}
                              className="py-4 scroll-mt-32"
                            >
                              {renderVisualEmbed(para.embedAfter)}
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </section>
              );
            })}

            {/* Bottom Scroll-Reached 3-Option Experience Selector */}
            <motion.section
              initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Choose article experience mode"
              className="rounded-3xl border border-[#D6CEBE] dark:border-[#184436] bg-[#FFFFFF] dark:bg-[#0B221B] p-6 sm:p-8 space-y-5 shadow-xs"
            >
              <div className="space-y-1.5">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                  Three Ways to Experience This Feature
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-[#FFFFFF]">
                  Jump back to the top, listen to the ensemble narration, or launch Cinematic View.
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onSelectMode('read');
                    onReturnTop();
                  }}
                  className="min-h-[52px] px-4 py-3 rounded-xl border border-[#D6CEBE] dark:border-[#184436] bg-[#FBF9F5] dark:bg-[#071612] hover:border-[#0F766E] text-left flex items-center gap-3 transition-colors"
                >
                  <BookOpen className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4] shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold text-[#1C1917] dark:text-[#FFFFFF]">Read Fully</p>
                    <p className="text-[11px] text-[#57534E] dark:text-[#A7F3D0]/75">Back to top</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectMode('listen')}
                  className="min-h-[52px] px-4 py-3 rounded-xl border border-[#0F766E]/40 bg-[#ECFDF5]/60 dark:bg-[#0D382B] hover:border-[#0F766E] text-left flex items-center gap-3 transition-colors"
                >
                  <Headphones className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4] shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold text-[#1C1917] dark:text-[#FFFFFF]">Listen Along</p>
                    <p className="text-[11px] text-[#57534E] dark:text-[#A7F3D0]/75">Synced narration</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectMode('cinematic')}
                  className="min-h-[52px] px-4 py-3 rounded-xl bg-[#06231B] hover:bg-[#0A3429] text-left flex items-center gap-3 transition-colors shadow-sm"
                >
                  <Film className="w-5 h-5 text-[#FF6B4A] shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold text-[#FFFFFF]">Cinematic View</p>
                    <p className="text-[11px] text-[#A7F3D0]">Documentary world</p>
                  </div>
                </button>
              </div>
            </motion.section>
          </article>

          {/* Right Sticky Editorial Navigation Rail (Desktop) */}
          <aside
            aria-label="Article table of contents and interactive guides"
            className="lg:col-span-4 space-y-6 lg:sticky lg:top-32"
          >
            <div className="rounded-3xl border border-[#E7E2D8] dark:border-[#143D30] bg-[#FFFFFF] dark:bg-[#0B221B] p-6 space-y-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E7E2D8] dark:border-[#143D30]">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                  <ListOrdered className="w-4 h-4" aria-hidden="true" />
                  <span>Chapters</span>
                </div>
                <span className="font-mono tabular-nums text-xs text-[#57534E] dark:text-[#A7F3D0]/75">
                  {article.wordCount.toLocaleString()} words
                </span>
              </div>

              <nav aria-label="Article chapters" className="space-y-1.5">
                {article.sections.map((sec, idx) => {
                  const active = idx === activeSectionIndex;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => onJumpToSection(sec.id, idx)}
                      className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-left flex items-start gap-3 transition-colors ${
                        active
                          ? 'bg-[#0F766E] text-[#FFFFFF]'
                          : 'hover:bg-[#F5F2EA] dark:hover:bg-[#0F2F25] text-[#1C1917] dark:text-[#ECFDF5]'
                      }`}
                    >
                      <span
                        className={`font-mono tabular-nums text-xs font-semibold mt-0.5 shrink-0 ${
                          active ? 'text-[#A7F3D0]' : 'text-[#0F766E] dark:text-[#5EEAD4]'
                        }`}
                      >
                        {sec.number}
                      </span>
                      <span className="text-xs sm:text-sm font-medium leading-snug">
                        {sec.shortTitle}
                      </span>
                    </button>
                  );
                })}
              </nav>

              {/* Experience Mode Switch */}
              <div className="pt-4 border-t border-[#E7E2D8] dark:border-[#143D30] space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#A7F3D0]/75">
                  Experience Modes
                </p>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectMode('listen')}
                    className="min-h-[42px] px-3.5 rounded-xl border border-[#E7E2D8] dark:border-[#143D30] bg-[#FBF9F5] dark:bg-[#071612] hover:border-[#0F766E] text-xs font-semibold flex items-center justify-between transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Headphones className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                      <span>Switch to Listen Mode</span>
                    </span>
                    <span className="text-[11px] text-[#57534E] dark:text-[#A7F3D0]/75">Synced audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectMode('cinematic')}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#06231B] dark:bg-[#10B981] hover:bg-[#0F766E] text-[#FFFFFF] dark:text-[#052E24] text-xs font-semibold flex items-center justify-between transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Film className="w-4 h-4 text-[#FF6B4A] dark:text-[#052E24]" />
                      <span>Enter Cinematic Experience</span>
                    </span>
                    <span className="text-[11px] text-[#A7F3D0] dark:text-[#052E24]/80">Documentary</span>
                  </button>
                  <button
                    type="button"
                    disabled={pdfBusy}
                    onClick={() => void handleDownloadPdf()}
                    className="min-h-[42px] px-3.5 rounded-xl border border-[#D6CEBE] dark:border-[#184436] bg-[#FBF9F5] dark:bg-[#071612] hover:border-[#0F766E] text-xs font-semibold flex items-center justify-between transition-colors disabled:opacity-65"
                  >
                    <span className="inline-flex items-center gap-2">
                      {pdfBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#0F766E] dark:text-[#5EEAD4]" />
                      ) : pdfSaved ? (
                        <Check className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                      ) : (
                        <Download className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                      )}
                      <span>
                        {pdfBusy
                          ? 'Preparing PDF Monograph…'
                          : pdfSaved
                            ? 'Saved PDF Edition'
                            : 'Download Full PDF Edition'}
                      </span>
                    </span>
                    <span className="text-[11px] text-[#57534E] dark:text-[#A7F3D0]/75">With images</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Exhibits Jump Card */}
            <div className="rounded-3xl border border-[#E7E2D8] dark:border-[#143D30] bg-[#FFFFFF] dark:bg-[#0B221B] p-6 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                Interactive Visuals in Article
              </p>
              <ul className="space-y-1.5">
                {visualExhibits.map((ex) => (
                  <li key={ex.id}>
                    <button
                      type="button"
                      onClick={() => jumpToExhibit(ex.id)}
                      className="w-full min-h-[36px] px-2.5 rounded-lg text-left text-xs font-medium text-[#57534E] dark:text-[#A7F3D0]/80 hover:text-[#0F766E] dark:hover:text-[#FFFFFF] hover:bg-[#F5F2EA] dark:hover:bg-[#0F2F25] transition-colors"
                    >
                      {ex.label} →
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </div>

      {/* Return to Top Button */}
      {showReturnTop && (
        <button
          type="button"
          onClick={onReturnTop}
          aria-label="Return to top of article"
          className={`fixed right-4 md:right-6 z-30 min-h-[44px] px-3.5 rounded-xl border border-[#D6CEBE] dark:border-[#184436] bg-[#FFFFFF]/95 dark:bg-[#0B221B]/95 text-[#1C1917] dark:text-[#FFFFFF] shadow-md hover:border-[#0F766E] text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
            activeMode === 'listen' ? 'bottom-36 md:bottom-24' : 'bottom-34 md:bottom-20'
          }`}
        >
          <ArrowUp className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
          <span>Top</span>
        </button>
      )}
    </div>
  );
};
