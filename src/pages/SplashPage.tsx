import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Mic,
  MicOff,
  Music2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import careerInternshipImg from '../assets/images/hero_career_internship_1795779548836.jpg';
import homeCampusImg from '../assets/images/home_campus_hero_backdrop_1795782417421.jpg';
import workshopImg from '../assets/images/welcome_students_workshop_1795779547728.jpg';
import { ChristmasSnowfall } from '../components/ChristmasSnowfall.tsx';
import { useSeasonal } from '../context/SeasonalContext.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { christmasMusic } from '../lib/christmasMusic.ts';
import {
  closeIntroAudio,
  isIntroAudioRunning,
  pauseIntroAudio,
  playIntroCue,
  playSignatureIntro,
  resumeIntroAudio,
  unlockIntroAudio,
} from '../lib/introSound.ts';
import {
  isVoiceNarrationSupported,
  pauseVoiceNarration,
  preloadIntroVoices,
  resumeVoiceNarration,
  speakActNarration,
  stopVoiceNarration,
} from '../lib/introVoice.ts';
import { InterestsPage } from './InterestsPage.tsx';

type IntroStage = 0 | 1 | 2 | 3 | 4 | 5;

// 5s cinematic dark forest-green BTC logo assembly -> 38s narrated showcase (total 43s)
const PROLOGUE_DURATION_SEC = 5;
const TOTAL_INTRO_SECONDS = 43;

interface StageConfig {
  stage: IntroStage;
  startSec: number;
  tabLabel: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  voiceLine: string;
}

const STAGES: StageConfig[] = [
  {
    stage: 0,
    startSec: 0,
    tabLabel: '00 · BTC',
    eyebrow: 'BTC Signature',
    title: 'Beyond the Classroom',
    subtitle: 'Discover opportunities. Go further.',
    voiceLine: '',
  },
  {
    stage: 1,
    startSec: 5,
    tabLabel: '01 · Signal',
    eyebrow: 'Act I · The Signal',
    title: 'Every breakthrough begins as a single spark.',
    subtitle: 'Scholarships, internships, and fellowships exist right outside the lecture hall.',
    voiceLine:
      'Every breakthrough starts as a single signal, waiting just beyond your lecture hall.',
  },
  {
    stage: 2,
    startSec: 13,
    tabLabel: '02 · Convergence',
    eyebrow: 'Act II · Coming Together',
    title: 'Scattered notices converge into clarity.',
    subtitle: 'From group chats and campus noticeboards into one structured student hub.',
    voiceLine:
      'Beyond the Classroom gathers scattered campus notices into one clear, verified space.',
  },
  {
    stage: 3,
    startSec: 21,
    tabLabel: '03 · Campus',
    eyebrow: 'Act III · The World Opens',
    title: 'Real access across universities and communities.',
    subtitle: 'Built for undergraduates stepping beyond coursework into real-world experience.',
    voiceLine:
      'Explore real internships, scholarships, and fellowships across universities and global communities.',
  },
  {
    stage: 4,
    startSec: 29,
    tabLabel: '04 · Method',
    eyebrow: 'Act IV · The Method',
    title: 'A clear path from discovery to submission.',
    subtitle: 'Understand eligibility early, track verified deadlines, and apply with confidence.',
    voiceLine:
      'Understand eligibility early, prepare thoughtfully, and apply with genuine confidence.',
  },
  {
    stage: 5,
    startSec: 37,
    tabLabel: '05 · Launch',
    eyebrow: 'Act V · Welcome',
    title: 'Beyond the Classroom',
    subtitle: 'Discover opportunities. Go further.',
    voiceLine: 'Beyond the Classroom. Discover opportunities, and go further.',
  },
];

const RADIAL_SIGNALS = [
  { label: 'Scholarships', angle: -52, distance: 122 },
  { label: 'Internships', angle: 22, distance: 136 },
  { label: 'Fellowships', angle: 128, distance: 132 },
  { label: 'Hackathons', angle: 204, distance: 128 },
];

const METHOD_STEPS = [
  { step: '01', label: 'Discover' },
  { step: '02', label: 'Understand' },
  { step: '03', label: 'Prepare' },
  { step: '04', label: 'Apply' },
  { step: '05', label: 'Grow' },
];

const CAMPUS_GALLERY = [
  {
    src: homeCampusImg,
    title: 'Campus Discovery',
    caption: 'Verified university & global listings',
  },
  {
    src: workshopImg,
    title: 'Skill Workshops',
    caption: 'Collaborative labs & fellowships',
  },
  {
    src: careerInternshipImg,
    title: 'Community & Volunteering',
    caption: 'Events, fellowships & shared impact',
  },
];

function getStageForElapsed(sec: number): IntroStage {
  if (sec < PROLOGUE_DURATION_SEC) return 0;
  if (sec < STAGES[2].startSec) return 1;
  if (sec < STAGES[3].startSec) return 2;
  if (sec < STAGES[4].startSec) return 3;
  if (sec < STAGES[5].startSec) return 4;
  return 5;
}

export const SplashPage: React.FC = () => {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { markIntroSeen } = useAppStorage();
  const {
    config: seasonalConfig,
    christmasMusicEnabled,
    currentChristmasTrack,
    toggleChristmasMusic,
    nextChristmasTrack,
  } = useSeasonal();
  const festiveIntro = seasonalConfig.december_mode_enabled;

  const [elapsedMs, setElapsedMs] = useState(0);
  const [paused, setPaused] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [needsGestureUnlock, setNeedsGestureUnlock] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [replayCycle, setReplayCycle] = useState(0);

  const lastStageSpokenRef = useRef<number>(-1);
  const finishedRef = useRef(false);
  const voiceSupported = isVoiceNarrationSupported();

  const elapsedSec = Math.min(TOTAL_INTRO_SECONDS, elapsedMs / 1000);
  const elapsedSecRef = useRef(elapsedSec);
  elapsedSecRef.current = elapsedSec;
  const currentStage = getStageForElapsed(elapsedSec);
  const stageMeta = STAGES[currentStage];
  const isPrologue = currentStage === 0;
  const curtainOpen = elapsedSec >= PROLOGUE_DURATION_SEC;
  const shouldDuckChristmas = isSpeaking || (currentStage === 0 && elapsedSec < 2.6);

  // Progress bar across Acts 1–5 once the curtains open
  const showcaseElapsed = Math.max(0, elapsedSec - PROLOGUE_DURATION_SEC);
  const showcaseTotal = TOTAL_INTRO_SECONDS - PROLOGUE_DURATION_SEC;
  const showcaseRatio = Math.min(1, showcaseElapsed / showcaseTotal);
  const secondsLeft = Math.max(0, Math.ceil(TOTAL_INTRO_SECONDS - elapsedSec));

  const triggerStageAudioAndVoice = useCallback(
    (stage: IntroStage, allowVoice: boolean, allowSound: boolean, remainingPrologue = PROLOGUE_DURATION_SEC) => {
      if (allowSound) {
        playIntroCue(stage, remainingPrologue, {
          skipAmbientBed: festiveIntro && christmasMusicEnabled,
        });
      }
      const line = STAGES[stage].voiceLine;
      if (stage >= 1 && allowVoice && voiceSupported && line) {
        speakActNarration(stage, line, {
          delayMs: 0,
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
          onBlocked: () => {
            setIsSpeaking(false);
            setNeedsGestureUnlock(true);
          },
        });
      } else {
        setIsSpeaking(false);
      }
    },
    [christmasMusicEnabled, festiveIntro, voiceSupported]
  );

  // Ensure Christmas music stays enabled on SplashPage mount and unducked on unmount
  useEffect(() => {
    christmasMusic.setSuppressedByOtherAudio(false);
    return () => {
      christmasMusic.setDucked(false);
    };
  }, []);

  // Duck Christmas music gracefully only during Stage 0 logo hit or active voice narration
  useEffect(() => {
    christmasMusic.setDucked(shouldDuckChristmas);
  }, [shouldDuckChristmas]);

  // Preload Gemini TTS narration clips & attempt initial AudioContext + Christmas playlist start cleanly on mount
  useEffect(() => {
    let active = true;
    preloadIntroVoices([1, 2, 3, 4, 5]);
    if (festiveIntro && christmasMusicEnabled) {
      void christmasMusic.unlockAndStart();
    }

    const initAudio = async () => {
      if (!soundEnabled && !voiceEnabled) return;
      const userAct = (
        navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }
      ).userActivation;
      if (userAct && !userAct.hasBeenActive) {
        setNeedsGestureUnlock(true);
        return;
      }
      const running = await unlockIntroAudio();
      if (!active) return;
      if (running) {
        setNeedsGestureUnlock(false);
        preloadIntroVoices([1, 2, 3, 4, 5]);
        if (festiveIntro && christmasMusicEnabled) {
          void christmasMusic.unlockAndStart();
        }
        if (lastStageSpokenRef.current !== currentStage) {
          lastStageSpokenRef.current = currentStage;
          triggerStageAudioAndVoice(currentStage, voiceEnabled, soundEnabled, PROLOGUE_DURATION_SEC);
        }
      } else {
        setNeedsGestureUnlock(true);
      }
    };
    void initAudio();

    return () => {
      active = false;
      stopVoiceNarration();
      closeIntroAudio();
    };
    // Run once on mount; stage transitions handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Trigger audio cues and voice narration whenever stage changes
  useEffect(() => {
    if (paused || exiting) return;
    if (!soundEnabled && !voiceEnabled) return;
    if (needsGestureUnlock) return;
    if (lastStageSpokenRef.current === currentStage) return;

    lastStageSpokenRef.current = currentStage;
    const remainingPrologue = Math.max(2.4, PROLOGUE_DURATION_SEC - elapsedSecRef.current);
    triggerStageAudioAndVoice(currentStage, voiceEnabled, soundEnabled, remainingPrologue);
  }, [
    currentStage,
    exiting,
    needsGestureUnlock,
    paused,
    soundEnabled,
    triggerStageAudioAndVoice,
    voiceEnabled,
  ]);

  // Global first-gesture unlock so tapping/clicking anywhere wakes AudioContext, Christmas playlist & voice
  const handleUnlockInteraction = useCallback(() => {
    if (festiveIntro && christmasMusicEnabled) {
      void christmasMusic.unlockAndStart();
    }
    if (!soundEnabled && !voiceEnabled) return;

    void unlockIntroAudio().then((running) => {
      if (!running) return;
      setNeedsGestureUnlock(false);
      preloadIntroVoices([1, 2, 3, 4, 5]);
      lastStageSpokenRef.current = currentStage;

      if (soundEnabled) {
        if (currentStage === 0) {
          const remaining = Math.max(2.4, PROLOGUE_DURATION_SEC - elapsedSec);
          playSignatureIntro(remaining);
        } else {
          playIntroCue(currentStage, PROLOGUE_DURATION_SEC, {
            skipAmbientBed: festiveIntro && christmasMusicEnabled,
          });
        }
      }

      if (currentStage >= 1 && voiceEnabled && voiceSupported && STAGES[currentStage].voiceLine) {
        speakActNarration(currentStage, STAGES[currentStage].voiceLine, {
          delayMs: 0,
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      }
    });
  }, [
    christmasMusicEnabled,
    currentStage,
    elapsedSec,
    festiveIntro,
    soundEnabled,
    voiceEnabled,
    voiceSupported,
  ]);

  useEffect(() => {
    if (!needsGestureUnlock) return undefined;
    const onFirstGesture = (ev: Event) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest('[data-intro-control="true"]')) return;
      handleUnlockInteraction();
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true });
    window.addEventListener('touchstart', onFirstGesture, { once: true, passive: true });
    window.addEventListener('click', onFirstGesture, { once: true });
    window.addEventListener('keydown', onFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('touchstart', onFirstGesture);
      window.removeEventListener('click', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, [handleUnlockInteraction, needsGestureUnlock]);

  const handleEnterPlatform = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    markIntroSeen();
    stopVoiceNarration();
    closeIntroAudio();
    christmasMusic.setSuppressedByOtherAudio(false);
    christmasMusic.unlockAndStart();
    setExiting(true);
    window.setTimeout(() => navigate('/interests', { replace: true }), 420);
  }, [markIntroSeen, navigate]);

  // Escape key lets returning users leave anytime without adding visual clutter to Stage 0
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleEnterPlatform();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleEnterPlatform]);

  // Precision RAF timeline (5s dark-green BTC prologue + 38s narrated showcase)
  useEffect(() => {
    if (paused || exiting) return undefined;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const delta = Math.min(120, now - lastTs);
      lastTs = now;
      setElapsedMs((prev) => Math.min(TOTAL_INTRO_SECONDS * 1000, prev + delta));
      if (!finishedRef.current) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [exiting, paused]);

  // Trigger clean exit transition once timeline reaches TOTAL_INTRO_SECONDS (outside state updater)
  useEffect(() => {
    if (elapsedMs < TOTAL_INTRO_SECONDS * 1000 || finishedRef.current) return undefined;
    finishedRef.current = true;
    markIntroSeen();
    stopVoiceNarration();
    closeIntroAudio();
    christmasMusic.setSuppressedByOtherAudio(false);
    christmasMusic.unlockAndStart();
    setExiting(true);
    const timer = window.setTimeout(() => navigate('/interests', { replace: true }), 650);
    return () => window.clearTimeout(timer);
  }, [elapsedMs, markIntroSeen, navigate]);

  // Lock body scroll while intro curtain is active
  useEffect(() => {
    if (!exiting) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
    document.body.style.overflow = '';
    return undefined;
  }, [exiting]);

  const handleTogglePause = () => {
    setPaused((prev) => {
      const nextPaused = !prev;
      if (nextPaused) {
        pauseIntroAudio();
        pauseVoiceNarration();
        setIsSpeaking(false);
      } else {
        void unlockIntroAudio().then((ok) => {
          if (ok) {
            setNeedsGestureUnlock(false);
            if (lastStageSpokenRef.current !== currentStage) {
              lastStageSpokenRef.current = currentStage;
              triggerStageAudioAndVoice(
                currentStage,
                voiceEnabled,
                soundEnabled,
                Math.max(2.4, PROLOGUE_DURATION_SEC - elapsedSec)
              );
            } else {
              resumeIntroAudio();
              resumeVoiceNarration();
            }
          }
        });
      }
      return nextPaused;
    });
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      void unlockIntroAudio().then((ok) => {
        setNeedsGestureUnlock(!ok);
        if (ok) {
          playIntroCue(currentStage, Math.max(4, PROLOGUE_DURATION_SEC - elapsedSec), {
            skipAmbientBed: festiveIntro && christmasMusicEnabled,
          });
        }
      });
    } else {
      closeIntroAudio();
      if (!voiceEnabled) {
        setNeedsGestureUnlock(false);
      }
    }
  };

  const handleToggleVoice = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    if (next) {
      void unlockIntroAudio().then((ok) => {
        setNeedsGestureUnlock(!ok);
        lastStageSpokenRef.current = currentStage;
        if (currentStage >= 1 && STAGES[currentStage].voiceLine) {
          speakActNarration(currentStage, STAGES[currentStage].voiceLine, {
            delayMs: 40,
            onStart: () => setIsSpeaking(true),
            onEnd: () => setIsSpeaking(false),
          });
        }
      });
    } else {
      stopVoiceNarration();
      setIsSpeaking(false);
    }
  };

  const handleJumpToStage = (stage: IntroStage) => {
    const target = STAGES[stage];
    if (stage === 0) {
      setReplayCycle((c) => c + 1);
    }
    setElapsedMs(target.startSec * 1000);
    setPaused(false);
    lastStageSpokenRef.current = stage;

    void unlockIntroAudio().then((ok) => {
      if (ok || isIntroAudioRunning()) {
        setNeedsGestureUnlock(false);
        if (soundEnabled) {
          playIntroCue(stage, PROLOGUE_DURATION_SEC, {
            skipAmbientBed: festiveIntro && christmasMusicEnabled,
          });
        }
      }
      if (stage >= 1 && voiceEnabled && voiceSupported && STAGES[stage].voiceLine) {
        speakActNarration(stage, STAGES[stage].voiceLine, {
          delayMs: 60,
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      } else {
        stopVoiceNarration();
        setIsSpeaking(false);
      }
    });
  };

  const handleReplayFromStart = () => {
    finishedRef.current = false;
    setPaused(false);
    setReplayCycle((c) => c + 1);
    setElapsedMs(0);
    lastStageSpokenRef.current = 0;
    stopVoiceNarration();
    setIsSpeaking(false);

    if (soundEnabled) {
      void unlockIntroAudio().then((ok) => {
        if (ok) {
          setNeedsGestureUnlock(false);
          playSignatureIntro(PROLOGUE_DURATION_SEC);
        }
      });
    }
  };

  // Smooth Method step progression across Act IV
  const act4Duration = STAGES[5].startSec - STAGES[4].startSec;
  const activeMethodIdx =
    currentStage === 4
      ? Math.min(4, Math.floor(((elapsedSec - STAGES[4].startSec) / act4Duration) * 5))
      : 4;

  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-[#FFFFFF]">
      {/* InterestsPage mounted underneath for seamless onboarding dissolve (no CSS transform so fixed bars keep viewport coordinates) */}
      <div
        aria-hidden={!exiting}
        className={`transition-opacity duration-500 ${exiting ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      >
        <InterestsPage />
      </div>

      <AnimatePresence>
        {!exiting && (
          <motion.div
            key="btc-cinematic-intro"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, y: -14, scale: 1.015 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 pt-safe pb-safe flex flex-col justify-between overflow-hidden bg-[#FAFBFD] text-[#18181B]"
          >
            {/* ============================================================== */}
            {/* LIGHT EDITORIAL WINTER WONDERLAND STAGE (Acts I–V)             */}
            {/* ============================================================== */}

            {/* Winter Wonderland aurora wash + frosted architectural sky grid */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background: festiveIntro
                  ? 'linear-gradient(180deg, #EAF4F2 0%, #F7FAF9 46%, #FFFDF8 100%)'
                  : '#FAFBFD',
                backgroundImage: festiveIntro
                  ? 'radial-gradient(circle at 14% 16%, rgba(15, 118, 110, 0.14) 0%, transparent 45%), radial-gradient(circle at 86% 18%, rgba(220, 38, 38, 0.09) 0%, transparent 40%), radial-gradient(circle at 52% 86%, rgba(201, 162, 77, 0.13) 0%, transparent 48%), linear-gradient(to right, rgba(15,118,110,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,118,110,0.04) 1px, transparent 1px)'
                  : 'radial-gradient(circle at 18% 18%, rgba(15, 118, 110, 0.08) 0%, transparent 44%), radial-gradient(circle at 84% 22%, rgba(255, 107, 74, 0.08) 0%, transparent 42%), radial-gradient(circle at 50% 88%, rgba(124, 106, 242, 0.08) 0%, transparent 48%), linear-gradient(to right, rgba(24,24,27,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(24,24,27,0.035) 1px, transparent 1px)',
                backgroundSize: '100% 100%, 100% 100%, 100% 100%, 64px 64px, 64px 64px',
              }}
            />

            {/* Festive Pine & Holly Top Frost Garland Ribbon */}
            {festiveIntro && !isPrologue && (
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1.5 z-30 bg-gradient-to-r from-[#0E2F23] via-[#DC2626] via-50% to-[#C9A24D] pointer-events-none"
              />
            )}

            {/* Falling White Snow + Floating Seasonal Christmas Perimeter Motifs (Acts I–V) */}
            {festiveIntro && !isPrologue && (
              <ChristmasSnowfall
                variant="winter-wonderland"
                forceShow
                className="absolute inset-0 z-10 pointer-events-none"
              />
            )}

            {/* Acts III–V Sunlit Campus Photography Veil */}
            <motion.div
              aria-hidden="true"
              animate={{
                opacity: currentStage >= 3 ? (currentStage === 5 ? 0.22 : 0.3) : 0,
                scale: currentStage >= 3 && !shouldReduceMotion ? 1.02 : 1.06,
              }}
              transition={{ duration: 1.3, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 pointer-events-none"
            >
              <img
                src={currentStage === 3 ? homeCampusImg : workshopImg}
                alt=""
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#FAFBFD]/90 via-[#FAFBFD]/74 to-[#FAFBFD]/94" />
            </motion.div>

            {/* Top Controls Bar — Shown ONLY after the 5s dark-green prologue opens */}
            {!isPrologue && (
              <motion.header
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-30 max-w-7xl w-full mx-auto px-5 sm:px-8 pt-4 sm:pt-6 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0 text-[#18181B]">
                  <span className="font-display text-sm font-semibold tracking-tight whitespace-nowrap">
                    <span className="sm:hidden">BTC</span>
                    <span className="hidden sm:inline">Beyond the Classroom</span>
                  </span>
                  <span className="hidden sm:inline font-mono tabular-nums text-xs text-[#52525B]">
                    {String(Math.floor(showcaseElapsed)).padStart(2, '0')}s / {showcaseTotal}s
                  </span>

                  {/* Live Voice Equalizer (strictly real speaking state) */}
                  {isSpeaking && (
                    <span aria-hidden="true" className="inline-flex items-end gap-0.5 h-3.5 px-1">
                      {[0.65, 1, 0.45].map((h, i) => (
                        <motion.span
                          key={i}
                          animate={
                            !shouldReduceMotion
                              ? { scaleY: [0.35, h, 0.4] }
                              : { scaleY: h }
                          }
                          transition={{
                            duration: 0.55,
                            repeat: Infinity,
                            delay: i * 0.12,
                            ease: 'easeInOut',
                          }}
                          className="w-0.5 h-full origin-bottom rounded-full bg-[#0F766E]"
                        />
                      ))}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {festiveIntro && (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        data-intro-control="true"
                        onClick={toggleChristmasMusic}
                        aria-pressed={christmasMusicEnabled}
                        aria-label={christmasMusicEnabled ? 'Mute app Christmas beat' : 'Enable app Christmas beat'}
                        title={
                          christmasMusicEnabled
                            ? `Now playing: ${currentChristmasTrack.title} (${currentChristmasTrack.vibe})`
                            : 'App Christmas music muted'
                        }
                        className="min-h-[42px] px-3 rounded-xl border border-[#C9A24D]/55 bg-[#FFFDF8]/92 text-[#0E2F23] hover:border-[#0F766E] text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Music2
                          className={`w-3.5 h-3.5 ${christmasMusicEnabled ? 'text-[#DC2626]' : 'opacity-50'}`}
                          aria-hidden="true"
                        />
                        <span className="hidden lg:inline max-w-[135px] truncate">
                          {christmasMusicEnabled ? currentChristmasTrack.title : 'Beat Off'}
                        </span>
                      </button>
                      {christmasMusicEnabled && (
                        <button
                          type="button"
                          data-intro-control="true"
                          onClick={nextChristmasTrack}
                          aria-label="Next Christmas song"
                          title={`Skip to next song (${currentChristmasTrack.index + 1}/${currentChristmasTrack.total})`}
                          className="min-h-[42px] min-w-[38px] px-2 rounded-xl border border-[#C9A24D]/55 bg-[#FFFDF8]/92 text-[#0E2F23] hover:border-[#0F766E] inline-flex items-center justify-center transition-colors shrink-0"
                        >
                          <SkipForward className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}

                  {voiceSupported && (
                    <button
                      type="button"
                      data-intro-control="true"
                      onClick={handleToggleVoice}
                      aria-pressed={voiceEnabled}
                      aria-label={voiceEnabled ? 'Mute voice narration' : 'Enable voice narration'}
                      className="min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF]/92 text-[#18181B] hover:border-[#0F766E] text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      {voiceEnabled ? (
                        <Mic className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                      ) : (
                        <MicOff className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
                      )}
                      <span className="hidden md:inline">{voiceEnabled ? 'Voice on' : 'Voice off'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-intro-control="true"
                    onClick={handleToggleSound}
                    aria-pressed={soundEnabled}
                    aria-label={soundEnabled ? 'Mute intro audio' : 'Enable intro audio'}
                    className="min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF]/92 text-[#18181B] hover:border-[#0F766E] text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {soundEnabled ? (
                      <Volume2 className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                    ) : (
                      <VolumeX className="w-4 h-4 opacity-60" aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">{soundEnabled ? 'Sound on' : 'Muted'}</span>
                  </button>

                  <button
                    type="button"
                    data-intro-control="true"
                    onClick={handleTogglePause}
                    aria-label={paused ? 'Resume intro' : 'Pause intro'}
                    className="min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF]/92 text-[#18181B] hover:border-[#0F766E] text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {paused ? (
                      <Play className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                    ) : (
                      <Pause className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
                    )}
                    <span className="hidden lg:inline">{paused ? 'Resume' : 'Pause'}</span>
                  </button>

                  <button
                    type="button"
                    data-intro-control="true"
                    onClick={handleEnterPlatform}
                    className="min-h-[42px] px-4 rounded-xl bg-[#18181B] text-[#FFFFFF] hover:bg-[#0F766E] text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm"
                  >
                    <span>Skip intro</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </motion.header>
            )}

            {/* Center Editorial Choreography Stage (Acts 1–5) */}
            <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 sm:px-8 text-center max-w-5xl mx-auto w-full py-2">
              {!isPrologue && (
                <>
                  {/* Browser Audio Unlock Cue (Acts 1–5 only if browser still suspended audio) */}
                  <AnimatePresence>
                    {needsGestureUnlock && (soundEnabled || voiceEnabled) && (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        className="mb-3"
                      >
                        <button
                          type="button"
                          data-intro-control="true"
                          onClick={handleUnlockInteraction}
                          className="min-h-[40px] px-4 py-1.5 rounded-xl border border-[#0F766E]/35 bg-[#FFFFFF]/95 text-[#0F766E] hover:bg-[#F0FDFA] text-xs font-semibold inline-flex items-center gap-2 shadow-sm transition-colors"
                        >
                          <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Tap to enable intro voice &amp; sound</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="w-full flex items-center justify-center min-h-[180px] sm:min-h-[235px]">
                    {/* ACT I & II: Precision Geometric Signal & Crest Formation */}
                    {(currentStage === 1 || currentStage === 2) && (
                      <div className="relative w-full max-w-[460px] h-[195px] sm:h-[235px] flex items-center justify-center">
                        <motion.div
                          aria-hidden="true"
                          animate={
                            shouldReduceMotion
                              ? { opacity: 0.35 }
                              : { scale: [0.92, 1.08, 0.94], opacity: [0.22, 0.48, 0.22] }
                          }
                          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                          className="absolute w-44 h-44 sm:w-56 sm:h-56 rounded-full border border-[#0F766E]/30"
                        />
                        <motion.div
                          aria-hidden="true"
                          animate={
                            shouldReduceMotion
                              ? { opacity: 0.2 }
                              : { scale: [1.06, 0.92, 1.06], opacity: [0.18, 0.36, 0.18] }
                          }
                          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                          className="absolute w-64 h-64 sm:w-76 sm:h-76 rounded-full border border-[#FF6B4A]/25"
                        />

                        <div
                          aria-hidden="true"
                          className="absolute inset-x-8 h-px bg-gradient-to-r from-transparent via-[#CBD5E1] to-transparent"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-y-4 w-px bg-gradient-to-b from-transparent via-[#CBD5E1] to-transparent"
                        />

                        {currentStage === 1 &&
                          RADIAL_SIGNALS.map((sig, idx) => {
                            const rad = (sig.angle * Math.PI) / 180;
                            const x = Math.cos(rad) * sig.distance;
                            const y = Math.sin(rad) * (sig.distance * 0.56);
                            return (
                              <motion.span
                                key={sig.label}
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1, x, y }}
                                transition={{
                                  duration: 0.85,
                                  delay: idx * 0.12,
                                  ease: [0.16, 1, 0.3, 1],
                                }}
                                className="absolute text-xs sm:text-sm font-semibold tracking-tight text-[#18181B] bg-[#FAFBFD]/90 px-2 py-0.5 border-b border-[#0F766E]/45 whitespace-nowrap"
                              >
                                {sig.label}
                              </motion.span>
                            );
                          })}

                        {currentStage === 1 ? (
                          <motion.div
                            initial={{ scale: 0.6, opacity: 0 }}
                            animate={{ scale: [0.95, 1.15, 1], opacity: 1 }}
                            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
                            className="relative w-11 h-11 rounded-2xl bg-[#FF6B4A] text-[#FFFFFF] flex items-center justify-center shadow-[0_12px_32px_rgba(255,107,74,0.38)]"
                          >
                            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
                              <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z" />
                            </svg>
                          </motion.div>
                        ) : (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.78 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                            className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-[#FFFFFF]/95 backdrop-blur-md border border-[#C9A24D]/45 shadow-md flex items-center justify-center"
                          >
                            <svg
                              viewBox="0 0 64 64"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                              className="w-20 h-20 overflow-visible"
                              role="img"
                              aria-label="Beyond the Classroom crest"
                            >
                              <motion.path
                                d="M30 20L8 31L30 42L52 31L30 20Z"
                                stroke="#18181B"
                                fill="#0F766E"
                                strokeWidth="2.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                initial={{ pathLength: 0 }}
                                animate={{ pathLength: 1 }}
                                transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                              />
                              <motion.path
                                d="M17 36V47.5C17 51.2 22.8 54.5 30 54.5C37.2 54.5 43 51.2 43 47.5V36"
                                stroke="#18181B"
                                strokeWidth="2.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                initial={{ pathLength: 0 }}
                                animate={{ pathLength: 1 }}
                                transition={{ duration: 0.9, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
                              />
                              <path d="M48 33.5V46.5" stroke="#C9A24D" strokeWidth="2.6" strokeLinecap="round" />
                              <circle cx="48" cy="49" r="2.3" fill="#FF6B4A" />
                              {festiveIntro ? (
                                <motion.g
                                  initial={shouldReduceMotion ? false : { y: -14, opacity: 0, rotate: -10 }}
                                  animate={{ y: 0, opacity: 1, rotate: 0 }}
                                  transition={{ duration: 0.55, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
                                >
                                  <path
                                    d="M19 21C21 9.5 31 4.5 41 9.5C44.5 11.3 46 15 44.5 19L19 21Z"
                                    fill="#DC2626"
                                    stroke="#18181B"
                                    strokeWidth="2.2"
                                    strokeLinejoin="round"
                                  />
                                  <rect x="16.5" y="18.5" width="25" height="6" rx="3" fill="#FBF6EE" stroke="#18181B" strokeWidth="2.2" />
                                  <circle cx="45.5" cy="17" r="3.8" fill="#FBF6EE" stroke="#18181B" strokeWidth="2" />
                                </motion.g>
                              ) : (
                                <path
                                  d="M50 7L51.8 11.7L56.5 13.5L51.8 15.3L50 20L48.2 15.3L43.5 13.5L48.2 11.7L50 7Z"
                                  fill="#FF6B4A"
                                />
                              )}
                            </svg>
                          </motion.div>
                        )}
                      </div>
                    )}

                    {/* ACT III: Spacious 3-Frame Editorial Campus Triptych */}
                    {currentStage === 3 && (
                      <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                        className="grid grid-cols-3 gap-2.5 sm:gap-4 w-full max-w-3xl"
                      >
                        {CAMPUS_GALLERY.map((card, idx) => (
                          <motion.figure
                            key={card.title}
                            initial={{ opacity: 0, y: 14 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5, delay: idx * 0.12 }}
                            className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-sm aspect-[4/3] sm:aspect-[16/11]"
                          >
                            <img
                              src={card.src}
                              alt={card.title}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/85 via-[#09090B]/20 to-transparent" />
                            <figcaption className="absolute inset-x-0 bottom-0 p-2 sm:p-3 text-left text-[#FFFFFF]">
                              <p className="text-[11px] sm:text-xs font-semibold leading-tight">
                                {card.title}
                              </p>
                              <p className="hidden sm:block text-[11px] text-[#E4E4E7] truncate mt-0.5">
                                {card.caption}
                              </p>
                            </figcaption>
                          </motion.figure>
                        ))}
                      </motion.div>
                    )}

                    {/* ACT IV: Connected 5-Milestone Horizontal Journey Beam */}
                    {currentStage === 4 && (
                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5 }}
                        className="w-full max-w-3xl px-2"
                      >
                        <div className="relative flex items-center justify-between gap-2 sm:gap-4">
                          <div
                            aria-hidden="true"
                            className="absolute left-6 right-6 top-5 h-0.5 bg-[#E2E8F0]"
                          />
                          <div
                            aria-hidden="true"
                            className="absolute left-6 right-6 top-5 h-0.5 bg-[#0F766E] origin-left transition-transform duration-500"
                            style={{ transform: `scaleX(${activeMethodIdx / 4})` }}
                          />

                          {METHOD_STEPS.map((item, idx) => {
                            const reached = idx <= activeMethodIdx;
                            const isCurrent = idx === activeMethodIdx;
                            return (
                              <div
                                key={item.label}
                                className="relative z-10 flex flex-col items-center gap-2 min-w-0 flex-1"
                              >
                                <motion.div
                                  animate={{ scale: isCurrent ? 1.12 : 1 }}
                                  transition={{ duration: 0.25 }}
                                  className={`w-10 h-10 rounded-xl border font-mono text-xs font-semibold flex items-center justify-center transition-colors ${
                                    isCurrent
                                      ? 'bg-[#0F766E] border-[#0F766E] text-[#FFFFFF] shadow-sm'
                                      : reached
                                        ? 'bg-[#ECFDF5] border-[#0F766E]/40 text-[#0F766E]'
                                        : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#71717A]'
                                  }`}
                                >
                                  {item.step}
                                </motion.div>
                                <span
                                  className={`text-xs sm:text-sm font-semibold tracking-tight transition-colors ${
                                    isCurrent
                                      ? 'text-[#0F766E]'
                                      : reached
                                        ? 'text-[#18181B]'
                                        : 'text-[#71717A]'
                                  }`}
                                >
                                  {item.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}

                    {/* ACT V: Final Welcome Lockup */}
                    {currentStage === 5 && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                        className="flex flex-col items-center gap-4"
                      >
                        <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-[#0B2D24] text-[#FFFFFF] shadow-lg flex flex-col items-center justify-center border border-[#C9A24D]/45">
                          <svg
                            viewBox="0 0 64 64"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            className="w-16 h-16 overflow-visible"
                            aria-hidden="true"
                          >
                            <path
                              d="M30 20L8 31L30 42L52 31L30 20Z"
                              stroke="#ECFDF5"
                              fill="#0F766E"
                              strokeWidth="2.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M17 36V47.5C17 51.2 22.8 54.5 30 54.5C37.2 54.5 43 51.2 43 47.5V36"
                              stroke="#ECFDF5"
                              strokeWidth="2.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M48 33.5V46.5"
                              stroke="#C9A24D"
                              strokeWidth="2.6"
                              strokeLinecap="round"
                            />
                            <circle cx="48" cy="49" r="2.3" fill="#FF6B4A" />
                            {festiveIntro ? (
                              <g>
                                <path
                                  d="M19 21C21 9.5 31 4.5 41 9.5C44.5 11.3 46 15 44.5 19L19 21Z"
                                  fill="#DC2626"
                                  stroke="#ECFDF5"
                                  strokeWidth="2.1"
                                  strokeLinejoin="round"
                                />
                                <rect x="16.5" y="18.5" width="25" height="6" rx="3" fill="#FBF6EE" stroke="#ECFDF5" strokeWidth="2.1" />
                                <circle cx="45.5" cy="17" r="3.8" fill="#FBF6EE" stroke="#ECFDF5" strokeWidth="1.9" />
                              </g>
                            ) : (
                              <path
                                d="M50 7L51.8 11.7L56.5 13.5L51.8 15.3L50 20L48.2 15.3L43.5 13.5L48.2 11.7L50 7Z"
                                fill="#FF6B4A"
                              />
                            )}
                          </svg>
                        </div>
                      </motion.div>
                    )}
                  </div>

                  {/* Editorial Headline & Subheadline for Acts 1–5 */}
                  <AnimatePresence mode="popLayout">
                    <motion.div
                      key={stageMeta.stage}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8, transition: { duration: 0.18 } }}
                      transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                      className="mt-4 sm:mt-6 space-y-2.5 max-w-2xl"
                    >
                      <p className="text-xs font-semibold tracking-wide text-[#0F766E]">
                        {stageMeta.eyebrow}
                      </p>
                      <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#18181B] text-balance leading-[1.08]">
                        {stageMeta.title}
                      </h1>
                      <p className="text-sm sm:text-base text-[#52525B] max-w-xl mx-auto leading-relaxed">
                        {stageMeta.subtitle}
                      </p>
                    </motion.div>
                  </AnimatePresence>

                  {/* Act V Single Primary CTA + Replay */}
                  {currentStage === 5 && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35 }}
                      className="mt-6 flex flex-wrap items-center justify-center gap-3"
                    >
                      <button
                        type="button"
                        data-intro-control="true"
                        onClick={handleEnterPlatform}
                        className="min-h-[48px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 shadow-md transition-colors whitespace-nowrap"
                      >
                        <span>Enter Beyond the Classroom</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        data-intro-control="true"
                        onClick={handleReplayFromStart}
                        className="min-h-[48px] px-4 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#18181B] text-[#18181B] text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="w-4 h-4" aria-hidden="true" />
                        <span>Replay intro</span>
                      </button>
                    </motion.div>
                  )}
                </>
              )}
            </main>

            {/* Bottom Controls — Shown ONLY after the 5s dark-green prologue opens */}
            {!isPrologue && (
              <motion.footer
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-30 max-w-7xl w-full mx-auto px-5 sm:px-8 pb-5 sm:pb-6 space-y-3"
              >
                {voiceEnabled && stageMeta.voiceLine && (
                  <div className="flex justify-center">
                    <p
                      aria-live="polite"
                      className="text-xs sm:text-sm text-[#52525B] bg-[#FFFFFF]/88 border border-[#E2E8F0] rounded-xl px-4 py-1.5 max-w-2xl text-center truncate sm:whitespace-normal"
                    >
                      <span className="font-semibold text-[#0F766E] mr-1.5">Voice:</span>
                      <span>&ldquo;{stageMeta.voiceLine}&rdquo;</span>
                    </p>
                  </div>
                )}

                <div className="h-1 w-full rounded-full overflow-hidden bg-[#E2E8F0]">
                  <div
                    className="h-full w-full rounded-full origin-left transition-transform duration-100 bg-gradient-to-r from-[#0F766E] via-[#7C6AF2] to-[#FF6B4A]"
                    style={{ transform: `scaleX(${showcaseRatio})` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1 overflow-x-auto no-scrollbar">
                    {STAGES.map((item) => {
                      const selected = item.stage === currentStage;
                      return (
                        <button
                          key={item.stage}
                          type="button"
                          data-intro-control="true"
                          onClick={() => handleJumpToStage(item.stage)}
                          className={`min-h-[36px] px-2.5 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors ${
                            selected
                              ? 'bg-[#18181B] text-[#FFFFFF]'
                              : 'text-[#52525B] hover:text-[#18181B] hover:bg-[#FFFFFF]'
                          }`}
                        >
                          {item.tabLabel}
                        </button>
                      );
                    })}
                  </div>

                  <span className="font-mono tabular-nums whitespace-nowrap text-[#52525B]">
                    Opening platform in {secondsLeft}s
                  </span>
                </div>
              </motion.footer>
            )}

            {/* ============================================================== */}
            {/* FIRST 5 SECONDS (0.0s–5.0s): DARK FOREST-GREEN CINEMATIC INTRO */}
            {/* 1. Green backdrop  2. Scattered logo parts fly from L/R/T/B   */}
            {/* 3. "Beyond the Classroom" appears  4. Signature BTC beat cues */}
            {/* ============================================================== */}
            <div
              aria-hidden={curtainOpen}
              onClick={() => {
                if (needsGestureUnlock && isPrologue) {
                  handleUnlockInteraction();
                }
              }}
              className={`fixed inset-0 z-20 flex overflow-hidden ${
                curtainOpen ? 'pointer-events-none' : 'pointer-events-auto'
              }`}
            >
              {/* Left Dark Forest-Green Curtain Wing */}
              <motion.div
                initial={{ x: '0%' }}
                animate={{ x: curtainOpen ? '-102%' : '0%' }}
                transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                className={`w-1/2 h-full bg-[#06231B] relative ${
                  curtainOpen ? 'border-r border-[#34D399]/20' : ''
                }`}
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 100% 50%, rgba(15, 118, 92, 0.34) 0%, rgba(6, 35, 27, 1) 72%)',
                }}
              />
              {/* Right Dark Forest-Green Curtain Wing */}
              <motion.div
                initial={{ x: '0%' }}
                animate={{ x: curtainOpen ? '102%' : '0%' }}
                transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                className={`w-1/2 h-full bg-[#06231B] relative ${
                  curtainOpen ? 'border-l border-[#34D399]/20' : ''
                }`}
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 0% 50%, rgba(15, 118, 92, 0.34) 0%, rgba(6, 35, 27, 1) 72%)',
                }}
              />

              {/* Drifting Winter Snow & Gold Stardust across Dark Forest-Green Stage 0 Curtain */}
              {festiveIntro && !curtainOpen && (
                <ChristmasSnowfall
                  variant="curtain"
                  forceShow
                  className="absolute inset-0 z-10 pointer-events-none"
                />
              )}

              {/* Subtle geometric architectural calibration lines behind Stage 0 */}
              <div
                aria-hidden="true"
                className={`absolute inset-0 pointer-events-none transition-opacity duration-500 ${
                  curtainOpen ? 'opacity-0' : 'opacity-30'
                }`}
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(52,211,153,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(52,211,153,0.08) 1px, transparent 1px)',
                  backgroundSize: '72px 72px',
                  maskImage: 'radial-gradient(circle at center, black 25%, transparent 72%)',
                }}
              />

              {/* Centered 7-Piece Scattered-to-Assembled BTC Emblem + Studio Title Reveal (0s–5s) */}
              <motion.div
                key={`stage0-assembly-${replayCycle}`}
                initial={{ opacity: 1 }}
                animate={
                  curtainOpen
                    ? { opacity: 0, scale: 1.08 }
                    : { opacity: 1, scale: 1 }
                }
                transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center pointer-events-none"
              >
                <div className="relative flex flex-col items-center gap-7">
                  {/* Subtle precision calibration rings expanding softly during assembly */}
                  <motion.div
                    aria-hidden="true"
                    initial={shouldReduceMotion ? { opacity: 0.3 } : { scale: 0.5, opacity: 0 }}
                    animate={
                      shouldReduceMotion
                        ? { opacity: 0.35 }
                        : { scale: [0.5, 1.08, 1], opacity: [0, 0.5, 0.25] }
                    }
                    transition={{ duration: 2.1, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
                    className="w-56 h-56 sm:w-64 sm:h-64 rounded-full border border-[#34D399]/24 absolute -top-12 sm:-top-14"
                  />
                  <motion.div
                    aria-hidden="true"
                    initial={shouldReduceMotion ? { opacity: 0.2 } : { scale: 1.55, opacity: 0 }}
                    animate={
                      shouldReduceMotion
                        ? { opacity: 0.2 }
                        : { scale: [1.55, 1], opacity: [0, 0.32] }
                    }
                    transition={{ duration: 1.85, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="w-40 h-40 rounded-full border border-dashed border-[#A7F3D0]/28 absolute -top-4"
                  />

                  {/* Dual Lock-On Shockwave Rings pulsing cleanly at 2.12s when all 7 pieces unite */}
                  <motion.div
                    aria-hidden="true"
                    initial={{ scale: 0.72, opacity: 0 }}
                    animate={
                      shouldReduceMotion
                        ? { opacity: 0.25 }
                        : { scale: [0.78, 1.95], opacity: [0, 0.75, 0] }
                    }
                    transition={{
                      duration: 1.05,
                      delay: 2.12,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="w-36 h-36 rounded-full border-2 border-[#34D399]/75 absolute -top-2"
                  />
                  <motion.div
                    aria-hidden="true"
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={
                      shouldReduceMotion
                        ? { opacity: 0 }
                        : { scale: [0.85, 2.35], opacity: [0, 0.5, 0] }
                    }
                    transition={{
                      duration: 1.2,
                      delay: 2.22,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="w-36 h-36 rounded-full border border-[#FF6B4A]/60 absolute -top-2"
                  />

                  {/* Scattered Multi-Piece Crest Stage:
                      0.2s–0.85s: All 7 pieces materialize visibly in a scattered constellation
                      0.85s–2.12s: Magnetic glide from corners/edges into unified BTC crest */}
                  <motion.div
                    animate={
                      shouldReduceMotion
                        ? undefined
                        : { scale: [1, 1.08, 1] }
                    }
                    transition={{ duration: 0.4, delay: 2.12, ease: [0.16, 1, 0.3, 1] }}
                    className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center"
                  >
                    {/* Piece 1 (FROM LEFT): Emerald Glass Crest Frame */}
                    <motion.div
                      initial={
                        shouldReduceMotion
                          ? { opacity: 1 }
                          : { x: -118, y: 14, opacity: 0, rotate: -20, scale: 0.78 }
                      }
                      animate={
                        shouldReduceMotion
                          ? { x: 0, y: 0, opacity: 1, rotate: 0, scale: 1 }
                          : {
                              x: [-118, -108, 0],
                              y: [14, 10, 0],
                              opacity: [0, 1, 1],
                              rotate: [-20, -14, 0],
                              scale: [0.78, 0.9, 1],
                            }
                      }
                      transition={{
                        duration: 1.85,
                        delay: 0.18,
                        times: [0, 0.32, 1],
                        ease: [0.42, 0, 0.2, 1],
                      }}
                      className="absolute inset-0 rounded-[28px] bg-[#0B3429] border border-[#34D399]/50 shadow-[0_28px_72px_rgba(0,0,0,0.55)] overflow-hidden"
                    >
                      {/* Inner architectural hairline ring */}
                      <div className="absolute inset-2 rounded-[20px] border border-[#A7F3D0]/18 pointer-events-none" />
                      {/* Cinema metallic glint sweep right after assembly locks */}
                      {!shouldReduceMotion && (
                        <motion.div
                          initial={{ x: '-140%', opacity: 0 }}
                          animate={{ x: '430%', opacity: [0, 0.95, 0.95, 0] }}
                          transition={{
                            duration: 0.9,
                            delay: 2.18,
                            ease: 'easeInOut',
                          }}
                          className="absolute inset-y-0 w-11 bg-gradient-to-r from-transparent via-[#FFFFFF]/35 to-transparent skew-x-[-20deg]"
                        />
                      )}
                    </motion.div>

                    {/* Pieces 2–7: Disconnected geometric logo pieces appearing visibly, then converging */}
                    <svg
                      viewBox="0 0 64 64"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="relative z-10 w-22 h-22 sm:w-24 sm:h-24 overflow-visible"
                      role="img"
                      aria-label="BTC logo"
                    >
                      {/* Piece 2 (TOP-LEFT CONSTELLATION): Mortarboard Left Crown Facet */}
                      <motion.path
                        d="M30 14L8 25L30 36V14Z"
                        fill="#10B981"
                        fillOpacity="0.48"
                        stroke="#ECFDF5"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={
                          shouldReduceMotion
                            ? { opacity: 1 }
                            : { x: -108, y: -128, opacity: 0, rotate: -32, scale: 0.8 }
                        }
                        animate={
                          shouldReduceMotion
                            ? { x: 0, y: 0, opacity: 1, rotate: 0, scale: 1 }
                            : {
                                x: [-108, -96, 0],
                                y: [-128, -114, 0],
                                opacity: [0, 1, 1],
                                rotate: [-32, -24, 0],
                                scale: [0.8, 1.04, 1],
                              }
                        }
                        transition={{
                          duration: 1.75,
                          delay: 0.28,
                          times: [0, 0.3, 1],
                          ease: [0.42, 0, 0.2, 1],
                        }}
                      />

                      {/* Piece 3 (TOP-RIGHT CONSTELLATION): Mortarboard Right Crown Facet */}
                      <motion.path
                        d="M30 14L52 25L30 36V14Z"
                        fill="#34D399"
                        fillOpacity="0.32"
                        stroke="#ECFDF5"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={
                          shouldReduceMotion
                            ? { opacity: 1 }
                            : { x: 108, y: -128, opacity: 0, rotate: 32, scale: 0.8 }
                        }
                        animate={
                          shouldReduceMotion
                            ? { x: 0, y: 0, opacity: 1, rotate: 0, scale: 1 }
                            : {
                                x: [108, 96, 0],
                                y: [-128, -114, 0],
                                opacity: [0, 1, 1],
                                rotate: [32, 24, 0],
                                scale: [0.8, 1.04, 1],
                              }
                        }
                        transition={{
                          duration: 1.75,
                          delay: 0.34,
                          times: [0, 0.3, 1],
                          ease: [0.42, 0, 0.2, 1],
                        }}
                      />

                      {/* Piece 4 (BOTTOM CONSTELLATION): Scholar Shield Base */}
                      <motion.path
                        d="M17 30V41.5C17 45.2 22.8 48.5 30 48.5C37.2 48.5 43 45.2 43 41.5V30"
                        stroke="#ECFDF5"
                        strokeWidth="2.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={
                          shouldReduceMotion
                            ? { opacity: 1 }
                            : { y: 148, opacity: 0, scale: 0.78 }
                        }
                        animate={
                          shouldReduceMotion
                            ? { y: 0, opacity: 1, scale: 1 }
                            : {
                                y: [148, 132, 0],
                                opacity: [0, 1, 1],
                                scale: [0.78, 1.02, 1],
                              }
                        }
                        transition={{
                          duration: 1.7,
                          delay: 0.42,
                          times: [0, 0.32, 1],
                          ease: [0.42, 0, 0.2, 1],
                        }}
                      />

                      {/* Piece 5 (RIGHT CONSTELLATION): Tassel Cord */}
                      <motion.path
                        d="M48 27.5V41"
                        stroke="#34D399"
                        strokeWidth="2.9"
                        strokeLinecap="round"
                        initial={
                          shouldReduceMotion
                            ? { opacity: 1 }
                            : { x: 132, y: 18, opacity: 0, rotate: 24 }
                        }
                        animate={
                          shouldReduceMotion
                            ? { x: 0, y: 0, opacity: 1, rotate: 0 }
                            : {
                                x: [132, 118, 0],
                                y: [18, 12, 0],
                                opacity: [0, 1, 1],
                                rotate: [24, 18, 0],
                              }
                        }
                        transition={{
                          duration: 1.62,
                          delay: 0.5,
                          times: [0, 0.3, 1],
                          ease: [0.42, 0, 0.2, 1],
                        }}
                      />

                      {/* Piece 6 (BOTTOM-RIGHT CONSTELLATION): Coral Anchor Bead */}
                      <motion.circle
                        cx="48"
                        cy="43.5"
                        r="2.8"
                        fill="#FF6B4A"
                        initial={
                          shouldReduceMotion
                            ? { opacity: 1 }
                            : { x: 112, y: 124, opacity: 0, scale: 0.5 }
                        }
                        animate={
                          shouldReduceMotion
                            ? { x: 0, y: 0, opacity: 1, scale: 1 }
                            : {
                                x: [112, 98, 0],
                                y: [124, 110, 0],
                                opacity: [0, 1, 1],
                                scale: [0.5, 1.25, 1],
                              }
                        }
                        transition={{
                          duration: 1.56,
                          delay: 0.58,
                          times: [0, 0.32, 1],
                          ease: [0.42, 0, 0.2, 1],
                        }}
                      />

                      {/* Piece 7 (HIGH TOP-RIGHT STAR): North Star Coral Spark snapping the emblem shut at ~2.12s */}
                      <motion.path
                        d="M50 7L51.8 11.7L56.5 13.5L51.8 15.3L50 20L48.2 15.3L43.5 13.5L48.2 11.7L50 7Z"
                        fill="#FF6B4A"
                        initial={
                          shouldReduceMotion
                            ? { opacity: 1 }
                            : { x: 128, y: -148, opacity: 0, rotate: 180, scale: 0.6 }
                        }
                        animate={
                          shouldReduceMotion
                            ? { x: 0, y: 0, opacity: 1, rotate: 0, scale: 1 }
                            : {
                                x: [128, 112, 0],
                                y: [-148, -126, 0],
                                opacity: [0, 1, 1],
                                rotate: [180, 90, 0],
                                scale: [0.6, 1.35, 1],
                              }
                        }
                        transition={{
                          duration: 1.54,
                          delay: 0.62,
                          times: [0, 0.34, 1],
                          ease: [0.42, 0, 0.2, 1],
                        }}
                      />
                    </svg>

                    {/* Post-Assembly Christmas Art Topper: Swoops down onto the top of the assembled BTC Crest right at 2.26s! */}
                    {festiveIntro && (
                      <motion.div
                        aria-hidden="true"
                        initial={
                          shouldReduceMotion
                            ? { opacity: 1, y: 0, scale: 1, rotate: -6 }
                            : { opacity: 0, y: -110, scale: 0.65, rotate: -22 }
                        }
                        animate={
                          shouldReduceMotion
                            ? { opacity: 1, y: 0, scale: 1, rotate: -6 }
                            : { opacity: [0, 1, 1], y: [-110, 6, 0], scale: [0.65, 1.08, 1], rotate: [-22, -3, -6] }
                        }
                        transition={{
                          duration: 0.85,
                          delay: 2.26,
                          times: [0, 0.72, 1],
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className="absolute -top-9 sm:-top-10 -left-3 z-20 pointer-events-none drop-shadow-[0_10px_22px_rgba(0,0,0,0.45)]"
                      >
                        <svg viewBox="0 0 88 60" fill="none" className="w-24 sm:w-28 h-auto overflow-visible">
                          {/* Warm golden halo behind hat */}
                          <circle cx="40" cy="30" r="22" fill="#FDE68A" fillOpacity="0.18" />
                          {/* Crimson Velvet Santa Hat Dome */}
                          <path
                            d="M16 42C20 15 41 6 62 15C70 18.5 74 26 71 33L16 42Z"
                            fill="#DC2626"
                            stroke="#ECFDF5"
                            strokeWidth="2.4"
                            strokeLinejoin="round"
                          />
                          {/* Soft inner highlight fold */}
                          <path
                            d="M27 36C31 20 43 14 56 17"
                            stroke="#FCA5A5"
                            strokeWidth="2"
                            strokeLinecap="round"
                            opacity="0.7"
                          />
                          {/* Plush Cream Trim Brim */}
                          <rect
                            x="11"
                            y="36"
                            width="52"
                            height="12"
                            rx="6"
                            fill="#FBF6EE"
                            stroke="#ECFDF5"
                            strokeWidth="2.2"
                          />
                          {/* Fluffy Pom-Pom */}
                          <circle
                            cx="72"
                            cy="31"
                            r="7.5"
                            fill="#FBF6EE"
                            stroke="#ECFDF5"
                            strokeWidth="2"
                          />
                          {/* Holly Sprig & Ruby Berries on the brim corner */}
                          <path
                            d="M18 37C12 31 6 33 7 39C12 41 16 40 18 37Z"
                            fill="#10B981"
                            stroke="#06231B"
                            strokeWidth="1.4"
                          />
                          <path
                            d="M19 37C17 29 22 26 26 30C25 35 22 37 19 37Z"
                            fill="#059669"
                            stroke="#06231B"
                            strokeWidth="1.4"
                          />
                          <circle cx="18.5" cy="37.5" r="2.6" fill="#B91C1C" stroke="#FBF6EE" strokeWidth="1" />
                          <circle cx="22.2" cy="39" r="2.2" fill="#DC2626" stroke="#FBF6EE" strokeWidth="0.9" />
                          {/* Festive Gold Star Sparkle */}
                          <path
                            d="M78 8L79.6 12.2L83.8 13.8L79.6 15.4L78 19.6L76.4 15.4L72.2 13.8L76.4 12.2L78 8Z"
                            fill="#FDE68A"
                          />
                        </svg>
                      </motion.div>
                    )}
                  </motion.div>

                  {/* Masked Studio Title Reveal right after logo snaps together (~2.24s -> 3.15s) */}
                  <div className="space-y-3">
                    <div className="overflow-hidden py-0.5">
                      <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#ECFDF5] flex flex-wrap items-center justify-center gap-x-3">
                        <motion.span
                          initial={
                            shouldReduceMotion
                              ? false
                              : { opacity: 0, y: 36, scale: 0.94 }
                          }
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ duration: 0.56, delay: 2.24, ease: [0.16, 1, 0.3, 1] }}
                        >
                          Beyond
                        </motion.span>
                        <motion.span
                          initial={shouldReduceMotion ? false : { opacity: 0, y: 36 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.5, delay: 2.36, ease: [0.16, 1, 0.3, 1] }}
                          className="text-[#34D399]"
                        >
                          the
                        </motion.span>
                        <motion.span
                          initial={
                            shouldReduceMotion
                              ? false
                              : { opacity: 0, y: 36, scale: 0.94 }
                          }
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ duration: 0.56, delay: 2.48, ease: [0.16, 1, 0.3, 1] }}
                        >
                          Classroom
                        </motion.span>
                      </h1>
                    </div>

                    <motion.div
                      initial={shouldReduceMotion ? false : { scaleX: 0, opacity: 0 }}
                      animate={{ scaleX: 1, opacity: 1 }}
                      transition={{ duration: 0.5, delay: 2.68, ease: [0.16, 1, 0.3, 1] }}
                      className="mx-auto w-28 h-[1.5px] bg-gradient-to-r from-[#34D399]/0 via-[#34D399] to-[#FF6B4A]/0 origin-center"
                    />

                    <div className="overflow-hidden">
                      <motion.p
                        initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.48, delay: 2.82, ease: [0.16, 1, 0.3, 1] }}
                        className="text-xs sm:text-sm font-mono tracking-[0.22em] uppercase text-[#A7F3D0]/95"
                      >
                        BTC · Discover opportunities. Go further.
                      </motion.p>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Quiet Autoplay Sound Prompt ONLY if Chrome strictly suspended audio during Stage 0 */}
              <AnimatePresence>
                {needsGestureUnlock && !curtainOpen && (soundEnabled || voiceEnabled) && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.85, transition: { duration: 0.45, delay: 0.5 } }}
                    exit={{ opacity: 0, transition: { duration: 0.12, delay: 0 } }}
                    className="absolute inset-x-0 bottom-8 flex justify-center pointer-events-none px-4"
                  >
                    <span className="text-xs tracking-wide text-[#A7F3D0]/85">
                      Tap anywhere for BTC sound &amp; narration
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
