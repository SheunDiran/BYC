import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, HelpCircle, Mail, ShieldCheck } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { AppShell } from '../components/AppShell.tsx';
import { useWaitlistModal } from '../context/WaitlistContext.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';

export const AboutPage: React.FC = () => {
  const { savedIds } = useAppStorage();
  const { openWaitlistModal } = useWaitlistModal();
  const shouldReduceMotion = useReducedMotion();

  return (
    <AppShell pageTitle="About & Support" savedCount={savedIds.length}>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <motion.header
          initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-3"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
            Mission &amp; Verification Standards
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#18181B] dark:text-[#FFFFFF]">
            Built so students never miss opportunities because they heard too late.
          </h1>
          <p className="text-sm sm:text-base text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
            Scholarships, internships, hackathons, fellowships, and workshops are scattered across group chats and portals. Beyond the Classroom gathers them into one verified student companion.
          </p>
        </motion.header>

        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 sm:p-8 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" />
            <h2 className="font-display text-xl font-semibold text-[#18181B] dark:text-[#FFFFFF]">
              How we keep listings honest
            </h2>
          </div>
          <ul className="space-y-3 text-sm text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-1" />
              <span>
                <strong>Source Verified:</strong> Every published opportunity carries its official organiser portal link and a <em>Source Verified</em> audit date.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-1" />
              <span>
                <strong>Moderated queue:</strong> Community submissions undergo review before appearing publicly.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-1" />
              <span>
                <strong>Automatic deadline expiry:</strong> Closed opportunities automatically step out of active discovery feeds.
              </span>
            </li>
          </ul>
        </motion.section>

        <motion.section
          id="help"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] p-6 sm:p-8 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" />
            <h2 className="font-display text-xl font-semibold text-[#18181B] dark:text-[#FFFFFF]">
              Help &amp; Support
            </h2>
          </div>
          <div className="space-y-3 text-sm text-[#52525B] dark:text-[#B9BFE3]">
            <p>
              <strong>Do I need an account?</strong> No. Discovering opportunities, exploring Knowledge Hub stories, browsing campus events, and bookmarking work immediately in your browser.
            </p>
            <p>
              <strong>How do I post an opportunity?</strong> Visit the{' '}
              <Link to="/contribute" className="font-semibold text-[#0F766E] dark:text-[#5EEAD4] underline">
                Contribute Portal
              </Link>{' '}
              to submit listings for review.
            </p>
          </div>
        </motion.section>

        <motion.section
          id="contact"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-3xl border border-[#0F766E] bg-[#0F766E] text-[#FFFFFF] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#CCFBF1]">
              <Mail className="w-4 h-4" />
              <span>Contact &amp; Corrections</span>
            </div>
            <p className="text-sm text-[#ECFDF5]">
              Spotted an expired link or want your university society onboarded? Flag any listing or open the Contributor Portal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openWaitlistModal('about_waitlist')}
              className="min-h-[44px] px-4 rounded-xl bg-[#FF6B4A] hover:bg-[#E85738] text-[#FFFFFF] text-xs font-semibold inline-flex items-center justify-center transition-colors"
            >
              Join the Waitlist
            </button>
            <Link
              to="/contribute"
              className="min-h-[44px] px-5 rounded-xl bg-[#FFFFFF] text-[#0F766E] hover:bg-[#F0FDFA] text-xs font-semibold inline-flex items-center justify-center transition-colors"
            >
              Open Contributor Portal
            </Link>
          </div>
        </motion.section>
      </div>
    </AppShell>
  );
};
