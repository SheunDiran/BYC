import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  User,
} from 'lucide-react';
import scholarshipStudyImg from '../assets/images/hero_scholarship_study_1795779550715.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { OpportunityAssistant } from '../components/OpportunityAssistant.tsx';
import { PageHeroBanner } from '../components/PageHeroBanner.tsx';
import { ScrollReveal } from '../components/ScrollReveal.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchOpportunities } from '../lib/api.ts';
import { formatDeadlineSummary } from '../lib/dates.ts';
import { deriveInAppUpdates } from '../lib/updates.ts';
import type { Opportunity } from '../shared/types.ts';

export const AssistantPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { preferences, profile, saveProfile, savedIds, readUpdateIds } = useAppStorage();

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>(
    searchParams.get('opportunity') || ''
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchOpportunities({ includeClosed: false, sort: 'closing_soon', limit: 100 })
      .then((list) => {
        if (!active) return;
        setOpportunities(list);
        if (list.length > 0) {
          const requested = searchParams.get('opportunity');
          const match = requested && list.find((o) => o.slug === requested);
          setSelectedSlug(match ? match.slug : list[0].slug);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [searchParams]);

  const unreadCount = useMemo(() => {
    const items = deriveInAppUpdates(opportunities, savedIds, preferences);
    return items.filter((item) => !readUpdateIds.includes(item.id)).length;
  }, [opportunities, savedIds, preferences, readUpdateIds]);

  const selectedOpportunity = useMemo(
    () => opportunities.find((o) => o.slug === selectedSlug) || opportunities[0] || null,
    [opportunities, selectedSlug]
  );

  const handleSelectChange = (slug: string) => {
    setSelectedSlug(slug);
    setSearchParams({ opportunity: slug }, { replace: true });
  };

  return (
    <AppShell
      pageTitle="Beyond AI"
      unreadCount={unreadCount}
      savedCount={savedIds.length}
      transparentHero={true}
    >
      <PageHeroBanner
        withNavOffset
        scrimVariant="midnight"
        imageSrc={scholarshipStudyImg}
        imageAlt="Student preparing applications and checking eligibility notes"
        eyebrow="Beyond AI · Opportunity Intelligence Assistant"
        title="Know where you stand before you apply."
        subtitle="Select any opportunity below to check stated eligibility, spot missing documents, and plan tailored preparation steps—grounded strictly in listing facts and consented profile context."
        compact
        rightSlot={
          <Link
            to="/profile"
            className="min-h-[44px] px-4 rounded-xl bg-[#FFFFFF] text-[#0B221B] text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#F0FDFA] transition-colors"
          >
            <User className="w-4 h-4" aria-hidden="true" />
            <span>Update Student Profile</span>
          </Link>
        }
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 4 cols */}
          <aside className="lg:col-span-4 space-y-5">
            <ScrollReveal>
              <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 space-y-3">
                <label
                  htmlFor="assistant-opportunity-select"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]"
                >
                  1. Choose Opportunity
                </label>
                {loading ? (
                  <div className="h-11 rounded-xl bg-[#F8FAFC] dark:bg-[#111424] animate-pulse" />
                ) : (
                  <select
                    id="assistant-opportunity-select"
                    value={selectedOpportunity?.slug || ''}
                    onChange={(e) => handleSelectChange(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs sm:text-sm font-medium text-[#18181B] dark:text-[#F4F6FF]"
                  >
                    {opportunities.map((opp) => (
                      <option key={opp.id} value={opp.slug}>
                        {opp.title} ({opp.category})
                      </option>
                    ))}
                  </select>
                )}

                {selectedOpportunity && (
                  <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#2E325C] space-y-2 text-xs text-[#52525B] dark:text-[#B9BFE3]">
                    <p className="font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                      {selectedOpportunity.organiser} · {selectedOpportunity.institution}
                    </p>
                    <p>
                      <strong>Eligibility:</strong> {selectedOpportunity.eligibility}
                    </p>
                    <p className="font-mono text-[#0F766E] dark:text-[#5EEAD4]">
                      {formatDeadlineSummary(
                        selectedOpportunity.deadline_at,
                        selectedOpportunity.status
                      )}
                    </p>
                    <Link
                      to={`/opportunities/${selectedOpportunity.slug}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline pt-1"
                    >
                      <span>Open full listing</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </section>
            </ScrollReveal>

            <ScrollReveal delay={0.05}>
              <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                    2. Consented Profile Context
                  </p>
                  <ShieldCheck className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                </div>

                <div className="space-y-1.5 text-xs text-[#52525B] dark:text-[#B9BFE3]">
                  <p>
                    <strong className="text-[#18181B] dark:text-[#F4F6FF]">Course &amp; Level:</strong>{' '}
                    {profile.course || profile.academicLevel
                      ? `${profile.course || 'Course unset'} · ${profile.academicLevel || 'Level unset'}`
                      : 'Not added yet'}
                  </p>
                  <p>
                    <strong className="text-[#18181B] dark:text-[#F4F6FF]">Skills:</strong>{' '}
                    {profile.skills.length > 0 ? profile.skills.join(', ') : 'Not added yet'}
                  </p>
                  <p>
                    <strong className="text-[#18181B] dark:text-[#F4F6FF]">Experience / Projects:</strong>{' '}
                    {profile.workExperience ||
                    profile.volunteeringExperience ||
                    profile.projectsCompleted ||
                    profile.leadershipExperience
                      ? 'Added on this device'
                      : 'Optional — add gradually in Profile'}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={profile.aiConsentGranted}
                  onClick={() =>
                    saveProfile({ aiConsentGranted: !profile.aiConsentGranted })
                  }
                  className={`w-full min-h-[42px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                    profile.aiConsentGranted
                      ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] dark:bg-[#111424] dark:text-[#5EEAD4]'
                      : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] text-[#18181B] dark:text-[#F4F6FF]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {profile.aiConsentGranted
                      ? 'Profile Consent Active'
                      : 'Grant Consent to Use Profile'}
                  </span>
                </button>

                <Link
                  to="/profile"
                  className="block text-center text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline pt-1"
                >
                  Manage skills, experience &amp; CV import →
                </Link>
              </section>
            </ScrollReveal>
          </aside>

          {/* Right 8 cols */}
          <div className="lg:col-span-8">
            {selectedOpportunity ? (
              <OpportunityAssistant
                key={selectedOpportunity.id}
                opportunityId={selectedOpportunity.id}
                opportunityTitle={selectedOpportunity.title}
              />
            ) : (
              <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] p-8 text-center text-sm text-[#52525B]">
                Loading opportunities for Beyond AI...
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
