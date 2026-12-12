import React from 'react';
import { FileText, Lock } from 'lucide-react';
import scholarshipStudyImg from '../assets/images/hero_scholarship_study_1795779550715.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { PageHeroBanner } from '../components/PageHeroBanner.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';

export const LegalPage: React.FC = () => {
  const { savedIds } = useAppStorage();

  return (
    <AppShell pageTitle="Privacy & Terms" savedCount={savedIds.length} transparentHero={true}>
      <PageHeroBanner
        withNavOffset
        compact
        scrimVariant="gold"
        imageSrc={scholarshipStudyImg}
        imageAlt="Academic library study table in calm natural lighting"
        eyebrow="Transparency & Governance"
        title="Privacy Policy & Terms of Use"
        subtitle="Clear, student-friendly commitments on local data, contributor privacy, and third-party application portals."
      />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-10">

        <section
          id="privacy"
          className="rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-6 sm:p-8 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5 text-[#173D32] dark:text-[#D8C39E]" />
            <h2 className="font-display text-xl font-semibold text-[#242A26] dark:text-[#F4EFE7]">
              Privacy Policy
            </h2>
          </div>
          <div className="space-y-3 text-sm text-[#747C75] dark:text-[#A6B5AC] leading-relaxed">
            <p>
              <strong>Local device storage:</strong> Interests, saved bookmarks, tracker statuses, prep checklists, and optional profile fields stay locally in your browser&apos;s storage unless you explicitly subscribe to the email digest or register as a contributor.
            </p>
            <p>
              <strong>Email digest consent:</strong> Newsletter subscriptions require explicit permission and can be cancelled in one click from Profile or any digest section.
            </p>
            <p>
              <strong>Contributor accounts:</strong> Passwords are hashed using cryptographic <code>scrypt</code> salts. Contributor contact emails are visible only to moderators for verification and never displayed on public opportunity cards.
            </p>
          </div>
        </section>

        <section
          id="terms"
          className="rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-6 sm:p-8 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-[#173D32] dark:text-[#D8C39E]" />
            <h2 className="font-display text-xl font-semibold text-[#242A26] dark:text-[#F4EFE7]">
              Terms of Use
            </h2>
          </div>
          <div className="space-y-3 text-sm text-[#747C75] dark:text-[#A6B5AC] leading-relaxed">
            <p>
              <strong>External application links:</strong> Beyond the Classroom links directly to official organiser or university application pages. Always double-check final eligibility criteria, dates, and fees on the external host portal before submitting personal documents.
            </p>
            <p>
              <strong>AI assistant guidance:</strong> The Opportunity Assistant summarises stored listing metadata to help you prepare. It does not alter official eligibility rules or act as legal/admissions advice.
            </p>
            <p>
              <strong>Contributor accuracy:</strong> Contributors agree to submit only authentic public opportunities with accurate official source URLs and without sharing private contact details without permission.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
};
