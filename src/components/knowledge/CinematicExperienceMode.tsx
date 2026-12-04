import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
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
import { documentaryAtmosphere, resolveEnsembleVoice } from '../../lib/knowledgeAudio.ts';
import { FivePsDiagram } from './FivePsDiagram.tsx';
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
  ambientMuted?: boolean;
  onToggleAmbientMute?: () => void;
  activeVoiceName?: string;
  onToggleNarrationForScene: (segmentId: string) => void;
  onSceneFocusChange: (sectionIndex: number, segmentId: string) => void;
  onExitToRead: (sectionIndex: number, segmentId: string) => void;
  onSwitchToListen: (sectionIndex: number, segmentId: string) => void;
}

export const CinematicExperienceMode: React.FC<CinematicExperienceModeProps> = ({
  article,
  initialSectionIndex,
  isPlayingNarration,
  ambientMuted: externalMuted,
  onToggleAmbientMute,
  activeVoiceName,
  onToggleNarrationForScene,
  onSceneFocusChange,
  onExitToRead,
  onSwitchToListen,
}) => {
  const shouldReduceMotion = useReducedMotion();
  // Scene indices: 0 = Opening Title Documentary, 1..4 = Sections 1..4, 5 = Closing Statement Finale
  const [activeScene, setActiveScene] = useState<number>(() =>
    Math.min(4, Math.max(0, initialSectionIndex > 0 ? initialSectionIndex + 1 : 0))
  );
  const [internalMuted, setInternalMuted] = useState(false);
  const ambientMuted = externalMuted ?? internalMuted;
  const toggleMuted = onToggleAmbientMute ?? (() => setInternalMuted((prev) => !prev));
  const [expandedChapterTextIdx, setExpandedChapterTextIdx] = useState<number | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRefs = useRef<Array<HTMLElement | null>>([]);
  const totalScenes = article.sections.length + 2; // Opening + 4 chapters + Finale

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
                onSceneFocusChange(mappedSecIdx, sec.paragraphs[0]?.id || 'lead-intro');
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
  }, [article.sections, onSceneFocusChange]);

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

  return (
    <div
      role="region"
      aria-label="Cinematic Documentary Experience"
      className="fixed inset-0 z-50 bg-[#051B15] text-[#FFFFFF] flex flex-col overflow-hidden"
    >
      {/* Top Minimal Documentary HUD */}
      <header className="relative z-30 border-b border-[#FFFFFF]/12 bg-[#051B15]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono tabular-nums text-xs font-semibold text-[#5EEAD4] shrink-0">
              {String(activeScene).padStart(2, '0')} / {String(totalScenes - 1).padStart(2, '0')}
            </span>
            <span className="text-xs sm:text-sm font-display font-semibold truncate">
              Leadership in Motion
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                documentaryAtmosphere.unlock();
                toggleMuted();
              }}
              aria-label={ambientMuted ? 'Unmute documentary ambience' : 'Mute documentary ambience'}
              className="min-h-[38px] px-3 rounded-xl border border-[#FFFFFF]/18 bg-[#0A2D23] hover:border-[#5EEAD4] text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              {ambientMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-[#CBD5E1]" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#5EEAD4]" />
              )}
              <span className="hidden sm:inline">{ambientMuted ? 'Muted' : 'Sound'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const mapped = getMappedSectionForScene(activeScene);
                onSwitchToListen(mapped.sectionIndex, mapped.segmentId);
              }}
              className="min-h-[38px] px-3 rounded-xl border border-[#FFFFFF]/18 bg-[#0A2D23] hover:border-[#5EEAD4] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Headphones className="w-3.5 h-3.5 text-[#5EEAD4]" />
              <span className="hidden sm:inline">Listen mode</span>
            </button>

            <Link
              to="/knowledge"
              className="hidden md:inline-flex min-h-[38px] px-3 rounded-xl border border-[#FFFFFF]/18 bg-[#0A2D23] hover:border-[#5EEAD4] text-xs font-medium items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>Knowledge Hub</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                const mapped = getMappedSectionForScene(activeScene);
                onExitToRead(mapped.sectionIndex, mapped.segmentId);
              }}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#FFFFFF] text-[#051B15] hover:bg-[#ECFDF5] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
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
          className="relative min-h-[calc(100vh-7.5rem)] snap-start flex items-center justify-center px-5 sm:px-8 py-14 overflow-hidden"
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
              className="w-full h-full object-cover opacity-35"
              referrerPolicy="no-referrer"
            />
          </motion.div>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#051B15]/80 via-[#051B15]/68 to-[#051B15]"
          />

          <div className="relative z-10 max-w-4xl mx-auto text-center space-y-6">
            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65 }}
              className="text-xs font-mono tracking-[0.22em] uppercase text-[#5EEAD4]"
            >
              Beyond the Classroom · Interactive Documentary
            </motion.p>

            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.15 }}
              className="font-display text-2xl sm:text-4xl font-bold text-[#FF6B4A] tracking-tight"
            >
              &ldquo;{article.openingHookQuestion}&rdquo;
            </motion.p>

            <motion.h1
              initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.25 }}
              className="font-display text-4xl sm:text-6xl lg:text-[4.15rem] font-bold tracking-tight leading-[1.03] text-[#FFFFFF] text-balance"
            >
              Leadership in Motion
            </motion.h1>

            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.75, delay: 0.4 }}
              className="text-base sm:text-xl text-[#D1FAE5]/90 max-w-2xl mx-auto leading-relaxed"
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
                className="min-h-[48px] px-5 rounded-xl border border-[#FFFFFF]/25 bg-[#092920]/90 hover:border-[#5EEAD4] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                {isPlayingNarration ? (
                  <Pause className="w-4 h-4 text-[#5EEAD4]" />
                ) : (
                  <Play className="w-4 h-4 text-[#5EEAD4]" />
                )}
                <span>{isPlayingNarration ? 'Pause Narration' : 'Narrate Opening'}</span>
              </button>
            </div>
          </div>
        </section>

        {/* SCENES 1–4 — THE FOUR AUTHORITATIVE CHAPTERS */}
        {article.sections.map((section, secIdx) => {
          const sceneNumber = secIdx + 1;
          const photo = KNOWLEDGE_MEDIA_MAP[section.imageKey];
          const isExpanded = expandedChapterTextIdx === secIdx;
          const firstSegId = section.paragraphs[0]?.id || 'lead-intro';

          return (
            <section
              key={section.id}
              ref={(el) => {
                sceneRefs.current[sceneNumber] = el;
              }}
              data-scene-index={sceneNumber}
              className="relative min-h-[calc(100vh-7.5rem)] snap-start px-4 sm:px-8 py-12 sm:py-16 border-t border-[#FFFFFF]/10 overflow-hidden"
            >
              {/* Atmospheric Photography Background */}
              <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
                <img
                  src={photo.src}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-20"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#051B15]/90 via-[#051B15]/82 to-[#051B15]/96" />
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
                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#5EEAD4]">
                    <span>Chapter {section.number}</span>
                    <span aria-hidden="true">·</span>
                    <span>{section.cinematicQuestion}</span>
                  </div>

                  <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-[#FFFFFF] text-balance">
                    {section.cinematicStatement}
                  </h2>

                  <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
                    {section.title} — {section.introNote}
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => onToggleNarrationForScene(firstSegId)}
                      className="min-h-[42px] px-4 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#052E24] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      {isPlayingNarration ? (
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {isPlayingNarration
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
                      className="min-h-[42px] px-4 rounded-xl border border-[#FFFFFF]/20 bg-[#08241C] hover:border-[#5EEAD4] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#5EEAD4]" aria-hidden="true" />
                      <span>
                        {isExpanded
                          ? 'Hide full chapter prose'
                          : `Read full Chapter ${section.number} text (${section.paragraphs.length} paragraphs)`}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </motion.div>

                {/* Chapter-Specific Interactive Documentary Visuals */}
                <div className="space-y-6">
                  {secIdx === 0 && (
                    <>
                      <SdgInteractiveGrid darkSurface compact />
                      <FivePsDiagram darkSurface />
                    </>
                  )}
                  {secIdx === 1 && <SelfLeadershipCircle darkSurface />}
                  {secIdx === 2 && <GemstoneTeamsShowcase darkSurface />}
                  {secIdx === 3 && (
                    <>
                      <LeadershipStoriesSplit darkSurface />
                      <PurposeToImpactFlow darkSurface />
                    </>
                  )}
                </div>

                {/* Expandable Verbatim Chapter Text So Full Article Fidelity Is Always Available Inside Cinematic Mode */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.25 }}
                      className="rounded-3xl border border-[#FFFFFF]/15 bg-[#061C16]/96 p-5 sm:p-8 max-w-3xl space-y-4"
                    >
                      <p className="text-xs font-mono uppercase tracking-wider text-[#5EEAD4]">
                        Complete Chapter {section.number} Text
                      </p>
                      <div className="space-y-4">
                        {section.paragraphs.map((p) => (
                          <p
                            key={p.id}
                            className="text-sm sm:text-base leading-relaxed text-[#E2E8F0]"
                          >
                            {p.text}
                          </p>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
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
          className="relative min-h-[calc(100vh-7.5rem)] snap-start flex items-center justify-center px-5 sm:px-8 py-16 border-t border-[#FFFFFF]/10 bg-[#041510]"
        >
          <div className="max-w-3xl mx-auto text-center space-y-7">
            <p className="font-mono text-xs tracking-[0.2em] uppercase text-[#5EEAD4]">
              Closing Reflection
            </p>
            <h2 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08] text-[#FFFFFF] text-balance">
              {article.closingStatement}
            </h2>
            <p className="text-base sm:text-lg text-[#CBD5E1] max-w-xl mx-auto leading-relaxed">
              Because the future is not built by people who simply wait for change. It is built by people who are willing to lead it.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => scrollToScene(0)}
                className="min-h-[46px] px-5 rounded-xl border border-[#FFFFFF]/22 bg-[#092920] hover:border-[#5EEAD4] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Replay Documentary</span>
              </button>
              <button
                type="button"
                onClick={() => onExitToRead(article.sections.length - 1, 's4-p24')}
                className="min-h-[46px] px-5 rounded-xl bg-[#FFFFFF] text-[#051B15] hover:bg-[#ECFDF5] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>Read Full Article</span>
              </button>
              <Link
                to="/knowledge"
                className="min-h-[46px] px-5 rounded-xl border border-[#34D399]/40 bg-[#0D3D30] hover:border-[#5EEAD4] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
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

      {/* Bottom Cinematic Scene Controls */}
      <footer className="relative z-30 border-t border-[#FFFFFF]/12 bg-[#051B15]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={activeScene <= 0}
            onClick={() => scrollToScene(activeScene - 1)}
            className="min-h-[38px] px-3 rounded-xl border border-[#FFFFFF]/18 disabled:opacity-35 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#5EEAD4] transition-colors whitespace-nowrap"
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
                      : 'text-[#CBD5E1] hover:text-[#FFFFFF] hover:bg-[#FFFFFF]/10'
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
            className="min-h-[38px] px-3 rounded-xl border border-[#FFFFFF]/18 disabled:opacity-35 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#5EEAD4] transition-colors whitespace-nowrap"
          >
            <span className="hidden sm:inline">Next scene</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>
  );
};
