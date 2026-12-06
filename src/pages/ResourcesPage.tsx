import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileText,
  FolderGit2,
  MessageSquare,
  PenTool,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AppShell } from '../components/AppShell.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchCuratedContentFeed } from '../lib/api.ts';
import type { CuratedContentRecord } from '../shared/types.ts';

interface PrepGuide {
  id: string;
  title: string;
  categoryLink: string;
  icon: React.ComponentType<{ className?: string }>;
  summary: string;
  checklist: string[];
  templateTip: string;
}

const PREP_GUIDES: PrepGuide[] = [
  {
    id: 'cv-prep',
    title: 'CV & Resume Preparation',
    categoryLink: '/opportunities?category=Internships',
    icon: FileText,
    summary:
      'Turn coursework, club roles, and class labs into crisp, one-page impact statements tailored for student roles.',
    checklist: [
      'Keep undergraduate CVs to 1 concise page with clear section hierarchy.',
      'Start every bullet with an action verb and measurable outcome (e.g., "Coordinated 4 campus workshops for 180 peers").',
      'Include course projects, GitHub/portfolio links, and society leadership—not just formal jobs.',
      'Export as PDF named FirstName_LastName_CV.pdf before uploading.',
    ],
    templateTip:
      'Formula: [Action Verb] + [Project/Task] + [Tools/Method] + [Result or Scale].',
  },
  {
    id: 'interview-prep',
    title: 'Interview Preparation',
    categoryLink: '/opportunities?category=Graduate%20Programmes',
    icon: MessageSquare,
    summary:
      'Prepare structured stories using Situation, Task, Action, Result (STAR) so technical and behavioural rounds feel calm.',
    checklist: [
      'Prepare 3 core stories: a team conflict resolved, a tight deadline met, and an initiative you started.',
      'Research the organiser’s recent programmes or mission statement before the call.',
      'Prepare 2 thoughtful questions to ask interviewers at the end.',
    ],
    templateTip:
      'Keep each STAR answer under 90 seconds, spending half the time on your specific actions.',
  },
  {
    id: 'scholarships',
    title: 'Scholarship Application Guides',
    categoryLink: '/opportunities?category=Scholarships%20%26%20Grants',
    icon: Award,
    summary:
      'Organise academic transcripts, referee outreach, and financial or merit statements weeks ahead of deadlines.',
    checklist: [
      'Request official or unofficial transcripts and lecturer references at least 14 days early.',
      'Verify exact CGPA cut-offs, level eligibility, and document file-size limits.',
      'Connect your academic track clearly to the community problem you want to solve.',
    ],
    templateTip:
      'Send referees a 1-paragraph summary of the scholarship and your CV so their letter is specific.',
  },
  {
    id: 'internships',
    title: 'Internship & SIWES Readiness',
    categoryLink: '/opportunities?category=Internships',
    icon: Briefcase,
    summary:
      'Bridge academic study with real workplace expectations across hybrid, remote, and physical placements.',
    checklist: [
      'Prepare your university SIWES / Industrial Training letter early if applying for required placements.',
      'Highlight reliability, written communication, and fast learning alongside technical tools.',
      'Track every submission inside the Beyond the Classroom Deadline Tracker.',
    ],
    templateTip:
      'Follow up politely once 10–14 days after a deadline if no automated timeline was given.',
  },
  {
    id: 'portfolio',
    title: 'Portfolio & Proof-of-Work Building',
    categoryLink: '/opportunities?category=Hackathons',
    icon: FolderGit2,
    summary:
      'Show reviewers what you can build using clean case studies, research briefs, or live weekend prototypes.',
    checklist: [
      'Document 2–3 focused projects showing the problem, your approach, and lessons learned.',
      'Include screenshots, architecture diagrams, or short demo videos that load fast on mobile.',
      'Contribute to hackathons or volunteering initiatives to build real collaborator stories.',
    ],
    templateTip:
      'A clear 3-paragraph README with screenshots beats an undocumented complex repository.',
  },
  {
    id: 'personal-statement',
    title: 'Personal Statement & Essay Tips',
    categoryLink: '/opportunities?category=Fellowships',
    icon: PenTool,
    summary:
      'Write honest, memorable essays for fellowships and competitive grants without generic clichés.',
    checklist: [
      'Open with a specific moment, question, or project rather than a dictionary definition.',
      'Answer every sub-question inside the prompt directly.',
      'Read your draft aloud to catch stiff phrasing and cut filler words by 20%.',
    ],
    templateTip:
      'Structure: Hook & Motivation (20%) -> Evidence & Experience (50%) -> Future Impact & Fit (30%).',
  },
  {
    id: 'networking',
    title: 'Networking & Mentor Outreach',
    categoryLink: '/opportunities?category=Conferences%20%26%20Events',
    icon: Users,
    summary:
      'Build genuine relationships at campus summits, alumni panels, and online workshops without awkwardness.',
    checklist: [
      'Send concise 3-sentence follow-up messages mentioning one specific takeaway from a talk.',
      'Ask focused 15-minute career questions instead of open-ended "can you mentor me?" requests.',
      'Support peers—campus classmates today become collaborators across industries.',
    ],
    templateTip:
      'Keep cold outreach under 100 words with a clear subject line and zero attachments unless invited.',
  },
  {
    id: 'prof-dev',
    title: 'Professional Development Playbook',
    categoryLink: '/opportunities?category=Career%20Development',
    icon: Compass,
    summary:
      'Balance lectures, exams, and extracurricular opportunities steadily across each semester.',
    checklist: [
      'Pick 1–2 deep commitments per semester rather than overcommitting to ten groups.',
      'Block a weekly 30-minute window on Sunday to review your Saved Tracker deadlines.',
      'Reflect after every application—even rejections sharpen your essays and interview stories.',
    ],
    templateTip:
      'Consistency beats last-minute cramming: save early, prepare documents 7 days before closing.',
  },
];

export const ResourcesPage: React.FC = () => {
  const { savedIds } = useAppStorage();
  const shouldReduceMotion = useReducedMotion();
  const [selectedId, setSelectedId] = useState<string>(PREP_GUIDES[0].id);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [curatedResources, setCuratedResources] = useState<CuratedContentRecord[]>([]);

  useEffect(() => {
    fetchCuratedContentFeed()
      .then((feed) => {
        setCuratedResources([...feed.resources, ...feed.articles]);
      })
      .catch(() => {});
  }, []);

  const activeGuide = PREP_GUIDES.find((g) => g.id === selectedId) || PREP_GUIDES[0];

  const toggleItem = (key: string) => {
    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <AppShell pageTitle="Resources" savedCount={savedIds.length}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Student Preparation Companion</span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#18181B] dark:text-[#FFFFFF]">
              Learning &amp; Preparation Guides
            </h1>
            <p className="text-sm sm:text-base text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
              Practical checklists before you click Apply.
            </p>
          </div>
          <Link
            to="/knowledge/leadership-in-motion-sdgs?mode=cinematic"
            className="min-h-[44px] px-4 rounded-xl bg-[#06231B] text-[#FFFFFF] border border-[#0D3B2E] text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#0F766E] transition-colors self-start md:self-auto whitespace-nowrap"
          >
            <span>Open Knowledge Hub Experience</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Featured Knowledge Hub Interactive Documentary Callout */}
        <section className="rounded-3xl border border-[#0D3B2E] bg-[#06231B] text-[#FFFFFF] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#5EEAD4]">
              Featured in Knowledge Hub · Read · Listen · Cinematic Experience
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight">
              Leadership in Motion: Turning the Sustainable Development Goals into Reality
            </h2>
            <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
              Explore the 17 SDGs, the Seven Gemstone Teams, and Purpose to Impact through long-form reading, voice narration, or an interactive documentary.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/knowledge/leadership-in-motion-sdgs"
              className="min-h-[44px] px-5 rounded-xl bg-[#FF6B4A] hover:bg-[#E85738] text-[#FFFFFF] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <span>Experience Article</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/knowledge"
              className="min-h-[44px] px-4 rounded-xl border border-[#FFFFFF]/20 bg-[#0A2E24] hover:border-[#5EEAD4] text-[#FFFFFF] text-xs sm:text-sm font-semibold inline-flex items-center transition-colors whitespace-nowrap"
            >
              Knowledge Hub
            </Link>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            {PREP_GUIDES.map((guide) => {
              const Icon = guide.icon;
              const active = guide.id === activeGuide.id;
              return (
                <button
                  key={guide.id}
                  type="button"
                  onClick={() => setSelectedId(guide.id)}
                  className={`flex items-start gap-3.5 p-4 rounded-2xl border text-left transition-all duration-200 ${
                    active
                      ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF] shadow-sm'
                      : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#18181B] dark:text-[#F4F6FF] hover:border-[#0F766E]/50'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-[#FFFFFF]/20 text-[#FFFFFF]'
                        : 'bg-[#F0FDFA] dark:bg-[#111424] text-[#0F766E] dark:text-[#5EEAD4]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-sm font-semibold">{guide.title}</h2>
                    <p
                      className={`mt-1 text-xs line-clamp-2 ${
                        active ? 'text-[#CCFBF1]' : 'text-[#52525B] dark:text-[#B9BFE3]'
                      }`}
                    >
                      {guide.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.section
              key={activeGuide.id}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 sm:p-8 space-y-6 lg:sticky lg:top-20"
            >
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                  <activeGuide.icon className="w-4 h-4" />
                  <span>Actionable Guide</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#18181B] dark:text-[#FFFFFF]">
                  {activeGuide.title}
                </h2>
                <p className="text-sm text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                  {activeGuide.summary}
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                  Preparation Checklist
                </h3>
                <div className="space-y-2.5">
                  {activeGuide.checklist.map((step, idx) => {
                    const key = `${activeGuide.id}-${idx}`;
                    const done = Boolean(checkedItems[key]);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleItem(key)}
                        aria-pressed={done}
                        className="w-full min-h-[44px] flex items-start gap-3 p-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] text-left text-sm text-[#18181B] dark:text-[#F4F6FF] hover:border-[#0F766E]/45 transition-colors"
                      >
                        <CheckCircle2
                          className={`w-5 h-5 shrink-0 mt-0.5 transition-transform ${
                            done
                              ? 'text-[#0F766E] dark:text-[#5EEAD4] scale-110'
                              : 'text-[#52525B]/40 dark:text-[#B9BFE3]/40'
                          }`}
                        />
                        <span className={done ? 'line-through opacity-65' : ''}>{step}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-[#DDD6FE] dark:border-[#3A357A] bg-[#F5F3FF] dark:bg-[#221E42] p-4 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5B21B6] dark:text-[#C4B5FD]">
                  Practical Template
                </p>
                <p className="text-sm text-[#18181B] dark:text-[#F4F6FF] leading-relaxed">
                  {activeGuide.templateTip}
                </p>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <Link
                  to={activeGuide.categoryLink}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#0D5F59] transition-colors"
                >
                  <span>Browse related opportunities</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/tracker"
                  className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                >
                  Open Deadline Tracker →
                </Link>
              </div>
            </motion.section>
          </AnimatePresence>
        </div>

        {curatedResources.length > 0 && (
          <section className="space-y-4 pt-4 border-t border-[#E2E8F0] dark:border-[#2E325C]">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                Curated Reading &amp; Guides
              </p>
              <h2 className="font-display text-xl font-bold text-[#18181B] dark:text-[#FFFFFF]">
                Editorial Resources
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {curatedResources.map((item) => (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 flex flex-col justify-between gap-3 hover:border-[#0F766E]/50 transition-colors"
                >
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                      {item.tag || item.kind}
                    </p>
                    <h3 className="font-display text-base font-bold text-[#18181B] dark:text-[#FFFFFF] leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#52525B] dark:text-[#B9BFE3] line-clamp-3 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                    <span>Read resource</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
};
