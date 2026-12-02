import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, HelpCircle, Mail, ShieldCheck } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';

export const AboutPage: React.FC = () => {
  const { savedIds } = useAppStorage();

  return (
    <AppShell pageTitle="About & Support" savedCount={savedIds.length}>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-10">
        <header className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
            Mission &amp; Verification Standards
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#242A26] dark:text-[#F4EFE7]">
            Built so students never miss opportunities because they heard too late.
          </h1>
          <p className="text-sm sm:text-base text-[#747C75] dark:text-[#A6B5AC] leading-relaxed">
            Valuable internships, scholarships, hackathons, fellowships, and campus workshops are scattered across group chats, noticeboards, and disparate portals. Beyond the Classroom brings them into one verified student companion across institutions.
          </p>
        </header>

        <section className="rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#173D32] dark:text-[#D8C39E]" />
            <h2 className="font-display text-xl font-semibold text-[#242A26] dark:text-[#F4EFE7]">
              How we keep data honest
            </h2>
          </div>
          <ul className="space-y-3 text-sm text-[#747C75] dark:text-[#A6B5AC] leading-relaxed">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#256D4E] dark:text-[#7FD1A7] shrink-0 mt-1" />
              <span>
                <strong>Sample vs Verified distinction:</strong> Starter demo entries are clearly tagged as <em>Sample Demo</em>. Only listings reviewed against an official URL carry a <em>Source Verified</em> date.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#256D4E] dark:text-[#7FD1A7] shrink-0 mt-1" />
              <span>
                <strong>Moderated contributor workflow:</strong> Community posts enter a pending queue and require moderator checks before appearing publicly.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#256D4E] dark:text-[#7FD1A7] shrink-0 mt-1" />
              <span>
                <strong>Automatic deadline expiry:</strong> Past-deadline items move automatically out of open discovery feeds so you never waste effort on closed applications.
              </span>
            </li>
          </ul>
        </section>

        <section
          id="help"
          className="rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-6 sm:p-8 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-[#173D32] dark:text-[#D8C39E]" />
            <h2 className="font-display text-xl font-semibold text-[#242A26] dark:text-[#F4EFE7]">
              Help &amp; Support
            </h2>
          </div>
          <div className="space-y-3 text-sm text-[#747C75] dark:text-[#A6B5AC]">
            <p>
              <strong>Do I need an account to explore or save?</strong> No. Discovering opportunities, picking interests, bookmarking, and tracking deadlines work privately on your browser without sign-up.
            </p>
            <p>
              <strong>How do I post an opportunity?</strong> Visit the{' '}
              <Link to="/contribute" className="font-semibold text-[#173D32] dark:text-[#D8C39E] underline">
                Contribute Portal
              </Link>{' '}
              to register as a verified club or organisation contributor and submit listings for review.
            </p>
          </div>
        </section>

        <section
          id="contact"
          className="rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#173D32] text-[#F7EFE6] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D8C39E]">
              <Mail className="w-4 h-4" />
              <span>Contact &amp; Corrections</span>
            </div>
            <p className="text-sm text-[#DCE6DA]/90">
              Spotted an expired link or want your university society onboarded? Flag any listing directly or use the Contributor Portal.
            </p>
          </div>
          <Link
            to="/contribute"
            className="min-h-[44px] px-5 rounded-xl bg-[#E9DDCB] text-[#102C25] text-xs font-semibold inline-flex items-center justify-center shrink-0"
          >
            Open Contributor Portal
          </Link>
        </section>
      </div>
    </AppShell>
  );
};
