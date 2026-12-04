import React, { useMemo } from 'react';
import {
  ArrowUp,
  BookOpen,
  Clock,
  Film,
  Headphones,
  ListOrdered,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type {
  ArticleMode,
  KnowledgeArticle,
  VisualEmbedKey,
} from '../../data/knowledgeArticles.ts';
import { FivePsDiagram } from './FivePsDiagram.tsx';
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
  isPlayingAudio: boolean;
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
  isPlayingAudio,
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
  const coverPhoto = KNOWLEDGE_MEDIA_MAP[article.coverImageKey];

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
    <div className="bg-[#FBF9F5] dark:bg-[#111424] text-[#1C1917] dark:text-[#F4F6FF] transition-colors duration-200">
      {/* Documentary Editorial Hero Cover (Deep Forest Green + Atmospheric Photography + Sharp Scrim) */}
      <section
        aria-labelledby="article-hero-title"
        className="relative overflow-hidden bg-[#06231B] text-[#FFFFFF] border-b border-[#0D3B2E]"
      >
        <motion.div
          aria-hidden="true"
          initial={shouldReduceMotion ? false : { scale: 1.05, opacity: 0.55 }}
          animate={shouldReduceMotion ? undefined : { scale: 1, opacity: 0.42 }}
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
          className="absolute inset-0 bg-gradient-to-b from-[#06231B]/82 via-[#06231B]/72 to-[#06231B]/95 pointer-events-none"
        />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl space-y-6"
          >
            {/* Clean unboxed editorial metadata */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#A7F3D0]">
              <span>{article.publicationTag}</span>
              <span aria-hidden="true">·</span>
              <span>{article.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {article.readingTimeMinutes} min read
              </span>
            </div>

            <h1
              id="article-hero-title"
              className="font-display text-3xl sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight leading-[1.07] text-[#FFFFFF] text-balance"
            >
              {article.title}
            </h1>

            <p className="text-lg sm:text-xl text-[#ECFDF5]/92 leading-relaxed font-medium max-w-2xl">
              {article.subtitle}
            </p>

            <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed max-w-2xl">
              {article.editorialDescription}
            </p>

            {/* Primary Reading Action + Discoverable 3-Mode Selector */}
            <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                type="button"
                onClick={onStartReading}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#FF6B4A] hover:bg-[#E85738] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-lg transition-all duration-150 whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>Start Reading</span>
              </button>

              <div
                role="tablist"
                aria-label="Choose article experience mode"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B3327]/95 border border-[#FFFFFF]/18 self-start"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMode === 'read'}
                  onClick={() => onSelectMode('read')}
                  className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    activeMode === 'read'
                      ? 'bg-[#FFFFFF] text-[#06231B]'
                      : 'text-[#E2E8F0] hover:text-[#FFFFFF]'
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
                      ? 'bg-[#10B981] text-[#052E24]'
                      : 'text-[#E2E8F0] hover:text-[#FFFFFF]'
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
                      : 'text-[#E2E8F0] hover:text-[#FFFFFF]'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cinematic Experience</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Sticky Compact Chapter & Mode Utility Bar Below Hero */}
      <div className="sticky top-14 md:top-[68px] z-20 border-b border-[#E7E2D8] dark:border-[#2E325C] bg-[#FBF9F5]/95 dark:bg-[#111424]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono tabular-nums text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] shrink-0">
              {article.sections[activeSectionIndex]?.number || '01'} / 0{article.sections.length}
            </span>
            <span className="text-xs sm:text-sm font-medium truncate text-[#1C1917] dark:text-[#FFFFFF]">
              {article.sections[activeSectionIndex]?.shortTitle}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline font-mono tabular-nums text-xs text-[#52525B] dark:text-[#B9BFE3]">
              {Math.round(readProgressPct)}% read
            </span>
            {onToggleAmbientMute && (
              <button
                type="button"
                onClick={onToggleAmbientMute}
                aria-label={ambientMuted ? 'Unmute background music' : 'Mute background music'}
                className="min-h-[34px] px-2.5 rounded-lg border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#1C1917] dark:text-[#FFFFFF] hover:border-[#0F766E] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                {ambientMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-[#52525B] dark:text-[#B9BFE3]" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                )}
                <span className="hidden md:inline">{ambientMuted ? 'Muted' : 'Sound'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectMode(activeMode === 'listen' ? 'read' : 'listen')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activeMode === 'listen'
                  ? 'bg-[#0F766E] text-[#FFFFFF]'
                  : 'border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#1C1917] dark:text-[#FFFFFF] hover:border-[#0F766E]'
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
        <div className="h-[2px] w-full bg-[#E7E2D8] dark:bg-[#23274A]">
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
              className={`max-w-2xl pb-6 border-b border-[#E7E2D8] dark:border-[#2E325C] rounded-2xl transition-colors ${
                activeMode === 'listen' && activeSegmentId === 'lead-intro'
                  ? 'bg-[#ECFDF5]/80 dark:bg-[#132927]/85 p-4 ring-1 ring-[#0F766E]/45'
                  : ''
              }`}
            >
              <p className="font-display text-xl sm:text-2xl font-semibold text-[#0F766E] dark:text-[#5EEAD4] leading-snug">
                {article.subtitle}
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
                        ? 'bg-[#ECFDF5]/85 dark:bg-[#132927]/85 p-4 ring-1 ring-[#0F766E]/45'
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
                      {section.title}
                    </h2>
                    <p className="text-sm text-[#57534E] dark:text-[#B9BFE3] leading-relaxed">
                      {section.introNote}
                    </p>
                  </motion.header>

                  {/* Editorial Photography Figure Supporting This Chapter */}
                  <figure className="space-y-2.5">
                    <div className="overflow-hidden rounded-3xl border border-[#E7E2D8] dark:border-[#2E325C] bg-[#EBE6DF] dark:bg-[#1A1E36] aspect-[16/9]">
                      <img
                        src={photo.src}
                        alt={photo.alt}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                    <figcaption className="text-xs italic text-[#57534E] dark:text-[#B9BFE3]">
                      {section.imageCaption}
                    </figcaption>
                  </figure>

                  {/* Paragraphs + Exact Visual Storytelling Embeds */}
                  <div className="space-y-6">
                    {section.paragraphs.map((para, pIdx) => {
                      const isActivePara =
                        activeMode === 'listen' && activeSegmentId === para.id;
                      const isVeryFirstBodyParagraph = secIdx === 0 && pIdx === 0;

                      const embedIdMap: Partial<Record<VisualEmbedKey, string>> = {
                        'sdgs-17': 'exhibit-sdgs',
                        'five-ps': 'exhibit-five-ps',
                        'self-leadership-circle': 'exhibit-golden-circle',
                        'seven-gemstones': 'exhibit-gemstones',
                        'leadership-stories': 'exhibit-stories',
                        'purpose-to-impact': 'exhibit-purpose-impact',
                      };

                      return (
                        <React.Fragment key={para.id}>
                          {para.pullQuote ? (
                            <blockquote
                              id={para.id}
                              data-segment-id={para.id}
                              className={`group relative max-w-2xl py-6 my-8 border-y border-[#D6CEBE] dark:border-[#2E325C] text-center space-y-3 rounded-xl transition-colors ${
                                isActivePara
                                  ? 'bg-[#ECFDF5]/85 dark:bg-[#132927]/85 px-4 ring-1 ring-[#0F766E]/50'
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
                                {para.text}
                              </p>
                              <button
                                type="button"
                                onClick={() => onListenFromSegment(para.id)}
                                aria-label="Listen from this passage"
                                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#0F766E] dark:text-[#5EEAD4] opacity-75 group-hover:opacity-100 focus:opacity-100 hover:underline transition-opacity"
                              >
                                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {isActivePara && isPlayingAudio
                                    ? 'Playing this passage'
                                    : 'Listen from here'}
                                </span>
                              </button>
                            </blockquote>
                          ) : (
                            <div
                              id={para.id}
                              data-segment-id={para.id}
                              className={`group relative max-w-2xl rounded-2xl transition-all duration-200 ${
                                isActivePara
                                  ? 'bg-[#ECFDF5]/90 dark:bg-[#132927]/90 px-4 py-3 -mx-4 ring-1 ring-[#0F766E]/45'
                                  : ''
                              }`}
                            >
                              <p
                                className={`text-[16.5px] sm:text-[17.5px] leading-[1.78] text-[#292524] dark:text-[#E2E8F0] ${
                                  isVeryFirstBodyParagraph
                                    ? 'first-letter:font-display first-letter:text-5xl first-letter:font-bold first-letter:text-[#0F766E] dark:first-letter:text-[#5EEAD4] first-letter:float-left first-letter:mr-3 first-letter:leading-[0.9] first-letter:mt-1'
                                    : ''
                                }`}
                              >
                                {para.text}
                              </p>
                              <div className="mt-1.5 flex items-center justify-end">
                                <button
                                  type="button"
                                  onClick={() => onListenFromSegment(para.id)}
                                  aria-label="Listen from this paragraph"
                                  className={`inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E] dark:text-[#5EEAD4] transition-opacity ${
                                    isActivePara
                                      ? 'opacity-100'
                                      : 'opacity-0 group-hover:opacity-90 focus:opacity-100'
                                  }`}
                                >
                                  <Volume2 className="w-3 h-3" aria-hidden="true" />
                                  <span>
                                    {isActivePara && isPlayingAudio
                                      ? 'Narrating now'
                                      : 'Listen from here'}
                                  </span>
                                </button>
                              </div>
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
          </article>

          {/* Right Sticky Editorial Navigation Rail (Desktop) */}
          <aside
            aria-label="Article table of contents and interactive guides"
            className="lg:col-span-4 space-y-6 lg:sticky lg:top-32"
          >
            <div className="rounded-3xl border border-[#E7E2D8] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 space-y-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E7E2D8] dark:border-[#2E325C]">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                  <ListOrdered className="w-4 h-4" aria-hidden="true" />
                  <span>Chapters</span>
                </div>
                <span className="font-mono tabular-nums text-xs text-[#57534E] dark:text-[#B9BFE3]">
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
                          : 'hover:bg-[#F5F2EA] dark:hover:bg-[#111424] text-[#1C1917] dark:text-[#F4F6FF]'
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
              <div className="pt-4 border-t border-[#E7E2D8] dark:border-[#2E325C] space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#B9BFE3]">
                  Experience Modes
                </p>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectMode('listen')}
                    className="min-h-[42px] px-3.5 rounded-xl border border-[#E7E2D8] dark:border-[#2E325C] bg-[#FBF9F5] dark:bg-[#111424] hover:border-[#0F766E] text-xs font-semibold flex items-center justify-between transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Headphones className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                      <span>Switch to Listen Mode</span>
                    </span>
                    <span className="text-[11px] text-[#57534E] dark:text-[#B9BFE3]">Synced audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectMode('cinematic')}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#06231B] hover:bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold flex items-center justify-between transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Film className="w-4 h-4 text-[#FF6B4A]" />
                      <span>Enter Cinematic Experience</span>
                    </span>
                    <span className="text-[11px] text-[#A7F3D0]">Documentary</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Exhibits Jump Card */}
            <div className="rounded-3xl border border-[#E7E2D8] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                Interactive Visuals in Article
              </p>
              <ul className="space-y-1.5">
                {visualExhibits.map((ex) => (
                  <li key={ex.id}>
                    <button
                      type="button"
                      onClick={() => jumpToExhibit(ex.id)}
                      className="w-full min-h-[36px] px-2.5 rounded-lg text-left text-xs font-medium text-[#57534E] dark:text-[#B9BFE3] hover:text-[#0F766E] dark:hover:text-[#FFFFFF] hover:bg-[#F5F2EA] dark:hover:bg-[#111424] transition-colors"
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
          className={`fixed right-4 md:right-6 z-30 min-h-[44px] px-3.5 rounded-xl border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FFFFFF]/95 dark:bg-[#1A1E36]/95 text-[#1C1917] dark:text-[#FFFFFF] shadow-md hover:border-[#0F766E] text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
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
