import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Compass,
  FileText,
  FolderGit2,
  MessageSquare,
  PenTool,
  Users,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';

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
  const [selectedId, setSelectedId] = useState<string>(PREP_GUIDES[0].id);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  const activeGuide = PREP_GUIDES.find((g) => g.id === selectedId) || PREP_GUIDES[0];

  const toggleItem = (key: string) => {
    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <AppShell pageTitle="Resources" savedCount={savedIds.length}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        <div className="max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>Student Preparation Companion</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#242A26] dark:text-[#F4EFE7]">
            Learning &amp; Preparation Guides
          </h1>
          <p className="text-sm sm:text-base text-[#747C75] dark:text-[#A6B5AC] leading-relaxed">
            Practical checklists and frameworks so you know what to prepare before you click Apply.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Guide Selector */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            {PREP_GUIDES.map((guide) => {
              const Icon = guide.icon;
              const active = guide.id === activeGuide.id;
              return (
                <button
                  key={guide.id}
                  type="button"
                  onClick={() => setSelectedId(guide.id)}
                  className={`flex items-start gap-3.5 p-4 rounded-2xl border text-left transition-colors ${
                    active
                      ? 'border-[#173D32] bg-[#173D32] text-[#F7EFE6] dark:border-[#D8C39E] dark:bg-[#173128]'
                      : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#242A26] dark:text-[#F4EFE7] hover:border-[#173D32]/50'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-[#F7EFE6]/15 text-[#D8C39E]'
                        : 'bg-[#DCE6DA]/70 dark:bg-[#0B1A15] text-[#173D32] dark:text-[#D8C39E]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-sm font-semibold">{guide.title}</h2>
                    <p
                      className={`mt-1 text-xs line-clamp-2 ${
                        active ? 'text-[#DCE6DA]/90' : 'text-[#747C75] dark:text-[#A6B5AC]'
                      }`}
                    >
                      {guide.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Guide Reader */}
          <section className="lg:col-span-7 rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-6 sm:p-8 space-y-6 lg:sticky lg:top-20">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#173D32] dark:text-[#D8C39E]">
                <activeGuide.icon className="w-4 h-4" />
                <span>Actionable Guide</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-[#242A26] dark:text-[#F4EFE7]">
                {activeGuide.title}
              </h2>
              <p className="text-sm text-[#747C75] dark:text-[#A6B5AC] leading-relaxed">
                {activeGuide.summary}
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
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
                      className="w-full min-h-[44px] flex items-start gap-3 p-3 rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15]/60 text-left text-sm text-[#242A26] dark:text-[#F4EFE7]"
                    >
                      <CheckCircle2
                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                          done
                            ? 'text-[#256D4E] dark:text-[#7FD1A7]'
                            : 'text-[#747C75]/50 dark:text-[#A6B5AC]/40'
                        }`}
                      />
                      <span className={done ? 'line-through opacity-65' : ''}>{step}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#DCE6DA]/55 dark:bg-[#173128] p-4 space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                Practical Template
              </p>
              <p className="text-sm text-[#242A26] dark:text-[#F4EFE7] leading-relaxed">
                {activeGuide.templateTip}
              </p>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <Link
                to={activeGuide.categoryLink}
                className="min-h-[44px] px-5 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-sm font-semibold inline-flex items-center gap-2"
              >
                <span>Browse related opportunities</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/tracker"
                className="text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] hover:underline"
              >
                Open Deadline Tracker →
              </Link>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
};
