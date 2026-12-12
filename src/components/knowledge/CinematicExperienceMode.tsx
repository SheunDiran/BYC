import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { KnowledgeArticle } from '../../data/knowledgeArticles.ts';
import { useTheme } from '../../hooks/useTheme.ts';
import { documentaryAtmosphere, resolveEnsembleVoice } from '../../lib/knowledgeAudio.ts';
import { ThemeToggle } from '../ThemeToggle.tsx';
import { FivePsDiagram } from './FivePsDiagram.tsx';
import { FollowAlongText, getFollowAlongStatus } from './FollowAlongText.tsx';
import { GemstoneTeamsShowcase } from './GemstoneTeamsShowcase.tsx';
import { KNOWLEDGE_MEDIA_MAP } from './knowledgeMedia.ts';
import { LeadershipStoriesSplit } from './LeadershipStoriesSplit.tsx';
import { PurposeToImpactFlow } from './PurposeToImpactFlow.tsx';
import { SdgInteractiveGrid } from './SdgInteractiveGrid.tsx';
import { SelfLeadershipCircle } from './SelfLeadershipCircle.tsx';

interface CinematicExperienceModeProps {
  article: KnowledgeArticle;
  initialSectionIndex: number;
  isPlayingNarration: boolean;
  activeSegmentId?: string;
  activeSegmentText?: string;
  activeNarrationSectionIndex?: number;
  speechCharIndex?: number;
  ambientMuted?: boolean;
  onToggleAmbientMute?: () => void;
  activeVoiceName?: string;
  onToggleNarrationForScene: (segmentId: string, targetSectionIndex?: number) => void;
  onPlaySegmentById?: (segmentId: string) => void;
  onTogglePlayPause?: () => void;
  onPrevSection?: () => void;
  onNextSection?: () => void;
  onSceneFocusChange: (sectionIndex: number, segmentId: string) => void;
  onExitToRead: (sectionIndex: number, segmentId: string) => void;
  onSwitchToListen: (sectionIndex: number, segmentId: string) => void;
}

export const CinematicExperienceMode: React.FC<CinematicExperienceModeProps> = ({
  article,
  initialSectionIndex,
  isPlayingNarration,
  activeSegmentId = 'lead-intro',
  activeSegmentText = '',
  activeNarrationSectionIndex = 0,
  speechCharIndex = 0,
  ambientMuted: externalMuted,
  onToggleAmbientMute,
  activeVoiceName,
  onToggleNarrationForScene,
  onPlaySegmentById,
  onTogglePlayPause,
  onPrevSection,
  onNextSection,
  onSceneFocusChange,
  onExitToRead,
  onSwitchToListen,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // Scene indices: 0 = Opening Title Documentary, 1..4 = Sections 1..4, 5 = Closing Statement Finale
  const [activeScene, setActiveScene] = useState<number>(() =>
    Math.min(4, Math.max(0, initialSectionIndex > 0 ? initialSectionIndex + 1 : 0))
  );
  const [internalMuted, setInternalMuted] = useState(false);
  const ambientMuted = externalMuted ?? internalMuted;
  const toggleMuted = onToggleAmbientMute ?? (() => setInternalMuted((prev) => !prev));
  const [expandedChapterTextIdx, setExpandedChapterTextIdx] = useState<number | null>(() =>
    isPlayingNarration ? activeNarrationSectionIndex : 0
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRefs = useRef<Array<HTMLElement | null>>([]);
  const prevNarrationSecRef = useRef<number>(activeNarrationSectionIndex);
  const onSceneFocusChangeRef = useRef(onSceneFocusChange);
  onSceneFocusChangeRef.current = onSceneFocusChange;
  const totalScenes = article.sections.length + 2; // Opening + 4 chapters + Finale

  // Auto-open the currently narrated chapter's Follow-Along Reader so users immediately
  // see line-by-line highlighting without having to hunt for a toggle button.
  useEffect(() => {
    if (isPlayingNarration) {
      setExpandedChapterTextIdx(activeNarrationSectionIndex);
      if (
        prevNarrationSecRef.current !== activeNarrationSectionIndex &&
        activeSegmentId !== 'lead-intro'
      ) {
        const targetScene = activeNarrationSectionIndex + 1;
        const el = sceneRefs.current[targetScene];
        if (el) {
          el.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth', block: 'start' });
        }
      }
      prevNarrationSecRef.current = activeNarrationSectionIndex;
    }
  }, [activeNarrationSectionIndex, activeSegmentId, isPlayingNarration, shouldReduceMotion]);

  const {
    totalChunks,
    activeChunkIdx,
    activeChunk: liveChunk,
    relWordStart: liveRelWordStart,
    relWordEnd: liveRelWordEnd,
  } = React.useMemo(
    () => getFollowAlongStatus(activeSegmentText, speechCharIndex),
    [activeSegmentText, speechCharIndex]
  );

  // Keep documentary atmosphere active & sync scroll shimmer inside cinematic container
  useEffect(() => {
    documentaryAtmosphere.setMuted(ambientMuted);
    documentaryAtmosphere.startAmbient();
    const container = containerRef.current;
    const onContainerScroll = () => {
      if (!container) return;
      const maxScroll = container.scrollHeight - container.clientHeight;
      const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, container.scrollTop / maxScroll)) : 0;
      documentaryAtmosphere.notifyScrollActivity(ratio);
    };
    container?.addEventListener('scroll', onContainerScroll, { passive: true });

    return () => {
      container?.removeEventListener('scroll', onContainerScroll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    documentaryAtmosphere.setMuted(ambientMuted);
  }, [ambientMuted]);

  // Scroll to matching chapter if user entered from deep in the article
  useEffect(() => {
    if (initialSectionIndex > 0) {
      const targetEl = sceneRefs.current[initialSectionIndex + 1];
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track which documentary scene is centered via IntersectionObserver (scroll-driven progression)
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.45) {
            const idx = Number((entry.target as HTMLElement).dataset.sceneIndex);
            if (!Number.isNaN(idx)) {
              setActiveScene((prev) => {
                if (prev !== idx) {
                  documentaryAtmosphere.playChapterPulse(idx);
                }
                return idx;
              });
              const mappedSecIdx =
                idx === 0 ? 0 : idx > article.sections.length ? article.sections.length - 1 : idx - 1;
              const sec = article.sections[mappedSecIdx];
              if (sec) {
                onSceneFocusChangeRef.current(mappedSecIdx, sec.paragraphs[0]?.id || 'lead-intro');
              }
            }
          }
        }
      },
      { root, threshold: [0.45, 0.7] }
    );

    sceneRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [article.sections]);

  const scrollToScene = (sceneIdx: number) => {
    const clamped = Math.max(0, Math.min(totalScenes - 1, sceneIdx));
    const el = sceneRefs.current[clamped];
    if (el) {
      el.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const getMappedSectionForScene = (sceneIdx: number) => {
    const secIdx =
      sceneIdx <= 1
        ? 0
        : sceneIdx >= article.sections.length + 1
          ? article.sections.length - 1
          : sceneIdx - 1;
    const sec = article.sections[secIdx];
    return {
      sectionIndex: secIdx,
      segmentId: sec?.paragraphs[0]?.id || 'lead-intro',
    };
  };

  // Keyboard navigation inside Documentary mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const mapped = getMappedSectionForScene(activeScene);
        onExitToRead(mapped.sectionIndex, mapped.segmentId);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        scrollToScene(activeScene + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        scrollToScene(activeScene - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeScene]);

  const coverPhoto = KNOWLEDGE_MEDIA_MAP[article.coverImageKey];
  const sceneLabels = ['Opening', '01 · World', '02 · Self', '03 · People', '04 · Impact', 'Finale'];

  const renderEqualizer = (playing: boolean, lightHighlight = false) => (
    <span aria-hidden="true" className="inline-flex items-end gap-0.5 h-3.5 shrink-0">
      {[0.55, 1, 0.45, 0.85].map((h, idx) => (
        <motion.span
          key={idx}
          animate={
            playing && !shouldReduceMotion
              ? { scaleY: [0.3, h, 0.35] }
              : { scaleY: playing ? h : 0.35 }
          }
          transition={{
            duration: 0.52,
            repeat: playing ? Infinity : 0,
            delay: idx * 0.09,
            ease: 'easeInOut',
          }}
          className={`w-0.5 h-full origin-bottom rounded-full ${
            lightHighlight
              ? playing
                ? 'bg-[#0F766E] dark:bg-[#FDE047]'
                : 'bg-[#0F766E]/45 dark:bg-[#5EEAD4]/55'
              : playing
                ? 'bg-[#FDE047]'
                : 'bg-[#5EEAD4]/60'
          }`}
        />
      ))}
    </span>
  );

  return (
    <div
      role="region"
      aria-label="Cinematic Documentary Experience"
      className="fixed inset-0 z-50 bg-[#FBF9F5] dark:bg-[#051B15] text-[#06231B] dark:text-[#FFFFFF] flex flex-col overflow-hidden transition-colors duration-200"
    >
      {/* Top Minimal Documentary HUD */}
      <header className="relative z-30 pt-safe border-b border-[#E2D9C8] dark:border-[#FFFFFF]/12 bg-[#FBF9F5]/92 dark:bg-[#051B15]/88 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <span className="font-mono tabular-nums text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] shrink-0">
              {String(activeScene).padStart(2, '0')} / {String(totalScenes - 1).padStart(2, '0')}
            </span>
            <span className="text-xs sm:text-sm font-display font-semibold truncate">
              Leadership in Motion
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle className="!min-h-[38px] !min-w-[38px] !rounded-xl !border-[#D6CEBE] dark:!border-[#FFFFFF]/18 !bg-[#FFFFFF] dark:!bg-[#0A2D23]" />

            <button
              type="button"
              onClick={() => {
                documentaryAtmosphere.unlock();
                toggleMuted();
              }}
              aria-label={ambientMuted ? 'Unmute documentary ambience' : 'Mute documentary ambience'}
              className="min-h-[38px] px-2.5 sm:px-3 rounded-xl border border-[#D6CEBE] dark:border-[#FFFFFF]/18 bg-[#FFFFFF] dark:bg-[#0A2D23] hover:border-[#0F766E] dark:hover:border-[#5EEAD4] text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              {ambientMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-[#57534E] dark:text-[#CBD5E1]" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" />
              )}
              <span className="hidden sm:inline">{ambientMuted ? 'Muted' : 'Sound'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const mapped = getMappedSectionForScene(activeScene);
                onSwitchToListen(mapped.sectionIndex, mapped.segmentId);
              }}
              className="min-h-[38px] px-2.5 sm:px-3 rounded-xl border border-[#D6CEBE] dark:border-[#FFFFFF]/18 bg-[#FFFFFF] dark:bg-[#0A2D23] hover:border-[#0F766E] dark:hover:border-[#5EEAD4] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Headphones className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" />
              <span className="hidden sm:inline">Listen mode</span>
            </button>

            <Link
              to="/knowledge"
              className="hidden md:inline-flex min-h-[38px] px-3 rounded-xl border border-[#D6CEBE] dark:border-[#FFFFFF]/18 bg-[#FFFFFF] dark:bg-[#0A2D23] hover:border-[#0F766E] dark:hover:border-[#5EEAD4] text-xs font-medium items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>Knowledge Hub</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                const mapped = getMappedSectionForScene(activeScene);
                onExitToRead(mapped.sectionIndex, mapped.segmentId);
              }}
              className="min-h-[38px] px-3 sm:px-3.5 rounded-xl bg-[#06231B] dark:bg-[#FFFFFF] text-[#FFFFFF] dark:text-[#051B15] hover:bg-[#0F766E] dark:hover:bg-[#ECFDF5] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Read article</span>
            </button>
          </div>
        </div>
      </header>

      {/* Scroll-Driven Documentary Stage */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto scroll-smooth snap-y snap-mandatory"
      >
        {/* SCENE 0 — DOCUMENTARY OPENING TITLE SEQUENCE */}
        <section
          ref={(el) => {
            sceneRefs.current[0] = el;
          }}
          data-scene-index={0}
          className="relative min-h-[calc(100dvh-7.5rem)] snap-start flex items-center justify-center px-5 sm:px-8 py-14 overflow-hidden bg-[#F2ECE0] dark:bg-[#051B15]"
        >
          <motion.div
            aria-hidden="true"
            initial={shouldReduceMotion ? false : { scale: 1.05, opacity: 0.9 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 pointer-events-none"
          >
            <img
              src={coverPhoto.src}
              alt=""
              className={`w-full h-full object-cover ${isDark ? 'opacity-35' : 'opacity-20'}`}
              referrerPolicy="no-referrer"
            />
          </motion.div>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#F4EFE4]/88 via-[#F4EFE4]/78 to-[#FBF9F5] dark:from-[#051B15]/80 dark:via-[#051B15]/68 dark:to-[#051B15]"
          />

          <div className="relative z-10 max-w-4xl mx-auto text-center space-y-6">
            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65 }}
              className="text-xs font-mono tracking-[0.22em] uppercase text-[#0F766E] dark:text-[#5EEAD4]"
            >
              Beyond the Classroom · Interactive Documentary
            </motion.p>

            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.15 }}
              className="font-display text-2xl sm:text-4xl font-bold text-[#E14A29] dark:text-[#FF6B4A] tracking-tight"
            >
              &ldquo;{article.openingHookQuestion}&rdquo;
            </motion.p>

            <motion.h1
              initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.25 }}
              className="font-display text-4xl sm:text-6xl lg:text-[4.15rem] font-bold tracking-tight leading-[1.03] text-[#06231B] dark:text-[#FFFFFF] text-balance"
            >
              Leadership in Motion
            </motion.h1>

            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.75, delay: 0.4 }}
              className="text-base sm:text-xl text-[#0D3B2E]/90 dark:text-[#D1FAE5]/90 max-w-2xl mx-auto leading-relaxed"
            >
              {article.subtitle}
            </motion.p>

            <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => scrollToScene(1)}
                className="min-h-[48px] px-7 rounded-xl bg-[#FF6B4A] hover:bg-[#E85738] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 shadow-lg transition-colors"
              >
                <span>Begin Documentary</span>
                <ArrowDown className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onToggleNarrationForScene('lead-intro')}
                className="min-h-[48px] px-5 rounded-xl border border-[#D6CEBE] dark:border-[#FFFFFF]/25 bg-[#FFFFFF]/95 dark:bg-[#092920]/90 hover:border-[#0F766E] dark:hover:border-[#5EEAD4] text-[#06231B] dark:text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors shadow-sm"
              >
                {isPlayingNarration && activeSegmentId === 'lead-intro' ? (
                  <Pause className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                ) : (
                  <Play className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                )}
                <span>
                  {isPlayingNarration && activeSegmentId === 'lead-intro'
                    ? 'Pause Narration'
                    : 'Narrate Opening'}
                </span>
              </button>
            </div>

            {isPlayingNarration && activeSegmentId === 'lead-intro' && activeSegmentText && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-2xl mx-auto mt-4 rounded-2xl border border-[#0F766E]/35 dark:border-[#10B981]/40 bg-[#FFFFFF]/95 dark:bg-[#061C16]/90 px-5 py-4 text-left shadow-lg"
              >
                <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-[#E7E2D8] dark:border-[#FFFFFF]/10">
                  <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                    {renderEqualizer(isPlayingNarration, true)}
                    <span>
                      Reading Opening · {activeVoiceName || 'Zephyr'}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-[#57534E] dark:text-[#A7F3D0]/80">
                    Line {activeChunkIdx + 1}/{totalChunks}
                  </span>
                </div>
                <p className="text-sm sm:text-base leading-relaxed text-[#1C1917] dark:text-[#E2E8F0]">
                  <FollowAlongText
                    text={activeSegmentText}
                    isActive
                    isPlaying={isPlayingNarration}
                    charIndex={speechCharIndex}
                    surface={isDark ? 'dark' : 'light'}
                    lineByLineLayout
                    autoScrollActiveLine={false}
                  />
                </p>
              </motion.div>
            )}
          </div>
        </section>

        {/* SCENES 1–4 — THE FOUR AUTHORITATIVE CHAPTERS */}
        {article.sections.map((section, secIdx) => {
          const sceneNumber = secIdx + 1;
          const photo = KNOWLEDGE_MEDIA_MAP[section.imageKey];
          const isThisChapterPlaying =
            isPlayingNarration &&
            activeNarrationSectionIndex === secIdx &&
            activeSegmentId !== 'lead-intro';
          const isExpanded = expandedChapterTextIdx === secIdx || isThisChapterPlaying;
          const startChapterSegId = `${section.id}-heading`;
          const isHeadingActive =
            isPlayingNarration && activeSegmentId === startChapterSegId;

          return (
            <section
              key={section.id}
              ref={(el) => {
                sceneRefs.current[sceneNumber] = el;
              }}
              data-scene-index={sceneNumber}
              className="relative min-h-[calc(100dvh-7.5rem)] snap-start px-4 sm:px-8 py-12 sm:py-16 border-t border-[#E2D9C8] dark:border-[#FFFFFF]/10 overflow-hidden bg-[#FBF9F5] dark:bg-[#051B15]"
            >
              {/* Atmospheric Photography Background */}
              <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
                <img
                  src={photo.src}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover ${isDark ? 'opacity-20' : 'opacity-12'}`}
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#FBF9F5]/92 via-[#FBF9F5]/86 to-[#FBF9F5] dark:from-[#051B15]/90 dark:via-[#051B15]/82 dark:to-[#051B15]/96" />
              </div>

              <div className="relative z-10 max-w-6xl mx-auto space-y-8">
                {/* Typographic Story Anchor */}
                <motion.div
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="max-w-3xl space-y-4"
                >
                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#0F766E] dark:text-[#5EEAD4]">
                    <span>Chapter {section.number}</span>
                    <span aria-hidden="true">·</span>
                    <span>{section.cinematicQuestion}</span>
                  </div>

                  <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-[#06231B] dark:text-[#FFFFFF] text-balance">
                    {section.cinematicStatement}
                  </h2>

                  <p className="text-sm sm:text-base text-[#44403C] dark:text-[#CBD5E1] leading-relaxed">
                    {section.title} — {section.introNote}
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedChapterTextIdx(secIdx);
                        onToggleNarrationForScene(startChapterSegId, secIdx);
                      }}
                      className="min-h-[42px] px-4 rounded-xl bg-[#0F766E] dark:bg-[#10B981] hover:bg-[#0D625C] dark:hover:bg-[#34D399] text-[#FFFFFF] dark:text-[#052E24] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-sm"
                    >
                      {isThisChapterPlaying ? (
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {isThisChapterPlaying
                          ? `Pause · ${activeVoiceName || resolveEnsembleVoice(secIdx)}`
                          : `Listen · ${resolveEnsembleVoice(secIdx)}`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedChapterTextIdx(isExpanded ? null : secIdx)
                      }
                      aria-expanded={isExpanded}
                      className="min-h-[42px] px-4 rounded-xl border border-[#D6CEBE] dark:border-[#FFFFFF]/20 bg-[#FFFFFF] dark:bg-[#08241C] hover:border-[#0F766E] dark:hover:border-[#5EEAD4] text-[#06231B] dark:text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                      <span>
                        {isExpanded
                          ? 'Hide Follow-Along Reader'
                          : `Follow-Along Chapter ${section.number} Text (${section.paragraphs.length} paragraphs)`}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </motion.div>

                {/* Auto-Opened Live Bible-Style Follow-Along Chapter Reader */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.25 }}
                      className="rounded-3xl border border-[#0F766E]/25 dark:border-[#10B981]/35 bg-[#FFFFFF]/96 dark:bg-[#061C16]/96 p-4 sm:p-7 max-w-4xl space-y-4 shadow-[0_18px_48px_rgba(6,35,27,0.12)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.35)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E7E2D8] dark:border-[#FFFFFF]/12">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {renderEqualizer(isThisChapterPlaying, true)}
                          <p className="text-xs font-mono uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4] truncate">
                            {isThisChapterPlaying
                              ? `Narrating Live · ${activeVoiceName || resolveEnsembleVoice(secIdx)} · Line ${activeChunkIdx + 1}/${totalChunks}`
                              : `Follow-Along Chapter ${section.number} Script`}
                          </p>
                        </div>

                        {/* Inline Studio Mini Transport Controls */}
                        <div className="flex items-center gap-1.5">
                          {onPrevSection && (
                            <button
                              type="button"
                              onClick={onPrevSection}
                              aria-label="Previous chapter narration"
                              className="min-h-[32px] min-w-[32px] rounded-lg border border-[#E2D9C8] dark:border-[#FFFFFF]/15 hover:border-[#0F766E] dark:hover:border-[#5EEAD4] flex items-center justify-center text-[#1C1917] dark:text-[#E2E8F0] transition-colors"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              isThisChapterPlaying && onTogglePlayPause
                                ? onTogglePlayPause()
                                : onToggleNarrationForScene(startChapterSegId, secIdx)
                            }
                            className="min-h-[32px] px-2.5 rounded-lg bg-[#0F766E] dark:bg-[#10B981] text-[#FFFFFF] dark:text-[#052E24] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            {isThisChapterPlaying ? (
                              <>
                                <Pause className="w-3 h-3" aria-hidden="true" />
                                <span>Pause</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3" aria-hidden="true" />
                                <span>Listen</span>
                              </>
                            )}
                          </button>

                          {onNextSection && (
                            <button
                              type="button"
                              onClick={onNextSection}
                              aria-label="Next chapter narration"
                              className="min-h-[32px] min-w-[32px] rounded-lg border border-[#E2D9C8] dark:border-[#FFFFFF]/15 hover:border-[#0F766E] dark:hover:border-[#5EEAD4] flex items-center justify-center text-[#1C1917] dark:text-[#E2E8F0] transition-colors"
                            >
                              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="max-h-[46vh] overflow-y-auto pr-1.5 sm:pr-2 space-y-3">
                        {/* Synchronized Chapter Heading Line */}
                        <div
                          onClick={() => onPlaySegmentById?.(startChapterSegId)}
                          className={`cursor-pointer rounded-xl px-3.5 py-2.5 transition-colors flex items-baseline gap-3 ${
                            isHeadingActive
                              ? 'bg-[#ECFDF5] dark:bg-[#0C3529] ring-1 ring-[#0F766E]/60 dark:ring-[#FDE047]/60'
                              : 'hover:bg-[#F5F2EA] dark:hover:bg-[#092920]'
                          }`}
                        >
                          <span className="font-mono tabular-nums text-[11px] font-semibold text-[#0F766E] dark:text-[#5EEAD4] shrink-0 select-none">
                            H{section.number}
                          </span>
                          <h3 className="font-display text-base sm:text-lg font-bold text-[#06231B] dark:text-[#FFFFFF] leading-snug flex-1">
                            <FollowAlongText
                              text={section.title}
                              isActive={isHeadingActive}
                              isPlaying={isPlayingNarration}
                              charIndex={speechCharIndex}
                              surface={isDark ? 'dark' : 'light'}
                              lineByLineLayout={isHeadingActive}
                              autoScrollActiveLine
                            />
                          </h3>
                        </div>

                        {/* Verbatim Chapter Paragraphs with Subtle Verse Numbers & Live Line-by-Line Highlighting */}
                        {section.paragraphs.map((p, pIdx) => {
                          const isParaActive =
                            isPlayingNarration && activeSegmentId === p.id;
                          const dimOtherPassages =
                            isThisChapterPlaying && !isParaActive
                              ? 'opacity-72 hover:opacity-100'
                              : 'opacity-100';

                          return (
                            <div
                              key={p.id}
                              onClick={() => onPlaySegmentById?.(p.id)}
                              className={`cursor-pointer rounded-xl px-3.5 py-2.5 transition-all flex items-baseline gap-3 ${dimOtherPassages} ${
                                isParaActive
                                  ? 'bg-[#ECFDF5]/95 dark:bg-[#0C3529]/95 ring-1 ring-[#0F766E]/55 dark:ring-[#10B981]/60 shadow-xs'
                                  : 'hover:bg-[#F5F2EA]/80 dark:hover:bg-[#092920]/70'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`font-mono tabular-nums text-[11px] font-semibold shrink-0 select-none ${
                                  isParaActive
                                    ? 'text-[#0F766E] dark:text-[#FDE047]'
                                    : 'text-[#78716C] dark:text-[#5EEAD4]/60'
                                }`}
                              >
                                {String(pIdx + 1).padStart(2, '0')}
                              </span>
                              <p className="text-sm sm:text-[15.5px] leading-[1.78] text-[#1C1917] dark:text-[#E2E8F0] flex-1">
                                <FollowAlongText
                                  text={p.text}
                                  isActive={isParaActive}
                                  isPlaying={isPlayingNarration}
                                  charIndex={speechCharIndex}
                                  surface={isDark ? 'dark' : 'light'}
                                  lineByLineLayout={isParaActive}
                                  autoScrollActiveLine
                                />
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      <p className="text-[11px] text-[#57534E] dark:text-[#94A3B8] pt-1">
                        Tap any numbered passage to listen immediately from that line.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Chapter-Specific Interactive Documentary Visuals */}
                <div className="space-y-6">
                  {secIdx === 0 && (
                    <>
                      <SdgInteractiveGrid darkSurface={isDark} compact />
                      <FivePsDiagram darkSurface={isDark} />
                    </>
                  )}
                  {secIdx === 1 && <SelfLeadershipCircle darkSurface={isDark} />}
                  {secIdx === 2 && <GemstoneTeamsShowcase darkSurface={isDark} />}
                  {secIdx === 3 && (
                    <>
                      <LeadershipStoriesSplit darkSurface={isDark} />
                      <PurposeToImpactFlow darkSurface={isDark} />
                    </>
                  )}
                </div>
              </div>
            </section>
          );
        })}

        {/* SCENE 5 — FINALE & SIGNATURE STATEMENT */}
        <section
          ref={(el) => {
            sceneRefs.current[totalScenes - 1] = el;
          }}
          data-scene-index={totalScenes - 1}
          className="relative min-h-[calc(100dvh-7.5rem)] snap-start flex items-center justify-center px-5 sm:px-8 py-16 border-t border-[#E2D9C8] dark:border-[#FFFFFF]/10 bg-[#F2ECE0] dark:bg-[#041510]"
        >
          <div className="max-w-3xl mx-auto text-center space-y-7">
            <p className="font-mono text-xs tracking-[0.2em] uppercase text-[#0F766E] dark:text-[#5EEAD4]">
              Closing Reflection
            </p>
            <h2 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08] text-[#06231B] dark:text-[#FFFFFF] text-balance">
              {article.closingStatement}
            </h2>
            <p className="text-base sm:text-lg text-[#44403C] dark:text-[#CBD5E1] max-w-xl mx-auto leading-relaxed">
              Because the future is not built by people who simply wait for change. It is built by people who are willing to lead it.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => scrollToScene(0)}
                className="min-h-[46px] px-5 rounded-xl border border-[#D6CEBE] dark:border-[#FFFFFF]/22 bg-[#FFFFFF] dark:bg-[#092920] hover:border-[#0F766E] dark:hover:border-[#5EEAD4] text-[#06231B] dark:text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Replay Documentary</span>
              </button>
              <button
                type="button"
                onClick={() => onExitToRead(article.sections.length - 1, 's4-p24')}
                className="min-h-[46px] px-5 rounded-xl bg-[#06231B] dark:bg-[#FFFFFF] text-[#FFFFFF] dark:text-[#051B15] hover:bg-[#0F766E] dark:hover:bg-[#ECFDF5] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>Read Full Article</span>
              </button>
              <Link
                to="/knowledge"
                className="min-h-[46px] px-5 rounded-xl border border-[#0F766E]/35 dark:border-[#34D399]/40 bg-[#ECFDF5] dark:bg-[#0D3D30] hover:border-[#0F766E] dark:hover:border-[#5EEAD4] text-[#06231B] dark:text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <span>Knowledge Hub</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/opportunities"
                className="min-h-[46px] px-5 rounded-xl bg-[#FF6B4A] hover:bg-[#E85738] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <span>Explore Opportunities</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* Always-Visible Live Teleprompter Strip During Narration */}
      <AnimatePresence>
        {isPlayingNarration && liveChunk?.text && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="relative z-30 border-t border-[#0F766E]/30 dark:border-[#10B981]/35 bg-[#FFFFFF]/96 dark:bg-[#06241B]/96 px-4 sm:px-6 py-2.5 backdrop-blur-md shadow-sm"
          >
            <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                <div className="mt-1 sm:mt-0">{renderEqualizer(true, true)}</div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-mono text-[#0F766E] dark:text-[#5EEAD4] uppercase tracking-wider">
                    {activeSegmentId === 'lead-intro'
                      ? 'Opening'
                      : `Chapter 0${activeNarrationSectionIndex + 1}`}{' '}
                    · {activeVoiceName || resolveEnsembleVoice(activeNarrationSectionIndex)} · Line{' '}
                    {activeChunkIdx + 1}/{totalChunks}
                  </p>
                  <p className="text-xs sm:text-sm text-[#1C1917] dark:text-[#E2E8F0] leading-snug line-clamp-2">
                    <span className="text-[#047857] dark:text-[#A7F3D0]">
                      {liveChunk.text.slice(0, liveRelWordStart)}
                    </span>
                    {liveRelWordEnd > liveRelWordStart && (
                      <mark className="bg-[#FEF08A] dark:bg-[#FDE047] text-[#051B15] font-semibold rounded px-1 py-0.5 mx-0.5">
                        {liveChunk.text.slice(liveRelWordStart, liveRelWordEnd)}
                      </mark>
                    )}
                    <span>{liveChunk.text.slice(liveRelWordEnd)}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeSegmentId !== 'lead-intro' &&
                  activeScene !== activeNarrationSectionIndex + 1 && (
                    <button
                      type="button"
                      onClick={() => scrollToScene(activeNarrationSectionIndex + 1)}
                      className="min-h-[34px] px-3 rounded-lg bg-[#ECFDF5] dark:bg-[#0E3F31] hover:bg-[#D1FAE5] dark:hover:bg-[#145542] text-[#0F766E] dark:text-[#5EEAD4] text-xs font-semibold whitespace-nowrap transition-colors"
                    >
                      View line
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => onToggleNarrationForScene(activeSegmentId, activeNarrationSectionIndex)}
                  aria-label="Pause live narration"
                  className="min-h-[34px] px-3 rounded-lg bg-[#FF6B4A] hover:bg-[#E85738] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                >
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Pause</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Cinematic Scene Controls */}
      <footer className="relative z-30 pb-safe border-t border-[#E2D9C8] dark:border-[#FFFFFF]/12 bg-[#FBF9F5]/95 dark:bg-[#051B15]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-3">
          <button
            type="button"
            disabled={activeScene <= 0}
            onClick={() => scrollToScene(activeScene - 1)}
            className="min-h-[38px] px-3 rounded-xl border border-[#D6CEBE] dark:border-[#FFFFFF]/18 disabled:opacity-35 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#0F766E] dark:hover:border-[#5EEAD4] transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Previous scene</span>
          </button>

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {sceneLabels.map((label, idx) => {
              const selected = idx === activeScene;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => scrollToScene(idx)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                    selected
                      ? 'bg-[#FF6B4A] text-[#FFFFFF] font-semibold'
                      : 'text-[#57534E] dark:text-[#CBD5E1] hover:text-[#06231B] dark:hover:text-[#FFFFFF] hover:bg-[#EFE9DC] dark:hover:bg-[#FFFFFF]/10'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={activeScene >= totalScenes - 1}
            onClick={() => scrollToScene(activeScene + 1)}
            className="min-h-[38px] px-3 rounded-xl border border-[#D6CEBE] dark:border-[#FFFFFF]/18 disabled:opacity-35 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#0F766E] dark:hover:border-[#5EEAD4] transition-colors whitespace-nowrap"
          >
            <span className="hidden sm:inline">Next scene</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>
  );
};
