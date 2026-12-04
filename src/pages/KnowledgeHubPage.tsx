import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Compass,
  Film,
  Headphones,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { AppShell } from '../components/AppShell.tsx';
import { KNOWLEDGE_MEDIA_MAP } from '../components/knowledge/knowledgeMedia.ts';
import { KNOWLEDGE_ARTICLES } from '../data/knowledgeArticles.ts';
import { useAppStorage } from '../hooks/useAppStorage.ts';

export const KnowledgeHubPage: React.FC = () => {
  const { savedIds } = useAppStorage();
  const shouldReduceMotion = useReducedMotion();
  const leadArticle = KNOWLEDGE_ARTICLES[0];
  const coverImg = KNOWLEDGE_MEDIA_MAP[leadArticle.coverImageKey];

  return (
    <AppShell pageTitle="Knowledge Hub" savedCount={savedIds.length}>
      {/* Editorial Knowledge Hub Header */}
      <section className="relative overflow-hidden bg-[#06231B] text-[#FFFFFF] border-b border-[#0D3B2E]">
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
          <img
            src={coverImg.src}
            alt=""
            className="w-full h-full object-cover opacity-30"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#06231B]/95 via-[#06231B]/85 to-[#06231B]/65" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="max-w-3xl space-y-4">
            <p className="text-xs font-semibold tracking-wide text-[#5EEAD4]">
              Beyond the Classroom · Knowledge Hub
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-balance">
              Stories, ideas, and visual guides built for young leaders.
            </h1>
            <p className="text-sm sm:text-base text-[#D1FAE5]/90 leading-relaxed max-w-2xl">
              Explore interactive editorial features in three synchronized ways: long-form reading, studio voice narration, or full-screen documentary storytelling.
            </p>
          </div>
        </div>
      </section>

      {/* Flagship Feature Article */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-12">
        <motion.article
          initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-3xl border border-[#E7E2D8] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-xs"
        >
          <div className="lg:col-span-5 relative min-h-[260px] bg-[#06231B]">
            <img
              src={coverImg.src}
              alt={coverImg.alt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#06231B]/80 via-[#06231B]/20 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 text-[#FFFFFF] space-y-1">
              <p className="text-xs font-mono text-[#A7F3D0]">
                {leadArticle.publishedLabel}
              </p>
              <p className="font-display text-lg font-bold leading-snug">
                &ldquo;{leadArticle.openingHookQuestion}&rdquo;
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#52525B] dark:text-[#B9BFE3]">
                <span className="font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                  {leadArticle.categoryLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  {leadArticle.readingTimeMinutes} min read
                </span>
                <span aria-hidden="true">·</span>
                <span>{leadArticle.sections.length} Interactive Chapters</span>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B] dark:text-[#FFFFFF] leading-tight">
                {leadArticle.title}
              </h2>

              <p className="text-sm sm:text-base text-[#18181B]/90 dark:text-[#E2E8F0] leading-relaxed">
                {leadArticle.subtitle}
              </p>

              <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                {leadArticle.editorialDescription}
              </p>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#2E325C] flex flex-wrap items-center gap-3">
              <Link
                to={`/knowledge/${leadArticle.slug}`}
                className="min-h-[46px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>Read Article</span>
              </Link>

              <Link
                to={`/knowledge/${leadArticle.slug}?mode=listen`}
                className="min-h-[46px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] hover:border-[#0F766E] text-[#18181B] dark:text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Headphones className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                <span>Listen Along</span>
              </Link>

              <Link
                to={`/knowledge/${leadArticle.slug}?mode=cinematic`}
                className="min-h-[46px] px-4 rounded-xl bg-[#06231B] hover:bg-[#0B352A] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Film className="w-4 h-4 text-[#FF6B4A]" aria-hidden="true" />
                <span>Cinematic Experience</span>
              </Link>
            </div>
          </div>
        </motion.article>

        {/* Practical Companion Connection */}
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FBF9F5] dark:bg-[#171B30] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>Application Preparation Guides</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#18181B] dark:text-[#FFFFFF]">
              Ready to step into real scholarships, internships, events, or volunteering?
            </h2>
            <p className="text-sm text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
              Pair long-form leadership ideas with live opportunities and practical preparation checklists across Beyond the Classroom.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/resources"
              className="min-h-[44px] px-5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] hover:border-[#0F766E] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <span>Preparation Guides</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/opportunities"
              className="min-h-[44px] px-5 rounded-xl bg-[#18181B] dark:bg-[#0F766E] text-[#FFFFFF] hover:bg-[#0F766E] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <span>Explore Opportunities</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
};
