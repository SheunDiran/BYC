import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { BrandAudioPlayer } from '../components/BrandAudioPlayer.tsx';
import { BrandMark } from '../components/BrandMark.tsx';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { ThemeToggle } from '../components/ThemeToggle.tsx';
import { getStoredPreferences, useAppStorage } from '../hooks/useAppStorage.ts';

export const SplashPage: React.FC = () => {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { savePreferences } = useAppStorage();

  // Stages:
  // 'logo' -> centered logo on launch canvas (~2.0s)
  // 'open' -> cap lifts open and emblem shifts up (~2.5s)
  // 'reveal' -> editorial student photo card up top + side-sliding brand copy + Get Started + automated voiceover
  const [stage, setStage] = useState<'logo' | 'open' | 'reveal'>('logo');

  useEffect(() => {
    // Warm up splash photo immediately and home hero right after so transitions are instant
    const splashImg = new Image();
    splashImg.src = '/src/assets/images/welcome_students_workshop_1795779547728.jpg';
    const homeHeroImg = new Image();
    homeHeroImg.src = '/src/assets/images/home_campus_hero_backdrop_1795782417421.jpg';

    if (shouldReduceMotion) {
      setStage('reveal');
      return;
    }

    const tOpen = window.setTimeout(() => setStage('open'), 1900);
    const tReveal = window.setTimeout(() => setStage('reveal'), 2450);

    return () => {
      window.clearTimeout(tOpen);
      window.clearTimeout(tReveal);
    };
  }, [shouldReduceMotion]);

  const isOpened = stage === 'open' || stage === 'reveal';
  const isRevealed = stage === 'reveal';

  const handleGetStarted = () => {
    const prefs = getStoredPreferences();
    const hasInterests = prefs.categories.length > 0 || prefs.tags.length > 0;
    if (hasInterests && prefs.onboardingComplete) {
      navigate('/home');
    } else {
      navigate('/interests');
    }
  };

  const handleExploreWithoutPrefs = () => {
    savePreferences({ onboardingComplete: true });
    navigate('/home');
  };

  return (
    <div className="min-h-screen w-full bg-[#F8F6ED] text-[#17251D] dark:bg-[#0A1711] dark:text-[#F4F1E6] flex flex-col justify-between px-4 sm:px-6 py-4 sm:py-6 relative overflow-hidden transition-colors duration-200">
      {/* Top Bar: Theme Toggle + Skip */}
      <header className="relative z-10 w-full max-w-5xl mx-auto flex items-center justify-between gap-3">
        <div className={`transition-opacity duration-300 ${isRevealed ? 'opacity-100' : 'opacity-0'}`}>
          <BrandMark variant="icon" tone="auto" size="sm" />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />
          <button
            type="button"
            onClick={handleExploreWithoutPrefs}
            className="min-h-[44px] px-3 text-xs sm:text-sm font-medium text-[#5E8066] dark:text-[#8FB89A] hover:text-[#0F2F22] dark:hover:text-[#F4F1E6] transition-colors"
          >
            Skip
          </button>
        </div>
      </header>

      {/* Center Stage */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center w-full max-w-5xl mx-auto py-4">
        {/* Phase 1: Centered Logo Crest before reveal */}
        {!isRevealed && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.9, y: 8 }}
            animate={{
              opacity: 1,
              scale: 1,
              y: isOpened && !shouldReduceMotion ? -18 : 0,
            }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center text-center"
          >
            <svg
              viewBox="0 0 96 96"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-24 h-24 sm:w-28 sm:h-28"
              aria-label="Beyond the Classroom graduation cap crest"
            >
              <path
                d="M25 45V62C25 67.5 34.5 72.5 46 72.5C57.5 72.5 67 67.5 67 62V45"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-[#0F2F22] dark:stroke-[#F4F1E6]"
              />
              <motion.g
                initial={false}
                animate={
                  isOpened && !shouldReduceMotion
                    ? { y: -8, rotate: -4 }
                    : { y: 0, rotate: 0 }
                }
                style={{ originX: '46px', originY: '38px' }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              >
                <path
                  d="M46 21L12 37.5L46 54L80 37.5L46 21Z"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="stroke-[#0F2F22] dark:stroke-[#F4F1E6] fill-[#F8F6ED] dark:fill-[#0A1711]"
                />
                <path
                  d="M73 41V61"
                  stroke="#D4A94E"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <circle cx="73" cy="65" r="3.4" fill="#D4A94E" />
              </motion.g>

              <motion.path
                d="M74 9L77 17L85 20L77 23L74 31L71 23L63 20L71 17L74 9Z"
                fill="#D4A94E"
                initial={shouldReduceMotion ? { opacity: 1, scale: 1 } : { opacity: 0.4, scale: 0.75 }}
                animate={
                  isOpened
                    ? { opacity: 1, scale: 1.12, rotate: 0 }
                    : { opacity: 0.45, scale: 0.8, rotate: -12 }
                }
                style={{ originX: '74px', originY: '20px' }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>
          </motion.div>
        )}

        {/* Phase 2: Editorial Launch Layout inspired by reference mockup (Image up top + copy + Get Started + voiceover) */}
        {isRevealed && (
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
            {/* Rounded Top/Left Student Editorial Photo */}
            <motion.div
              initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6"
            >
              <div className="rounded-3xl overflow-hidden border border-[#E3E7DB] dark:border-[#233F32] bg-[#E8EFE3] dark:bg-[#162E23] shadow-sm">
                <ImageWithFallback
                  src="/src/assets/images/welcome_students_workshop_1795779547728.jpg"
                  alt="Smiling university student collaborating with peers around laptops"
                  aspectClassName="aspect-[16/11] sm:aspect-[4/3]"
                  className="w-full h-full object-cover object-left"
                  priority
                />
              </div>
            </motion.div>

            {/* Right / Lower Editorial Copy + Get Started + Voiceover */}
            <div className="lg:col-span-6 flex flex-col items-start text-left">
              <motion.div
                initial={shouldReduceMotion ? { opacity: 1, x: 0 } : { opacity: 0, x: -32 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="w-full"
              >
                <BrandMark variant="lockup" tone="auto" size="md" />

                <p className="mt-5 text-xs font-medium text-[#5E8066] dark:text-[#D4A94E] tracking-wide">
                  Welcome to something more
                </p>

                <h1 className="mt-2 font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.12] text-[#0F2F22] dark:text-[#F4F1E6] text-balance">
                  Find opportunities beyond class.
                </h1>
              </motion.div>

              <motion.p
                initial={shouldReduceMotion ? { opacity: 1, x: 0 } : { opacity: 0, x: 28 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="mt-3 text-sm sm:text-base text-[#66746A] dark:text-[#A5B8AC] leading-relaxed max-w-md"
              >
                Discover what&apos;s happening, find where you fit in, and take the next step—without needing to know the right person first.
              </motion.p>

              <motion.div
                initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
                className="mt-6 flex flex-col items-start gap-3 w-full sm:w-auto"
              >
                <button
                  type="button"
                  onClick={handleGetStarted}
                  className="group w-full sm:w-auto inline-flex items-center justify-center gap-2.5 min-h-[50px] px-7 py-3.5 rounded-2xl bg-[#0F2F22] dark:bg-[#D4A94E] text-[#F8F6ED] dark:text-[#0A1711] text-sm sm:text-base font-semibold hover:bg-[#173E2E] dark:hover:bg-[#E1BA66] active:scale-[0.99] transition-all shadow-sm"
                >
                  <span>Get Started</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  onClick={handleExploreWithoutPrefs}
                  className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-medium text-[#0F2F22] dark:text-[#F4F1E6] hover:text-[#5E8066] dark:hover:text-[#D4A94E] transition-colors"
                >
                  <span>Explore without preferences</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </motion.div>
            </div>
          </div>
        )}

        {/* Automated Voiceover active immediately upon entering the site */}
        <div className={`w-full max-w-5xl mt-6 flex ${isRevealed ? 'justify-start lg:justify-end' : 'justify-center'}`}>
          <BrandAudioPlayer
            preload
            autoPlay
            compact
          />
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 w-full max-w-5xl mx-auto text-center text-xs text-[#66746A] dark:text-[#A5B8AC] pt-2">
        University of Lagos student opportunity discovery · No account required
      </footer>
    </div>
  );
};
