import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BrandAudioPlayer } from '../components/BrandAudioPlayer.tsx';
import { BrandMark } from '../components/BrandMark.tsx';
import { ThemeToggle } from '../components/ThemeToggle.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';

const SLIDES = [
  {
    step: '01',
    title: 'Discover what’s happening',
    copy: 'Events, workshops, volunteering, internships, scholarships, and student competitions organised in one calm feed.',
  },
  {
    step: '02',
    title: 'Find where you fit',
    copy: 'Choose your categories and topical interests locally—no student account, matric number, or sign-up needed.',
  },
  {
    step: '03',
    title: 'Take the next step',
    copy: 'Inspect eligibility, West Africa Time deadlines, and official announcement links before you apply or register.',
  },
];

export const WelcomePage: React.FC = () => {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { savePreferences } = useAppStorage();
  const [slideIndex, setSlideIndex] = useState(0);

  const handleSkipToHome = () => {
    savePreferences({ onboardingComplete: true });
    navigate('/home');
  };

  const currentSlide = SLIDES[slideIndex];

  return (
    <div className="min-h-screen bg-[#F8F6ED] text-[#17251D] dark:bg-[#0A1711] dark:text-[#F4F1E6] flex flex-col transition-colors duration-200">
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
        <BrandMark variant="lockup" tone="auto" size="sm" />
        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />
          <button
            type="button"
            onClick={handleSkipToHome}
            className="min-h-[44px] px-3 text-sm font-medium text-[#5E8066] dark:text-[#8FB89A] hover:text-[#0F2F22] dark:hover:text-[#F4F1E6] transition-colors"
          >
            Skip
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-4 sm:py-8 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Editorial Photo */}
          <div className="lg:col-span-6 flex">
            <div className="w-full rounded-3xl overflow-hidden border border-[#E3E7DB] dark:border-[#233F32] bg-[#E8EFE3] dark:bg-[#162E23]">
              <img
                src="/src/assets/images/welcome_students_workshop_1795779547728.jpg"
                alt="University students collaborating around laptops and notebooks in a sunlit workshop"
                referrerPolicy="no-referrer"
                className="w-full h-64 sm:h-80 lg:h-full object-cover"
              />
            </div>
          </div>

          {/* Copy + Interactive Swipeable 3-Slide Tour */}
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div>
              <p className="text-xs font-medium tracking-wider uppercase text-[#5E8066] dark:text-[#8FB89A]">
                For University of Lagos students &amp; beyond
              </p>
              <h1 className="mt-3 font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.12] text-[#0F2F22] dark:text-[#F4F1E6] text-balance">
                Find opportunities beyond class.
              </h1>
              <p className="mt-4 text-base text-[#66746A] dark:text-[#A5B8AC] leading-relaxed max-w-xl">
                Stop chasing scattered flyers across group chats. Access structured, searchable student events, volunteering, internships, and scholarships with official next-step links.
              </p>

              {/* Optional User-Initiated Audio Intro */}
              <div className="mt-5">
                <BrandAudioPlayer compact />
              </div>

              {/* 3-State Swipeable Onboarding Slider */}
              <div className="mt-6 rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 sm:p-6 overflow-hidden">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-[#5E8066] dark:text-[#8FB89A] tabular-nums">
                    {currentSlide.step} / 03
                  </span>
                  <div className="flex items-center gap-1.5" role="tablist" aria-label="Onboarding highlights">
                    {SLIDES.map((s, idx) => (
                      <button
                        key={s.step}
                        type="button"
                        role="tab"
                        aria-selected={slideIndex === idx}
                        aria-label={`Slide ${idx + 1}: ${s.title}`}
                        onClick={() => setSlideIndex(idx)}
                        className="min-h-[32px] px-1 flex items-center justify-center"
                      >
                        <span
                          className={`block h-2 rounded-full transition-all duration-200 ${
                            slideIndex === idx
                              ? 'w-6 bg-[#0F2F22] dark:bg-[#D4A94E]'
                              : 'w-2 bg-[#E3E7DB] dark:bg-[#233F32] hover:bg-[#5E8066]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3 min-h-[88px] flex items-center">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={currentSlide.step}
                      drag={shouldReduceMotion ? false : 'x'}
                      dragConstraints={{ left: 0, right: 0 }}
                      dragElastic={0.2}
                      onDragEnd={(_e, info) => {
                        if (info.offset.x < -50) {
                          setSlideIndex((prev) => (prev + 1) % SLIDES.length);
                        } else if (info.offset.x > 50) {
                          setSlideIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
                        }
                      }}
                      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, x: -10 }}
                      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                      className="w-full cursor-grab active:cursor-grabbing"
                    >
                      <h2 className="font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                        {currentSlide.title}
                      </h2>
                      <p className="mt-1.5 text-sm text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
                        {currentSlide.copy}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="mt-4 pt-3 border-t border-[#E3E7DB] dark:border-[#233F32] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      setSlideIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)
                    }
                    className="min-h-[44px] inline-flex items-center gap-1 text-xs font-medium text-[#66746A] dark:text-[#A5B8AC] hover:text-[#0F2F22] dark:hover:text-[#F4F1E6]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideIndex((prev) => (prev + 1) % SLIDES.length)}
                    className="min-h-[44px] inline-flex items-center gap-1 text-xs font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:underline"
                  >
                    <span>Next highlight</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4">
              <Link
                to="/interests"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] px-6 py-3.5 text-sm font-medium text-[#F8F6ED] dark:text-[#0A1711] hover:bg-[#173E2E] dark:hover:bg-[#E1BA66] transition-colors min-h-[48px]"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={handleSkipToHome}
                className="inline-flex items-center justify-center rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] px-5 py-3.5 text-sm font-medium text-[#17251D] dark:text-[#F4F1E6] hover:bg-[#E8EFE3] dark:hover:bg-[#162E23] transition-colors min-h-[48px]"
              >
                Explore without preferences
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
