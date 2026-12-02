import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { closeIntroAudio, playIntroCue } from '../lib/introSound.ts';
import { HomePage } from './HomePage.tsx';

type IntroStage = 1 | 2 | 3 | 4 | 5;

const NETWORK_PATHS = [
  { d: 'M200 148 L200 72', delay: 0.0, accent: '#20A66A' },
  { d: 'M200 148 L94 122', delay: 0.08, accent: '#20A66A' },
  { d: 'M200 148 L306 122', delay: 0.14, accent: '#20A66A' },
  { d: 'M200 148 L138 196', delay: 0.2, accent: '#B7CDB9' },
  { d: 'M200 148 L262 196', delay: 0.26, accent: '#B7CDB9' },
  { d: 'M200 148 L296 52', delay: 0.32, accent: '#D8B66A' },
];

const CONSTELLATION_CHORDS = [
  { d: 'M200 72 L94 122', delay: 0.38 },
  { d: 'M200 72 L306 122', delay: 0.42 },
  { d: 'M94 122 L138 196', delay: 0.48 },
  { d: 'M306 122 L262 196', delay: 0.52 },
  { d: 'M306 122 L286 190', delay: 0.56 },
  { d: 'M306 122 L296 52', delay: 0.6 },
];

const NETWORK_NODES = [
  { cx: 200, cy: 72, r: 4, fill: '#FFF8EA', delay: 0.22 },
  { cx: 94, cy: 122, r: 4, fill: '#20A66A', delay: 0.28 },
  { cx: 306, cy: 122, r: 4, fill: '#20A66A', delay: 0.34 },
  { cx: 138, cy: 196, r: 3.5, fill: '#B7CDB9', delay: 0.4 },
  { cx: 262, cy: 196, r: 3.5, fill: '#B7CDB9', delay: 0.44 },
  { cx: 296, cy: 52, r: 4.5, fill: '#D8B66A', delay: 0.48 },
];

export const SplashPage: React.FC = () => {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { hasSeenIntro, markIntroSeen } = useAppStorage();

  // Capture initial visit mode once at mount so mid-animation storage updates do not cut off Stage 1-3.
  const [returningVisit] = useState<boolean>(() => hasSeenIntro);
  const [stage, setStage] = useState<IntroStage>(() =>
    shouldReduceMotion || returningVisit ? 3 : 1
  );
  const [soundEnabled, setSoundEnabled] = useState(false);
  const soundEnabledRef = useRef(false);
  const finishedRef = useRef(false);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    if (!soundEnabled) {
      closeIntroAudio();
    }
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      closeIntroAudio();
    };
  }, []);

  useEffect(() => {
    if (shouldReduceMotion) {
      const tReveal = window.setTimeout(() => setStage(4), 450);
      const tDone = window.setTimeout(() => {
        if (!finishedRef.current) {
          finishedRef.current = true;
          markIntroSeen();
          setStage(5);
          navigate('/home', { replace: true });
        }
      }, 900);
      return () => {
        window.clearTimeout(tReveal);
        window.clearTimeout(tDone);
      };
    }

    if (returningVisit) {
      const tReveal = window.setTimeout(() => setStage(4), 420);
      const tDone = window.setTimeout(() => {
        if (!finishedRef.current) {
          finishedRef.current = true;
          markIntroSeen();
          setStage(5);
          navigate('/home', { replace: true });
        }
      }, 1050);
      return () => {
        window.clearTimeout(tReveal);
        window.clearTimeout(tDone);
      };
    }

    // First visit: full 4-stage "From Signal to Opportunity" (~5.1s)
    const t2 = window.setTimeout(() => {
      setStage(2);
      if (soundEnabledRef.current) playIntroCue(2);
    }, 1150);

    const t3 = window.setTimeout(() => {
      setStage(3);
      if (soundEnabledRef.current) playIntroCue(3);
    }, 2550);

    const t4 = window.setTimeout(() => {
      setStage(4);
      if (soundEnabledRef.current) playIntroCue(4);
    }, 4250);

    const t5 = window.setTimeout(() => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        markIntroSeen();
        setStage(5);
        navigate('/home', { replace: true });
      }
    }, 5100);

    return () => {
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      window.clearTimeout(t5);
    };
  }, [markIntroSeen, navigate, returningVisit, shouldReduceMotion]);

  useEffect(() => {
    if (stage < 4) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
    document.body.style.overflow = '';
    return undefined;
  }, [stage]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) {
      const activeStage = Math.min(stage, 4) as 1 | 2 | 3 | 4;
      playIntroCue(activeStage);
    } else {
      closeIntroAudio();
    }
  };

  const handleSkip = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    markIntroSeen();
    setStage(4);
    window.setTimeout(() => {
      setStage(5);
      navigate('/home', { replace: true });
    }, 260);
  };

  const isSignal = stage === 1;
  const isConnection = stage === 2;
  const isTransformation = stage >= 3;
  const isRevealing = stage >= 4;

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      {/* Live HomePage pre-mounted underneath so Stage 4 transitions seamlessly with zero layout shift */}
      <motion.div
        aria-hidden={!isRevealing}
        animate={
          isRevealing
            ? { opacity: 1, scale: 1 }
            : { opacity: 0.92, scale: 0.985 }
        }
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className="origin-top"
      >
        <HomePage />
      </motion.div>

      {/* Coordinated 4-Stage Brand Reveal Overlay */}
      <AnimatePresence>
        {stage < 5 && (
          <motion.div
            key="btc-intro-curtain"
            initial={{ opacity: 1 }}
            animate={
              isRevealing
                ? { opacity: 0, scale: 1.025 }
                : { opacity: 1, scale: 1 }
            }
            exit={{ opacity: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0.35 : 0.85,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#09291F] text-[#FFF8EA]"
            style={{ pointerEvents: isRevealing ? 'none' : 'auto' }}
          >
            {/* Deep architectural forest lighting — crisp contrast, zero dusty grey haze */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(62% 54% at 50% 45%, #103D2B 0%, #09291F 68%, #061D15 100%)',
              }}
            />

            {/* Precision Hairline Coordinate Axis (Dissolves in Stage 4) */}
            <motion.svg
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              aria-hidden="true"
              animate={{ opacity: isRevealing ? 0 : isConnection ? 0.16 : 0.08 }}
              transition={{ duration: 0.6 }}
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              <line x1="500" y1="0" x2="500" y2="1000" stroke="#20A66A" strokeWidth="1" />
              <line x1="0" y1="460" x2="1000" y2="460" stroke="#20A66A" strokeWidth="1" />
              <circle cx="500" cy="460" r="220" stroke="#B7CDB9" strokeWidth="0.75" fill="none" />
            </motion.svg>

            {/* Discreet Top Utility Bar (Optional Sound Toggle + Skip Intro) */}
            <header className="relative z-20 max-w-6xl w-full mx-auto px-5 sm:px-8 pt-5 sm:pt-7 flex items-center justify-between gap-4">
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: isTransformation ? 1 : 0.72 }}
                transition={{ duration: 0.4 }}
                className="text-xs font-medium tracking-wide text-[#B7CDB9]"
              >
                Beyond the Classroom
              </motion.span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleSound}
                  aria-pressed={soundEnabled}
                  aria-label={soundEnabled ? 'Mute intro tone' : 'Enable subtle intro tone'}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#B7CDB9]/25 bg-[#09291F]/80 text-xs font-medium text-[#B7CDB9] hover:text-[#FFF8EA] hover:border-[#20A66A] transition-colors inline-flex items-center gap-1.5"
                >
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-[#20A66A]" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {soundEnabled ? 'Sound on' : 'Sound off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleSkip}
                  className="min-h-[44px] px-4 rounded-xl border border-[#FFF8EA]/25 bg-[#103D2B]/90 text-xs font-semibold text-[#FFF8EA] hover:bg-[#20A66A] hover:text-[#09291F] hover:border-[#20A66A] transition-colors inline-flex items-center gap-1.5"
                >
                  <span>Skip intro</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </header>

            {/* Center Choreographed Stage */}
            <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center">
              {/* Stage 1 -> 2 -> 3 -> 4 Vector Morph Container */}
              <motion.div
                animate={
                  isRevealing
                    ? { x: '-22vw', y: '-34vh', scale: 0.34, opacity: 0 }
                    : isTransformation
                      ? { x: 0, y: -14, scale: 0.94, opacity: 1 }
                      : { x: 0, y: 0, scale: 1, opacity: 1 }
                }
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                className="w-[290px] sm:w-[360px] max-w-full aspect-[5/4] flex items-center justify-center"
              >
                <svg
                  viewBox="0 0 400 280"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-full h-full overflow-visible"
                  role="img"
                  aria-label="Beyond the Classroom signal transforming into brand emblem"
                >
                  <defs>
                    <radialGradient id="btc-signal-glow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#20A66A" stopOpacity="0.55" />
                      <stop offset="65%" stopColor="#20A66A" stopOpacity="0.1" />
                      <stop offset="100%" stopColor="#09291F" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  {/* Controlled Emerald Signal Halo */}
                  <motion.circle
                    cx="200"
                    cy="148"
                    r="72"
                    fill="url(#btc-signal-glow)"
                    initial={{ scale: 0.2, opacity: 0 }}
                    animate={{
                      scale: isTransformation ? 0.65 : isConnection ? 1.15 : 0.95,
                      opacity: isTransformation ? 0.35 : 0.85,
                    }}
                    transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                  />

                  {/* STAGE 1: Signal Pulses & Origin Node */}
                  <motion.circle
                    cx="200"
                    cy="148"
                    r="18"
                    stroke="#20A66A"
                    strokeWidth="1.5"
                    initial={{ scale: 0.2, opacity: 0 }}
                    animate={
                      isSignal
                        ? { scale: [0.35, 2.2], opacity: [0.9, 0] }
                        : { scale: 2.2, opacity: 0 }
                    }
                    transition={{
                      duration: 1.05,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{ transformOrigin: '200px 148px' }}
                  />

                  <motion.circle
                    cx="200"
                    cy="148"
                    r="5.5"
                    fill="#20A66A"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{
                      scale: isTransformation ? 0 : 1,
                      opacity: isTransformation ? 0 : 1,
                    }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                    style={{ transformOrigin: '200px 148px' }}
                  />
                  <motion.circle
                    cx="200"
                    cy="148"
                    r="2.2"
                    fill="#FFF8EA"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{
                      scale: isTransformation ? 0 : 1,
                      opacity: isTransformation ? 0 : 1,
                    }}
                    transition={{ duration: 0.35 }}
                    style={{ transformOrigin: '200px 148px' }}
                  />

                  {/* Stage 1 Precision Crosshair Ticks */}
                  <motion.path
                    d="M180 148 H190 M210 148 H220 M200 128 V138 M200 158 V168"
                    stroke="#B7CDB9"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{
                      pathLength: isSignal || isConnection ? 1 : 0,
                      opacity: isTransformation ? 0 : 0.75,
                    }}
                    transition={{ duration: 0.55, delay: 0.15 }}
                  />

                  {/* STAGE 2: Network Rays & Constellation Lattice */}
                  <motion.g
                    animate={{
                      opacity: isConnection ? 1 : isTransformation ? 0 : 0,
                      scale: isTransformation ? 0.88 : 1,
                    }}
                    transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                    style={{ transformOrigin: '200px 140px' }}
                  >
                    {NETWORK_PATHS.map((seg) => (
                      <motion.path
                        key={seg.d}
                        d={seg.d}
                        stroke={seg.accent}
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: isConnection ? 1 : 0 }}
                        transition={{
                          duration: 0.65,
                          delay: seg.delay,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                      />
                    ))}

                    {CONSTELLATION_CHORDS.map((chord) => (
                      <motion.path
                        key={chord.d}
                        d={chord.d}
                        stroke="#B7CDB9"
                        strokeWidth="1.25"
                        strokeOpacity="0.7"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: isConnection ? 1 : 0 }}
                        transition={{
                          duration: 0.6,
                          delay: chord.delay,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                      />
                    ))}

                    {NETWORK_NODES.map((node) => (
                      <motion.g
                        key={`${node.cx}-${node.cy}`}
                        initial={{ scale: 0, opacity: 0 }}
                        animate={
                          isConnection
                            ? { scale: 1, opacity: 1 }
                            : { scale: 0, opacity: 0 }
                        }
                        transition={{
                          duration: 0.35,
                          delay: node.delay,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        style={{ transformOrigin: `${node.cx}px ${node.cy}px` }}
                      >
                        <circle
                          cx={node.cx}
                          cy={node.cy}
                          r={node.r + 4}
                          stroke={node.fill}
                          strokeOpacity="0.35"
                          strokeWidth="1.2"
                        />
                        <circle cx={node.cx} cy={node.cy} r={node.r} fill={node.fill} />
                      </motion.g>
                    ))}
                  </motion.g>

                  {/* STAGE 3: Convergence Into the Existing BTC Graduation Crest */}
                  <motion.g
                    initial={false}
                    animate={{
                      opacity: isTransformation ? 1 : 0,
                      scale: isTransformation ? 1 : 1.06,
                    }}
                    transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                    style={{ transformOrigin: '200px 145px' }}
                  >
                    {/* Crisp Mortarboard Top Diamond */}
                    <motion.path
                      d="M200 72 L94 122 L200 172 L306 122 L200 72 Z"
                      fill="#103D2B"
                      stroke="#FFF8EA"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: isTransformation ? 1 : 0 }}
                      transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                    />

                    {/* Subtle Emerald Highlight Trace on Diamond Edge */}
                    <motion.path
                      d="M200 72 L306 122 L200 172"
                      stroke="#20A66A"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{
                        pathLength: isTransformation ? 1 : 0,
                        opacity: isTransformation ? [0, 0.9, 0] : 0,
                      }}
                      transition={{ duration: 1.05, delay: 0.15 }}
                    />

                    {/* Cap Crown Base */}
                    <motion.path
                      d="M138 147 V194 C138 212 166 226 200 226 C234 226 262 212 262 194 V147"
                      stroke="#FFF8EA"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: isTransformation ? 1 : 0 }}
                      transition={{
                        duration: 0.65,
                        delay: 0.16,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    />

                    {/* Muted Gold Tassel */}
                    <motion.path
                      d="M286 132 V190"
                      stroke="#D8B66A"
                      strokeWidth="5.2"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: isTransformation ? 1 : 0 }}
                      transition={{ duration: 0.45, delay: 0.28 }}
                    />
                    <motion.circle
                      cx="286"
                      cy="201"
                      r="5.5"
                      fill="#D8B66A"
                      initial={{ scale: 0 }}
                      animate={{ scale: isTransformation ? 1 : 0 }}
                      transition={{ duration: 0.3, delay: 0.5 }}
                      style={{ transformOrigin: '286px 201px' }}
                    />

                    {/* North Star Spark (Gold Accent) */}
                    <motion.path
                      d="M296 34 L301 47 L314 52 L301 57 L296 70 L291 57 L278 52 L291 47 L296 34 Z"
                      fill="#D8B66A"
                      initial={{ scale: 0, rotate: -35, opacity: 0 }}
                      animate={
                        isTransformation
                          ? { scale: 1, rotate: 0, opacity: 1 }
                          : { scale: 0, rotate: -35, opacity: 0 }
                      }
                      transition={{
                        duration: 0.55,
                        delay: 0.24,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      style={{ transformOrigin: '296px 52px' }}
                    />
                  </motion.g>
                </svg>
              </motion.div>

              {/* STAGE 3 Kinetic Typography Lockup */}
              <div className="mt-2 sm:mt-3 max-w-2xl space-y-3 overflow-hidden px-2">
                <div className="overflow-hidden">
                  <motion.h1
                    initial={false}
                    animate={
                      isRevealing
                        ? { y: -24, opacity: 0 }
                        : isTransformation
                          ? { y: 0, opacity: 1, letterSpacing: '-0.02em' }
                          : { y: 36, opacity: 0, letterSpacing: '0.08em' }
                    }
                    transition={{
                      duration: 0.65,
                      delay: isTransformation && !isRevealing ? 0.38 : 0,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="font-display text-2xl sm:text-4xl md:text-5xl font-bold text-[#FFF8EA] text-balance"
                  >
                    BEYOND THE CLASSROOM
                  </motion.h1>
                </div>

                {/* Emerald Architectural Accent Line */}
                <motion.div
                  initial={false}
                  animate={
                    isRevealing
                      ? { scaleX: 1.5, opacity: 0 }
                      : isTransformation
                        ? { scaleX: 1, opacity: 1 }
                        : { scaleX: 0, opacity: 0 }
                  }
                  transition={{
                    duration: 0.55,
                    delay: isTransformation && !isRevealing ? 0.56 : 0,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="mx-auto h-[2px] w-16 bg-[#20A66A] origin-center"
                />

                {/* Tagline Reveal */}
                <div className="overflow-hidden">
                  <motion.p
                    initial={false}
                    animate={
                      isRevealing
                        ? { y: -12, opacity: 0 }
                        : isTransformation
                          ? { y: 0, opacity: 1 }
                          : { y: 20, opacity: 0 }
                    }
                    transition={{
                      duration: 0.55,
                      delay: isTransformation && !isRevealing ? 0.68 : 0,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="font-display text-base sm:text-xl font-medium tracking-tight"
                  >
                    <span className="text-[#D8B66A]">Discover opportunities.</span>{' '}
                    <span className="text-[#FFF8EA]">Go further.</span>
                  </motion.p>
                </div>
              </div>
            </main>

            {/* Bottom Stage Progress Track (Subtle, Uncluttered) */}
            <footer className="relative z-10 max-w-6xl w-full mx-auto px-5 sm:px-8 pb-7 flex items-center justify-between gap-4 text-xs text-[#B7CDB9]">
              <span>Student Opportunity Companion</span>
              <div className="flex items-center gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={`h-1 rounded-full transition-all duration-500 ${
                      stage >= step ? 'w-5 bg-[#20A66A]' : 'w-2 bg-[#103D2B]'
                    }`}
                  />
                ))}
              </div>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
