import React from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';

export const AboutPage: React.FC<{ unreadCount?: number }> = ({
  unreadCount = 0,
}) => {
  const { savedIds } = useAppStorage();

  return (
    <AppShell
      pageTitle="About"
      savedCount={savedIds.length}
      unreadCount={unreadCount}
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        <header>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#5E8066] dark:text-[#8FB89A]">
            Beyond the Classroom
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6]">
            You don&apos;t have to be everywhere to know what&apos;s possible.
          </h1>
        </header>

        <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-6 sm:p-8 space-y-5 text-sm sm:text-base text-[#17251D]/90 dark:text-[#F4F1E6]/90 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
              Why this exists
            </h2>
            <p>
              Student events, volunteering drives, internships, scholarships, competitions, and campus workshops are often scattered across WhatsApp forwards, faculty noticeboards, and social feeds. Beyond the Classroom brings them into one calm, searchable place—starting with University of Lagos students—with explicit West Africa Time (WAT) deadlines and official next-step links.
            </p>
          </section>

          <section className="space-y-2 pt-3 border-t border-[#E3E7DB] dark:border-[#233F32]">
            <h2 className="font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
              Data integrity &amp; honest badges
            </h2>
            <p>
              Starter listings inspired by the product brief are explicitly labelled as <strong>Sample / Demo Data</strong>. Listings posted through{' '}
              <Link
                to="/post"
                className="text-[#0F2F22] dark:text-[#D4A94E] underline"
              >
                Post Opportunity
              </Link>{' '}
              publish immediately to the live feed as <strong>Community Post</strong> entries while keeping private contact details hidden and remaining open to moderator verification.
            </p>
          </section>

          <section className="space-y-2 pt-3 border-t border-[#E3E7DB] dark:border-[#233F32]">
            <h2 className="font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
              Privacy-first personalisation
            </h2>
            <p>
              Public browsing requires no account, matric number, or sign-up. Your selected interests, saved bookmarks, and read states live locally in your browser.
            </p>
          </section>

          <section className="space-y-2 pt-3 border-t border-[#E3E7DB] dark:border-[#233F32]">
            <h2 className="font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
              What is active vs roadmap
            </h2>
            <ul className="list-disc list-inside space-y-1 text-sm text-[#66746A] dark:text-[#A5B8AC]">
              <li>Active: Opportunity discovery, search/filters, WAT deadlines, local bookmarks, record-driven in-app updates, live community posting, issue reporting, and protected moderator review.</li>
              <li>Future Roadmap (not currently active): Automated 7:00 AM WAT lawful source ingestion, browser push alert subscriptions, and cross-device account sync.</li>
            </ul>
            <div className="pt-2">
              <Link
                to="/future"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:underline"
              >
                Explore the visual Future &amp; App Info showcase →
              </Link>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
};
