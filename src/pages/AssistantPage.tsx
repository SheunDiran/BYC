import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { OpportunityAssistant } from '../components/OpportunityAssistant.tsx';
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
    fetchOpportunities({ includeClosed: false, sort: 'closing_soon' })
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
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Hero Intro */}
        <section className="rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#173D32] text-[#F7EFE6] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#D8C39E]">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Beyond AI · Opportunity Intelligence Assistant</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Know where you stand before you apply.
            </h1>
            <p className="text-xs sm:text-sm text-[#DCE6DA]/90 leading-relaxed">
              Select any opportunity below to test eligibility, spot missing documents, and get tailored application preparation—powered strictly by listing facts and any local profile details you consent to share.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              to="/profile"
              className="min-h-[44px] px-4 rounded-xl bg-[#E9DDCB] text-[#102C25] text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#FFFBF5] transition-colors"
            >
              <User className="w-4 h-4" aria-hidden="true" />
              <span>Update Student Profile</span>
            </Link>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 4 cols: Opportunity Selector + Profile Readiness Summary */}
          <aside className="lg:col-span-4 space-y-5">
            <section className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3">
              <label
                htmlFor="assistant-opportunity-select"
                className="block text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]"
              >
                1. Choose Opportunity
              </label>
              {loading ? (
                <div className="h-11 rounded-xl bg-[#F7EFE6] dark:bg-[#0B1A15] animate-pulse" />
              ) : (
                <select
                  id="assistant-opportunity-select"
                  value={selectedOpportunity?.slug || ''}
                  onChange={(e) => handleSelectChange(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/60 dark:bg-[#0B1A15] px-3 text-xs sm:text-sm font-medium text-[#242A26] dark:text-[#F4EFE7]"
                >
                  {opportunities.map((opp) => (
                    <option key={opp.id} value={opp.slug}>
                      {opp.title} ({opp.category})
                    </option>
                  ))}
                </select>
              )}

              {selectedOpportunity && (
                <div className="pt-2 border-t border-[#DFD7C8] dark:border-[#214036] space-y-2 text-xs text-[#747C75] dark:text-[#A6B5AC]">
                  <p className="font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                    {selectedOpportunity.organiser} · {selectedOpportunity.institution}
                  </p>
                  <p>
                    <strong>Eligibility:</strong> {selectedOpportunity.eligibility}
                  </p>
                  <p className="font-mono text-[#173D32] dark:text-[#D8C39E]">
                    {formatDeadlineSummary(
                      selectedOpportunity.deadline_at,
                      selectedOpportunity.status
                    )}
                  </p>
                  <Link
                    to={`/opportunities/${selectedOpportunity.slug}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#173D32] dark:text-[#D8C39E] hover:underline pt-1"
                  >
                    <span>Open full listing</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </section>

            {/* Student Context Consent Snapshot */}
            <section className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                  2. Consented Profile Context
                </p>
                <ShieldCheck className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" aria-hidden="true" />
              </div>

              <div className="space-y-1.5 text-xs text-[#747C75] dark:text-[#A6B5AC]">
                <p>
                  <strong className="text-[#242A26] dark:text-[#F4EFE7]">Course &amp; Level:</strong>{' '}
                  {profile.course || profile.academicLevel
                    ? `${profile.course || 'Course unset'} · ${profile.academicLevel || 'Level unset'}`
                    : 'Not added yet'}
                </p>
                <p>
                  <strong className="text-[#242A26] dark:text-[#F4EFE7]">Skills:</strong>{' '}
                  {profile.skills.length > 0 ? profile.skills.join(', ') : 'Not added yet'}
                </p>
                <p>
                  <strong className="text-[#242A26] dark:text-[#F4EFE7]">Experience / Projects:</strong>{' '}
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
                    ? 'border-[#256D4E] bg-[#DCE6DA] text-[#173D32] dark:bg-[#173128] dark:text-[#7FD1A7]'
                    : 'border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/60 dark:bg-[#0B1A15] text-[#242A26] dark:text-[#F4EFE7]'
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
                className="block text-center text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] hover:underline pt-1"
              >
                Manage skills, experience &amp; CV import →
              </Link>
            </section>
          </aside>

          {/* Right 8 cols: Beyond AI Assistant */}
          <div className="lg:col-span-8">
            {selectedOpportunity ? (
              <OpportunityAssistant
                key={selectedOpportunity.id}
                opportunityId={selectedOpportunity.id}
                opportunityTitle={selectedOpportunity.title}
              />
            ) : (
              <div className="rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-8 text-center text-sm text-[#747C75]">
                Loading opportunities for Beyond AI...
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
