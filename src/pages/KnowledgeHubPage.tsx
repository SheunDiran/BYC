import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Compass,
  Download,
  Film,
  Headphones,
  Loader2,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { AppShell } from '../components/AppShell.tsx';
import { KNOWLEDGE_MEDIA_MAP } from '../components/knowledge/knowledgeMedia.ts';
import { KNOWLEDGE_ARTICLES } from '../data/knowledgeArticles.ts';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { downloadKnowledgeArticlePdf } from '../lib/knowledgePdf.ts';

export const KnowledgeHubPage: React.FC = () => {
  const { savedIds } = useAppStorage();
  const shouldReduceMotion = useReducedMotion();
  const leadArticle = KNOWLEDGE_ARTICLES[0];
  const coverImg = KNOWLEDGE_MEDIA_MAP[leadArticle.coverImageKey];
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfSaved, setPdfSaved] = useState(false);

  const handleDownloadPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      await downloadKnowledgeArticlePdf(leadArticle);
      setPdfSaved(true);
      window.setTimeout(() => setPdfSaved(false), 2800);
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <AppShell pageTitle="Knowledge Hub" savedCount={savedIds.length} transparentHero={true}>
      {/* Editorial Knowledge Hub Header */}
      <section className="relative overflow-hidden bg-[#06231B] text-[#FFFFFF] border-b border-[#0D3B2E]">
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
          <img
            src={coverImg.src}
            alt=""
            className="w-full h-full object-cover opacity-35"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#06231B]/95 via-[#06231B]/82 to-[#06231B]/60" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-24 sm:pt-28 pb-12 sm:pb-16">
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
                <span>Read This Fully</span>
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
                <span>Cinematic View</span>
              </Link>

              <button
                type="button"
                disabled={pdfBusy}
                onClick={() => void handleDownloadPdf()}
                className="min-h-[46px] px-4 rounded-xl border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FBF9F5] dark:bg-[#111424] hover:border-[#0F766E] text-[#18181B] dark:text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap disabled:opacity-65"
              >
                {pdfBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                ) : pdfSaved ? (
                  <Check className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                ) : (
                  <Download className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                )}
                <span>
                  {pdfBusy ? 'Creating PDF…' : pdfSaved ? 'PDF Saved' : 'Download PDF'}
                </span>
              </button>
            </div>
          </div>
        </motion.article>

        {/* Animated Editorial Opening Read Preview — Lets visitors read the story tone right on landing */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-3xl border border-[#E7E2D8] dark:border-[#143D30] bg-[#FBF9F5] dark:bg-[#0B221B] p-6 sm:p-10 space-y-6"
        >
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
              Opening Dispatch · Start Reading Here
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917] dark:text-[#FFFFFF] leading-tight">
              {leadArticle.sections[0]?.title}
            </h2>
            <p className="text-sm text-[#57534E] dark:text-[#A7F3D0]/80 leading-relaxed">
              {leadArticle.sections[0]?.introNote}
            </p>
          </div>

          <div className="max-w-3xl space-y-4 text-base sm:text-[17px] leading-[1.78] text-[#292524] dark:text-[#E2E8F0]">
            {leadArticle.sections[0]?.paragraphs.slice(0, 3).map((para, pIdx) => (
              <motion.p
                key={para.id}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.42, delay: pIdx * 0.08 }}
                className={
                  para.pullQuote
                    ? 'font-display text-xl sm:text-2xl font-semibold text-[#0F766E] dark:text-[#5EEAD4] py-2 border-y border-[#D6CEBE] dark:border-[#184436]'
                    : ''
                }
              >
                {para.text}
              </motion.p>
            ))}
          </div>

          {/* Scroll-Revealed 3-Option Experience Selector */}
          <div className="pt-6 border-t border-[#E7E2D8] dark:border-[#143D30] space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                Choose How You Want to Explore the Full Story
              </p>
              <p className="text-sm text-[#57534E] dark:text-[#A7F3D0]/75">
                Continue reading all four interactive chapters, listen with ensemble narration, or step inside the animated documentary world.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Link
                to={`/knowledge/${leadArticle.slug}`}
                className="group rounded-2xl border border-[#D6CEBE] dark:border-[#184436] bg-[#FFFFFF] dark:bg-[#071612] hover:border-[#0F766E] p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5"
              >
                <div className="space-y-2">
                  <span className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-[#0D382B] text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center justify-center">
                    <BookOpen className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#1C1917] dark:text-[#FFFFFF] group-hover:text-[#0F766E] dark:group-hover:text-[#5EEAD4]">
                    1. Read This Fully
                  </h3>
                  <p className="text-xs text-[#57534E] dark:text-[#A7F3D0]/75 leading-relaxed">
                    Full long-form publication with interactive 17 SDGs explorer, Five Ps framework, and leadership diagrams.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center gap-1.5">
                  <span>Open full reading view</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>

              <Link
                to={`/knowledge/${leadArticle.slug}?mode=listen`}
                className="group rounded-2xl border border-[#D6CEBE] dark:border-[#184436] bg-[#FFFFFF] dark:bg-[#071612] hover:border-[#0F766E] p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5"
              >
                <div className="space-y-2">
                  <span className="w-10 h-10 rounded-xl bg-[#F5F3FF] dark:bg-[#1E1B4B] text-[#7C6AF2] dark:text-[#A5B4FC] inline-flex items-center justify-center">
                    <Headphones className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#1C1917] dark:text-[#FFFFFF] group-hover:text-[#0F766E] dark:group-hover:text-[#5EEAD4]">
                    2. Listen Along
                  </h3>
                  <p className="text-xs text-[#57534E] dark:text-[#A7F3D0]/75 leading-relaxed">
                    Multi-voice narrated chapters with live synchronized sentence highlighting and speed control.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center gap-1.5">
                  <span>Start voice narration</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>

              <Link
                to={`/knowledge/${leadArticle.slug}?mode=cinematic`}
                className="group rounded-2xl border border-[#06231B] bg-[#06231B] text-[#FFFFFF] hover:bg-[#0A3429] p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 shadow-sm"
              >
                <div className="space-y-2">
                  <span className="w-10 h-10 rounded-xl bg-[#FF6B4A]/20 text-[#FF6B4A] inline-flex items-center justify-center">
                    <Film className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#FFFFFF]">
                    3. Enter Cinematic View
                  </h3>
                  <p className="text-xs text-[#D1FAE5]/85 leading-relaxed">
                    Full-screen animated documentary experience introducing the world inside each leadership chapter.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#FF6B4A] inline-flex items-center gap-1.5">
                  <span>Launch documentary world</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>
            </div>
          </div>
        </motion.section>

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
