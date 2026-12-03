import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import careerInternshipImg from '../assets/images/hero_career_internship_1795779548836.jpg';
import homeCampusImg from '../assets/images/home_campus_hero_backdrop_1795782417421.jpg';
import workshopImg from '../assets/images/welcome_students_workshop_1795779547728.jpg';
import { useAppStorage } from '../hooks/useAppStorage.ts';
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
import { HomePage } from './HomePage.tsx';

type IntroStage = 0 | 1 | 2 | 3 | 4 | 5;

// 30s pure dark forest-green BTC logo prologue -> 38s narrated showcase (total 68s)
const PROLOGUE_DURATION_SEC = 30;
const TOTAL_INTRO_SECONDS = 68;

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
    startSec: 30,
    tabLabel: '01 · Signal',
    eyebrow: 'Act I · The Signal',
    title: 'Every breakthrough begins as a single spark.',
    subtitle: 'Scholarships, internships, and fellowships exist right outside the lecture hall.',
    voiceLine:
      'Every breakthrough starts as a single signal, waiting just beyond your lecture hall.',
  },
  {
    stage: 2,
    startSec: 38,
    tabLabel: '02 · Convergence',
    eyebrow: 'Act II · Coming Together',
    title: 'Scattered notices converge into clarity.',
    subtitle: 'From group chats and campus noticeboards into one structured student hub.',
    voiceLine:
      'Beyond the Classroom gathers scattered campus notices into one clear, verified space.',
  },
  {
    stage: 3,
    startSec: 46,
    tabLabel: '03 · Campus',
    eyebrow: 'Act III · The World Opens',
    title: 'Real access across universities and communities.',
    subtitle: 'Built for undergraduates stepping beyond coursework into real-world experience.',
    voiceLine:
      'Explore real internships, scholarships, and fellowships across universities and global communities.',
  },
  {
    stage: 4,
    startSec: 54,
    tabLabel: '04 · Method',
    eyebrow: 'Act IV · The Method',
    title: 'A clear path from discovery to submission.',
    subtitle: 'Check CV readiness, track verified deadlines, and apply with confidence.',
    voiceLine:
      'Understand eligibility early, check your CV readiness, and apply with genuine confidence.',
  },
  {
    stage: 5,
    startSec: 62,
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
    title: 'Career Launchpad',
    caption: 'Internships & CV readiness checks',
  },
];

function getStageForElapsed(sec: number): IntroStage {
  if (sec < PROLOGUE_DURATION_SEC) return 0;
  if (sec < 38) return 1;
  if (sec < 46) return 2;
  if (sec < 54) return 3;
  if (sec < 62) return 4;
  return 5;
}

export const SplashPage: React.FC = () => {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { markIntroSeen } = useAppStorage();

  const [elapsedMs, setElapsedMs] = useState(0);
  const [paused, setPaused] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [needsGestureUnlock, setNeedsGestureUnlock] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const lastStageSpokenRef = useRef<number>(-1);
  const finishedRef = useRef(false);
  const voiceSupported = isVoiceNarrationSupported();

  const elapsedSec = Math.min(TOTAL_INTRO_SECONDS, elapsedMs / 1000);
  const currentStage = getStageForElapsed(elapsedSec);
  const stageMeta = STAGES[currentStage];
  const isPrologue = currentStage === 0;
  const curtainOpen = elapsedSec >= PROLOGUE_DURATION_SEC;

  // Progress bar across Acts 1–5 once the curtains open
  const showcaseElapsed = Math.max(0, elapsedSec - PROLOGUE_DURATION_SEC);
  const showcaseTotal = TOTAL_INTRO_SECONDS - PROLOGUE_DURATION_SEC;
  const showcaseRatio = Math.min(1, showcaseElapsed / showcaseTotal);
  const secondsLeft = Math.max(0, Math.ceil(TOTAL_INTRO_SECONDS - elapsedSec));

  const triggerStageAudioAndVoice = useCallback(
    (stage: IntroStage, allowVoice: boolean, allowSound: boolean, remainingPrologue = 30) => {
      if (allowSound) {
        playIntroCue(stage, remainingPrologue);
      }
      const line = STAGES[stage].voiceLine;
      if (stage >= 1 && allowVoice && voiceSupported && line) {
        speakActNarration(stage, line, {
          delayMs: stage === 1 ? 260 : 120,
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
    [voiceSupported]
  );

  // Preload Gemini TTS narration clips & attempt initial AudioContext start cleanly on mount
  useEffect(() => {
    let active = true;
    preloadIntroVoices([1, 2, 3, 4, 5]);

    const initAudio = async () => {
      if (!soundEnabled && !voiceEnabled) return;
      const running = await unlockIntroAudio();
      if (!active) return;
      if (running) {
        setNeedsGestureUnlock(false);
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
    const remainingPrologue = Math.max(4, PROLOGUE_DURATION_SEC - elapsedSec);
    triggerStageAudioAndVoice(currentStage, voiceEnabled, soundEnabled, remainingPrologue);
  }, [
    currentStage,
    elapsedSec,
    exiting,
    needsGestureUnlock,
    paused,
    soundEnabled,
    triggerStageAudioAndVoice,
    voiceEnabled,
  ]);

  // Global first-gesture unlock so tapping/clicking anywhere wakes AudioContext + triggers Netflix-like sound & voice
  const handleUnlockInteraction = useCallback(() => {
    if (!soundEnabled && !voiceEnabled) return;

    void unlockIntroAudio().then((running) => {
      if (!running) return;
      setNeedsGestureUnlock(false);
      lastStageSpokenRef.current = currentStage;

      if (soundEnabled) {
        if (currentStage === 0) {
          const remaining = Math.max(4, PROLOGUE_DURATION_SEC - elapsedSec);
          playSignatureIntro(remaining);
        } else {
          playIntroCue(currentStage);
        }
      }

      if (currentStage >= 1 && voiceEnabled && voiceSupported && STAGES[currentStage].voiceLine) {
        speakActNarration(currentStage, STAGES[currentStage].voiceLine, {
          delayMs: 40,
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      }
    });
  }, [currentStage, elapsedSec, soundEnabled, voiceEnabled, voiceSupported]);

  useEffect(() => {
    if (!needsGestureUnlock) return undefined;
    const onFirstGesture = (ev: Event) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest('[data-intro-control="true"]')) return;
      handleUnlockInteraction();
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true });
    window.addEventListener('keydown', onFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, [handleUnlockInteraction, needsGestureUnlock]);

  const handleEnterPlatform = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    markIntroSeen();
    stopVoiceNarration();
    closeIntroAudio();
    setExiting(true);
    window.setTimeout(() => navigate('/home', { replace: true }), 420);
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

  // Precision RAF timeline (30s dark-green prologue + 34s narrated showcase)
  useEffect(() => {
    if (paused || exiting) return undefined;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const delta = Math.min(120, now - lastTs);
      lastTs = now;
      setElapsedMs((prev) => {
        const next = Math.min(TOTAL_INTRO_SECONDS * 1000, prev + delta);
        if (next >= TOTAL_INTRO_SECONDS * 1000 && !finishedRef.current) {
          finishedRef.current = true;
          markIntroSeen();
          stopVoiceNarration();
          closeIntroAudio();
          setExiting(true);
          window.setTimeout(() => navigate('/home', { replace: true }), 650);
        }
        return next;
      });
      if (!finishedRef.current) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [exiting, markIntroSeen, navigate, paused]);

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
        resumeIntroAudio();
        resumeVoiceNarration();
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
          playIntroCue(currentStage, Math.max(4, PROLOGUE_DURATION_SEC - elapsedSec));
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
    setElapsedMs(target.startSec * 1000);
    setPaused(false);
    lastStageSpokenRef.current = stage;

    void unlockIntroAudio().then((ok) => {
      if (ok || isIntroAudioRunning()) {
        setNeedsGestureUnlock(false);
        if (soundEnabled) {
          playIntroCue(stage, PROLOGUE_DURATION_SEC);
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

  // Smooth Method step progression across Act IV (54s -> 62s)
  const activeMethodIdx =
    currentStage === 4 ? Math.min(4, Math.floor(((elapsedSec - 54) / 8) * 5)) : 4;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#FFFFFF]">
      {/* HomePage mounted underneath for seamless platform dissolve (no CSS transform so fixed bars keep viewport coordinates) */}
      <div
        aria-hidden={!exiting}
        className={`transition-opacity duration-500 ${exiting ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      >
        <HomePage />
      </div>

      <AnimatePresence>
        {!exiting && (
          <motion.div
            key="btc-cinematic-intro"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, y: -14, scale: 1.015 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#FAFBFD] text-[#18181B]"
          >
            {/* ============================================================== */}
            {/* LIGHT EDITORIAL STAGE (Revealed cleanly when curtains open)    */}
            {/* ============================================================== */}

            {/* Architectural light grid + soft emerald/coral/lavender ambience */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none opacity-75"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 18% 18%, rgba(15, 118, 110, 0.08) 0%, transparent 44%), radial-gradient(circle at 84% 22%, rgba(255, 107, 74, 0.08) 0%, transparent 42%), radial-gradient(circle at 50% 88%, rgba(124, 106, 242, 0.08) 0%, transparent 48%), linear-gradient(to right, rgba(24,24,27,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(24,24,27,0.035) 1px, transparent 1px)',
                backgroundSize: '100% 100%, 100% 100%, 100% 100%, 64px 64px, 64px 64px',
              }}
            />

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

            {/* Top Controls Bar — Shown ONLY after the 30s dark-green prologue opens */}
            {!isPrologue && (
              <motion.header
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-30 max-w-7xl w-full mx-auto px-5 sm:px-8 pt-4 sm:pt-6 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0 text-[#18181B]">
                  <span className="font-display text-sm font-semibold tracking-tight whitespace-nowrap truncate">
                    Beyond the Classroom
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
                            className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-md flex items-center justify-center"
                          >
                            <svg
                              viewBox="0 0 64 64"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                              className="w-20 h-20"
                              role="img"
                              aria-label="Beyond the Classroom crest"
                            >
                              <motion.path
                                d="M30 14L8 25L30 36L52 25L30 14Z"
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
                                d="M17 30V41.5C17 45.2 22.8 48.5 30 48.5C37.2 48.5 43 45.2 43 41.5V30"
                                stroke="#18181B"
                                strokeWidth="2.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                initial={{ pathLength: 0 }}
                                animate={{ pathLength: 1 }}
                                transition={{ duration: 0.9, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
                              />
                              <path d="M48 27.5V41" stroke="#7C6AF2" strokeWidth="2.6" strokeLinecap="round" />
                              <circle cx="48" cy="43.5" r="2.3" fill="#FF6B4A" />
                              <path
                                d="M50 7L51.8 11.7L56.5 13.5L51.8 15.3L50 20L48.2 15.3L43.5 13.5L48.2 11.7L50 7Z"
                                fill="#FF6B4A"
                              />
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
                        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-[#0B2D24] text-[#FFFFFF] shadow-lg flex flex-col items-center justify-center border border-[#10B981]/30">
                          <svg
                            viewBox="0 0 64 64"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            className="w-14 h-14"
                            aria-hidden="true"
                          >
                            <path
                              d="M30 14L8 25L30 36L52 25L30 14Z"
                              stroke="#ECFDF5"
                              fill="#0F766E"
                              strokeWidth="2.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M17 30V41.5C17 45.2 22.8 48.5 30 48.5C37.2 48.5 43 45.2 43 41.5V30"
                              stroke="#ECFDF5"
                              strokeWidth="2.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M48 27.5V41"
                              stroke="#34D399"
                              strokeWidth="2.6"
                              strokeLinecap="round"
                            />
                            <circle cx="48" cy="43.5" r="2.3" fill="#FF6B4A" />
                            <path
                              d="M50 7L51.8 11.7L56.5 13.5L51.8 15.3L50 20L48.2 15.3L43.5 13.5L48.2 11.7L50 7Z"
                              fill="#FF6B4A"
                            />
                          </svg>
                        </div>
                      </motion.div>
                    )}
                  </div>

                  {/* Editorial Headline & Subheadline for Acts 1–5 */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={stageMeta.stage}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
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

            {/* Bottom Controls — Shown ONLY after the 30s dark-green prologue opens */}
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
            {/* FIRST 30 SECONDS (0.0s–30.0s): PURE DARK FOREST-GREEN OPENING  */}
            {/* Strictly dark forest-green + sliding BTC logo + sonic reveal.  */}
            {/* Nothing else on the page; opens smoothly at 30.0s.             */}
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
                transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
                className="w-1/2 h-full bg-[#06231B] border-r border-[#34D399]/20 relative"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 100% 50%, rgba(15, 118, 92, 0.34) 0%, rgba(6, 35, 27, 1) 72%)',
                }}
              />
              {/* Right Dark Forest-Green Curtain Wing */}
              <motion.div
                initial={{ x: '0%' }}
                animate={{ x: curtainOpen ? '102%' : '0%' }}
                transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
                className="w-1/2 h-full bg-[#06231B] border-l border-[#34D399]/20 relative"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 0% 50%, rgba(15, 118, 92, 0.34) 0%, rgba(6, 35, 27, 1) 72%)',
                }}
              />

              {/* Centered Sliding BTC Logo inside the Pure Dark-Green Opening (0s–30s) */}
              <motion.div
                initial={{ opacity: 0, x: shouldReduceMotion ? 0 : -88, scale: 0.94 }}
                animate={
                  curtainOpen
                    ? { opacity: 0, x: 0, scale: 1.18 }
                    : { opacity: 1, x: 0, scale: 1 }
                }
                transition={{
                  duration: curtainOpen ? 0.5 : 1.4,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center pointer-events-none"
              >
                <div className="relative flex flex-col items-center gap-5">
                  {/* Soft Breathing Emerald Aura Ring */}
                  <motion.div
                    aria-hidden="true"
                    animate={
                      shouldReduceMotion
                        ? { opacity: 0.35 }
                        : {
                            scale: [0.92, 1.12, 0.94],
                            opacity: [0.22, 0.52, 0.24],
                          }
                    }
                    transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                    className="w-48 h-48 rounded-full border border-[#34D399]/30 absolute -top-9"
                  />

                  {/* Sliding BTC Crest Badge */}
                  <motion.div
                    initial={{ x: shouldReduceMotion ? 0 : -48, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ duration: 1.15, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
                    className="relative w-28 h-28 rounded-3xl bg-[#0B3429] border border-[#34D399]/35 shadow-[0_28px_72px_rgba(0,0,0,0.5)] flex items-center justify-center overflow-hidden"
                  >
                    {/* Periodic Cinema Glint Sweep across the 30s reveal */}
                    {!shouldReduceMotion && (
                      <motion.div
                        initial={{ x: '-160%' }}
                        animate={{ x: '180%' }}
                        transition={{
                          duration: 1.35,
                          delay: 0.65,
                          repeat: Infinity,
                          repeatDelay: 5.8,
                          ease: 'easeInOut',
                        }}
                        className="absolute inset-y-0 w-12 bg-gradient-to-r from-transparent via-[#FFFFFF]/25 to-transparent skew-x-[-20deg]"
                      />
                    )}
                    <svg
                      viewBox="0 0 64 64"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-18 h-18"
                      role="img"
                      aria-label="BTC logo"
                    >
                      <path
                        d="M30 14L8 25L30 36L52 25L30 14Z"
                        stroke="#ECFDF5"
                        fill="#10B981"
                        fillOpacity="0.28"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M17 30V41.5C17 45.2 22.8 48.5 30 48.5C37.2 48.5 43 45.2 43 41.5V30"
                        stroke="#ECFDF5"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M48 27.5V41"
                        stroke="#34D399"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                      />
                      <circle cx="48" cy="43.5" r="2.3" fill="#FF6B4A" />
                      <path
                        d="M50 7L51.8 11.7L56.5 13.5L51.8 15.3L50 20L48.2 15.3L43.5 13.5L48.2 11.7L50 7Z"
                        fill="#FF6B4A"
                      />
                    </svg>
                  </motion.div>

                  {/* Sliding BTC Wordmark */}
                  <motion.div
                    initial={{ x: shouldReduceMotion ? 0 : 48, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ duration: 1.2, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-2"
                  >
                    <p className="font-display text-4xl sm:text-5xl font-bold tracking-[0.26em] text-[#ECFDF5] pl-[0.26em]">
                      BTC
                    </p>
                    <div className="mx-auto w-14 h-px bg-[#34D399]/55" />
                    <p className="text-xs sm:text-sm font-medium tracking-[0.18em] text-[#A7F3D0]/90">
                      Beyond the Classroom
                    </p>
                  </motion.div>
                </div>
              </motion.div>

              {/* Quiet Autoplay Sound Prompt ONLY if Chrome strictly suspended audio on cold iframe load */}
              <AnimatePresence>
                {needsGestureUnlock && isPrologue && (soundEnabled || voiceEnabled) && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.72 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.6, delay: 0.8 }}
                    className="absolute inset-x-0 bottom-8 flex justify-center pointer-events-none px-4"
                  >
                    <span className="text-xs tracking-wide text-[#A7F3D0]/80">
                      Click anywhere for sound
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
