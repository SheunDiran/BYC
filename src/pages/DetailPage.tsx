import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Bookmark,
  Building2,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Flag,
  Gift,
  GraduationCap,
  Mail,
  MapPin,
  MessageCircle,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { ScrollReveal } from '../components/ScrollReveal.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import {
  fetchOpportunities,
  fetchOpportunityBySlug,
  submitIssueReport,
} from '../lib/api.ts';
import {
  downloadOpportunityIcs,
  formatDeadlineSummary,
  formatWatDate,
  formatWatDateTime,
} from '../lib/dates.ts';
import {
  deriveOpportunityFacets,
  findRelatedOpportunities,
  getOpportunityStatusInfo,
} from '../lib/opportunityIntelligence.ts';
import {
  buildWhatsappShareUrl,
  buildXIntentUrl,
  formatOpportunityShareText,
} from '../lib/socialChannels.ts';
import {
  getCategoryPillarBySubcategory,
  TRACKER_STATUSES,
  type Opportunity,
  type TrackerStatus,
} from '../shared/types.ts';

const REPORT_REASONS = [
  'Expired or closed deadline',
  'Broken link',
  'Incorrect or outdated information',
  'Misleading or suspicious listing',
  'Duplicate listing',
  'Wrong category',
  'Other',
];

export const DetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const stateFrom = (location.state as { from?: string } | null)?.from;
  let storedFrom = '/opportunities';
  try {
    storedFrom = window.sessionStorage.getItem('btc_last_explore_url') || '/opportunities';
  } catch {
    storedFrom = '/opportunities';
  }
  const backToExploreUrl = stateFrom || storedFrom;

  const {
    savedIds,
    toggleSavedId,
    getPrepState,
    setTrackerStatus,
    toggleReminder,
    toggleSkillCheck,
    setPrepNote,
    recentlyViewedIds,
    recordRecentlyViewed,
    clearRecentlyViewed,
  } = useAppStorage();

  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  const [catalog, setCatalog] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [reportSending, setReportSending] = useState(false);
  const [reportSuccess, setReportSuccess] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError(null);
    setReportOpen(false);
    setReportSuccess(null);
    setReportError(null);

    fetchOpportunityBySlug(slug)
      .then((opp) => {
        if (!active) return;
        setOpportunity(opp);
        recordRecentlyViewed(opp.id);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error && err.message === 'NOT_FOUND'
              ? 'This opportunity listing was not found or is no longer public.'
              : 'Unable to load opportunity details right now.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, recordRecentlyViewed]);

  // Fetch catalog cleanly for Related Opportunities & Recently Viewed shelves
  useEffect(() => {
    let active = true;
    fetchOpportunities({ includeClosed: false, limit: 150 })
      .then((list) => {
        if (active) setCatalog(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const relatedOpportunities = useMemo(() => {
    if (!opportunity || catalog.length === 0) return [];
    return findRelatedOpportunities(opportunity, catalog, 3);
  }, [opportunity, catalog]);

  const recentlyViewedOthers = useMemo(() => {
    if (!opportunity || recentlyViewedIds.length === 0 || catalog.length === 0) return [];
    const byId = new Map(catalog.map((o) => [o.id, o]));
    return recentlyViewedIds
      .filter((id) => id !== opportunity.id)
      .map((id) => byId.get(id))
      .filter((o): o is Opportunity => Boolean(o))
      .slice(0, 3);
  }, [opportunity, recentlyViewedIds, catalog]);

  if (loading) {
    return (
      <AppShell pageTitle="Loading..." savedCount={savedIds.length}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="h-64 rounded-3xl bg-[#F8FAFC] dark:bg-[#1A1E36]/60 animate-pulse" />
          <div className="h-48 rounded-2xl bg-[#F8FAFC] dark:bg-[#1A1E36]/60 animate-pulse" />
        </div>
      </AppShell>
    );
  }

  if (error || !opportunity) {
    return (
      <AppShell pageTitle="Not found" savedCount={savedIds.length}>
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#18181B] dark:text-[#F4F6FF]">
            Listing unavailable
          </h1>
          <p className="text-sm text-[#52525B] dark:text-[#B9BFE3]">{error}</p>
          <Link
            to={backToExploreUrl}
            className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Explore</span>
          </Link>
        </div>
      </AppShell>
    );
  }

  const isSaved = savedIds.includes(opportunity.id);
  const prep = getPrepState(opportunity.id);
  const statusInfo = getOpportunityStatusInfo(opportunity);
  const isClosed = statusInfo.isClosed;
  const derivedFacets = deriveOpportunityFacets(opportunity);

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/opportunities/${opportunity.slug}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: opportunity.title,
          text: `${opportunity.title} — ${opportunity.organiser}`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareNote('Link copied');
      window.setTimeout(() => setShareNote(null), 2200);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setShareNote('Link copied');
        window.setTimeout(() => setShareNote(null), 2200);
      } catch {
        setShareNote('Copy link from address bar');
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const handleReminder = () => {
    toggleReminder(opportunity.id);
    const exported = downloadOpportunityIcs(opportunity);
    setReminderNotice(
      exported
        ? 'Reminder saved & .ics calendar file downloaded.'
        : 'Reminder saved in your local tracker.'
    );
    window.setTimeout(() => setReminderNotice(null), 3500);
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportSending(true);
    setReportError(null);
    setReportSuccess(null);
    try {
      const res = await submitIssueReport({
        opportunity_id: opportunity.id,
        reason: reportReason,
        details: reportDetails,
      });
      setReportSuccess(res.message);
      setReportDetails('');
    } catch (err) {
      setReportError(
        err instanceof Error ? err.message : 'Unable to send report right now.'
      );
    } finally {
      setReportSending(false);
    }
  };

  return (
    <AppShell pageTitle={opportunity.category} savedCount={savedIds.length}>
      <article className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 pb-24 md:pb-10">
        {/* Back link & utility bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={backToExploreUrl}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Explore</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleSavedId(opportunity.id)}
              aria-pressed={isSaved}
              className={`min-h-[44px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                isSaved
                  ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                  : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#18181B] dark:text-[#F4F6FF]'
              }`}
            >
              <Bookmark
                className="w-4 h-4"
                fill={isSaved ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={handleReminder}
              className={`min-h-[44px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                prep.reminderSet
                  ? 'border-[#0F766E]/40 bg-[#F0FDFA] text-[#0F766E] dark:bg-[#1A1E36] dark:text-[#5EEAD4]'
                  : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#18181B] dark:text-[#F4F6FF]'
              }`}
            >
              <CalendarPlus className="w-4 h-4" aria-hidden="true" />
              <span>{prep.reminderSet ? 'Reminder Set' : 'Set Reminder'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] hover:border-[#0F766E] inline-flex items-center gap-2 transition-colors"
            >
              {shareNote ? (
                <Check className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
              ) : (
                <Share2 className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{shareNote || 'Share'}</span>
            </button>

            {(() => {
              const origin =
                typeof window !== 'undefined'
                  ? window.location.origin
                  : 'https://beyondtheclassroom.app';
              const sharePayload = formatOpportunityShareText(opportunity, origin);
              return (
                <>
                  <a
                    href={buildWhatsappShareUrl(sharePayload.whatsappText)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-3.5 rounded-xl border border-[#16A34A]/35 bg-[#F0FDF4] dark:bg-[#0D2318] text-xs font-semibold text-[#15803D] dark:text-[#86EFAC] hover:border-[#16A34A] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </a>
                  <a
                    href={buildXIntentUrl(sharePayload.xText, sharePayload.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] hover:border-[#0F766E] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Post on X</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </>
              );
            })()}
          </div>
        </div>

        {reminderNotice && (
          <div
            role="status"
            className="rounded-xl border border-[#0F766E]/30 bg-[#F0FDFA] dark:bg-[#1A1E36] px-4 py-3 text-xs font-medium text-[#0F766E] dark:text-[#5EEAD4] flex items-center gap-2"
          >
            <Bell className="w-4 h-4 shrink-0" />
            <span>{reminderNotice}</span>
          </div>
        )}

        {isClosed && (
          <div
            role="status"
            className="rounded-xl border border-[#DC2626]/35 bg-[#FEF2F2] dark:bg-[#2A151B] px-4 py-3 text-xs sm:text-sm font-medium text-[#DC2626] dark:text-[#FCA5A5] flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {opportunity.status === 'cancelled'
                ? 'This opportunity has been marked cancelled by its organiser or moderators. Confirm on the official source before preparing.'
                : `Applications closed${opportunity.deadline_at ? ` on ${formatWatDateTime(opportunity.deadline_at)}` : ''}. This listing remains visible for reference only.`}
            </span>
          </div>
        )}

        {/* Hero Banner + Title Summary */}
        <ScrollReveal>
          <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] overflow-hidden shadow-xs">
            <ImageWithFallback
              src={opportunity.banner_url}
              alt={`${opportunity.title} — ${opportunity.organiser}`}
              category={opportunity.category}
              organiser={opportunity.organiser}
              sourceUrl={opportunity.official_website || opportunity.source_url}
              aspectClassName="aspect-[16/8] sm:aspect-[21/8]"
              priority
            />

            <div className="p-6 sm:p-8 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B] dark:text-[#B9BFE3]">
                <Link
                  to={`/opportunities/category/${getCategoryPillarBySubcategory(opportunity.category).slug}`}
                  className="font-semibold text-[#18181B] dark:text-[#E2E8F0] hover:underline"
                >
                  {getCategoryPillarBySubcategory(opportunity.category).shortTitle}
                </Link>
                <span aria-hidden="true">·</span>
                <Link
                  to={`/opportunities?category=${encodeURIComponent(opportunity.category)}`}
                  className="font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                >
                  {opportunity.category}
                </Link>
                <span aria-hidden="true">·</span>
                <span className={`font-semibold ${statusInfo.toneClass}`}>
                  {statusInfo.lifecycle}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-medium">
                  {opportunity.is_sample
                    ? 'Sample / Demo Data'
                    : opportunity.verified_at
                      ? `Source verified ${formatWatDate(opportunity.verified_at)}`
                      : 'Community reviewed'}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#18181B] dark:text-[#F4F6FF] leading-tight">
                {opportunity.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#52525B] dark:text-[#B9BFE3]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                  <Building2 className="w-4 h-4" aria-hidden="true" />
                  {opportunity.organiser}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4" aria-hidden="true" />
                  {opportunity.institution}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                  {opportunity.mode} ·{' '}
                  {opportunity.opportunity_location?.venue
                    ? `${opportunity.opportunity_location.venue} (${opportunity.location})`
                    : opportunity.location}
                </span>
              </div>

              <p className="text-sm sm:text-base text-[#18181B]/90 dark:text-[#F4F6FF]/90 leading-relaxed max-w-3xl">
                {opportunity.summary}
              </p>

              {opportunity.interest_tags && opportunity.interest_tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs">
                  <span className="text-[#71717A] dark:text-[#94A3B8] font-medium">Tags:</span>
                  {opportunity.interest_tags.map((tag) => (
                    <Link
                      key={tag}
                      to={`/opportunities?tag=${encodeURIComponent(tag)}`}
                      className="font-medium text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>
        </ScrollReveal>

        {/* Main 2-column Detail Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 cols */}
          <div className="lg:col-span-8 space-y-6">
            {/* Key Facts Grid */}
            <ScrollReveal>
              <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8]">
                    Opening Date
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#18181B] dark:text-[#F4F6FF] font-mono tabular-nums">
                    {opportunity.opening_at
                      ? formatWatDate(opportunity.opening_at)
                      : 'Not supplied by source'}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8]">
                    Application Deadline
                  </p>
                  <p
                    className={`mt-1 text-sm font-semibold font-mono tabular-nums ${
                      isClosed
                        ? 'text-[#DC2626] dark:text-[#FCA5A5]'
                        : 'text-[#0F766E] dark:text-[#5EEAD4]'
                    }`}
                  >
                    {opportunity.deadline_at
                      ? formatWatDateTime(opportunity.deadline_at)
                      : statusInfo.lifecycle}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8]">
                    Programme / Event Start
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#18181B] dark:text-[#F4F6FF] font-mono tabular-nums">
                    {opportunity.start_at
                      ? formatWatDateTime(opportunity.start_at)
                      : 'Not supplied by source'}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8]">
                    Cost / Financial Support
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#18181B] dark:text-[#F4F6FF]">
                    {opportunity.benefits_coverage || opportunity.fee || 'Not supplied by source'}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8]">
                    Academic Level
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#18181B] dark:text-[#F4F6FF]">
                    {opportunity.academic_level || derivedFacets.academicLevels.join(', ')}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8]">
                    Funding Classification
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#18181B] dark:text-[#F4F6FF]">
                    {derivedFacets.fundingType}
                  </p>
                </div>

                {opportunity.eligible_countries && opportunity.eligible_countries.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8]">
                      Eligible Countries
                    </p>
                    <p className="mt-1 text-sm font-medium text-[#18181B] dark:text-[#F4F6FF]">
                      {opportunity.eligible_countries.join(', ')}
                    </p>
                  </div>
                )}

                {opportunity.eligible_courses && opportunity.eligible_courses.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8]">
                      Eligible Courses / Disciplines
                    </p>
                    <p className="mt-1 text-sm font-medium text-[#18181B] dark:text-[#F4F6FF]">
                      {opportunity.eligible_courses.join(', ')}
                    </p>
                  </div>
                )}

                {opportunity.age_requirements && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8]">
                      Age Requirement
                    </p>
                    <p className="mt-1 text-sm font-medium text-[#18181B] dark:text-[#F4F6FF]">
                      {opportunity.age_requirements}
                    </p>
                  </div>
                )}

                {opportunity.event_duration && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8]">
                      Duration
                    </p>
                    <p className="mt-1 text-sm font-medium text-[#18181B] dark:text-[#F4F6FF]">
                      {opportunity.event_duration}
                    </p>
                  </div>
                )}

                {opportunity.official_website && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8]">
                      Official Organisation Website
                    </p>
                    <a
                      href={opportunity.official_website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-[#0F766E] dark:text-[#5EEAD4] hover:underline break-all"
                    >
                      <span>{opportunity.official_website}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </section>
            </ScrollReveal>

            {/* About */}
            <ScrollReveal>
              <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 sm:p-6 space-y-3">
                <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                  About this opportunity
                </h2>
                <div className="text-sm sm:text-[15px] text-[#18181B]/90 dark:text-[#F4F6FF]/90 whitespace-pre-line leading-relaxed">
                  {opportunity.description}
                </div>
              </section>
            </ScrollReveal>

            {/* Eligibility & Qualifications */}
            <ScrollReveal>
              <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-[#0F766E] dark:text-[#5EEAD4]" />
                  <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                    Eligibility &amp; required qualifications
                  </h2>
                </div>
                <p className="text-sm font-medium text-[#18181B] dark:text-[#F4F6FF]">
                  {opportunity.eligibility || 'Not supplied by source.'}
                </p>

                {opportunity.qualifications.length > 0 ? (
                  <ul className="space-y-2 text-sm text-[#52525B] dark:text-[#B9BFE3]">
                    {opportunity.qualifications.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2
                          className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#71717A] dark:text-[#94A3B8]">
                    Additional qualifications: Not supplied by source.
                  </p>
                )}
              </section>
            </ScrollReveal>

            {/* Benefits & Preparation Checklist */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <ScrollReveal>
                <section className="h-full rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 sm:p-6 space-y-3">
                  <div className="flex items-center gap-2">
                    <Gift className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                    <h2 className="font-display text-base font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                      Benefits
                    </h2>
                  </div>
                  {opportunity.benefits.length > 0 ? (
                    <ul className="space-y-2 text-sm text-[#52525B] dark:text-[#B9BFE3]">
                      {opportunity.benefits.map((b) => (
                        <li key={b} className="flex items-start gap-2">
                          <span className="text-[#0F766E] dark:text-[#5EEAD4] font-bold">·</span>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-[#71717A] dark:text-[#94A3B8]">
                      Not supplied by source.
                    </p>
                  )}
                </section>
              </ScrollReveal>

              <ScrollReveal delay={0.06}>
                <section className="h-full rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 sm:p-6 space-y-3">
                  <h2 className="font-display text-base font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                    Preparation checklist
                  </h2>
                  {opportunity.required_skills.length > 0 ? (
                    <div className="space-y-2">
                      {opportunity.required_skills.map((skill) => {
                        const checked = prep.checkedSkills.includes(skill);
                        return (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => toggleSkillCheck(opportunity.id, skill)}
                            aria-pressed={checked}
                            className="w-full min-h-[40px] flex items-center gap-2.5 text-left text-sm text-[#18181B] dark:text-[#F4F6FF] py-1"
                          >
                            <span
                              className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                                checked
                                  ? 'bg-[#0F766E] border-[#0F766E] text-[#FFFFFF]'
                                  : 'border-[#CBD5E1] dark:border-[#2E325C]'
                              }`}
                            >
                              {checked && <Check className="w-3.5 h-3.5" />}
                            </span>
                            <span className={checked ? 'line-through opacity-70' : ''}>
                              {skill}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-[#71717A] dark:text-[#94A3B8]">
                      No prerequisites listed by source.
                    </p>
                  )}
                </section>
              </ScrollReveal>
            </div>

            {/* Application Instructions & Required Documents */}
            <ScrollReveal>
              <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 sm:p-6 space-y-4">
                <div className="space-y-1.5">
                  <h2 className="font-display text-base font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                    Application instructions
                  </h2>
                  <p className="text-sm text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                    {opportunity.application_instructions ||
                      'Follow the official registration link below and verify all instructions directly on the organiser portal.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#2E325C] grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                      <span>Required Documents</span>
                    </p>
                    {opportunity.required_documents && opportunity.required_documents.length > 0 ? (
                      <ul className="space-y-1 text-xs text-[#52525B] dark:text-[#B9BFE3]">
                        {opportunity.required_documents.map((doc) => (
                          <li key={doc} className="flex items-start gap-1.5">
                            <span className="text-[#0F766E] dark:text-[#5EEAD4] font-bold">·</span>
                            <span>{doc}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-[#71717A] dark:text-[#94A3B8]">
                        Not specified — check official portal.
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden="true" />
                      <span>Organiser Contact</span>
                    </p>
                    <p className="text-xs text-[#52525B] dark:text-[#B9BFE3] break-words">
                      {opportunity.contact_info?.trim()
                        ? opportunity.contact_info
                        : 'Not provided by source — use the official portal link.'}
                    </p>
                    <p className="text-[11px] font-mono text-[#71717A] dark:text-[#94A3B8] pt-1">
                      Last updated {formatWatDate(opportunity.updated_at)}
                    </p>
                  </div>
                </div>
              </section>
            </ScrollReveal>
          </div>

          {/* Right 4 cols */}
          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
            <section className="rounded-2xl border border-[#0F766E]/25 bg-[#0B2A22] text-[#FFFFFF] p-5 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-mono text-[#5EEAD4]">
                <Clock className="w-4 h-4" aria-hidden="true" />
                <span>
                  {formatDeadlineSummary(opportunity.deadline_at, opportunity.status)}
                </span>
              </div>

              <a
                href={opportunity.registration_url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] px-5 rounded-xl bg-[#FFFFFF] text-[#0B2A22] hover:bg-[#F0FDFA] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>{isClosed ? 'Visit Archived Link' : 'Apply / Official Portal'}</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>

              <a
                href={opportunity.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[42px] px-4 rounded-xl border border-[#FFFFFF]/20 text-xs font-medium text-[#E2E8F0] hover:bg-[#FFFFFF]/10 inline-flex items-center justify-center gap-2 transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-[#5EEAD4]" aria-hidden="true" />
                <span>Inspect Official Source URL</span>
              </a>
            </section>

            {/* Personal Application Tracker */}
            <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                  Your Application Tracker
                </h2>
                <Link
                  to="/tracker"
                  className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                >
                  Open Tracker →
                </Link>
              </div>

              <div>
                <label htmlFor="detail-tracker-status" className="sr-only">
                  Application status
                </label>
                <select
                  id="detail-tracker-status"
                  value={prep.trackerStatus}
                  onChange={(e) =>
                    setTrackerStatus(opportunity.id, e.target.value as TrackerStatus)
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-sm font-medium text-[#18181B] dark:text-[#F4F6FF]"
                >
                  {TRACKER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      Status: {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="detail-prep-note"
                  className="block text-xs font-medium text-[#52525B] dark:text-[#B9BFE3] mb-1"
                >
                  Personal prep notes (stored on this device)
                </label>
                <textarea
                  id="detail-prep-note"
                  rows={3}
                  value={prep.note}
                  onChange={(e) => setPrepNote(opportunity.id, e.target.value)}
                  placeholder="Referee contact, essay draft notes, documents needed..."
                  className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] p-3 text-xs sm:text-sm text-[#18181B] dark:text-[#F4F6FF] placeholder:text-[#71717A]"
                />
              </div>
            </section>

            {/* Source Attribution & Report Incorrect Info */}
            <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 space-y-3">
              <div className="flex items-start gap-2.5 text-xs text-[#52525B] dark:text-[#B9BFE3]">
                <Calendar className="w-4 h-4 shrink-0 mt-0.5 text-[#0F766E] dark:text-[#5EEAD4]" />
                <span>
                  {opportunity.is_sample
                    ? 'Illustrative demo record showing structure and timeline tracking.'
                    : 'Submitted via contributor moderation. Please verify dates on the official link.'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setReportOpen((v) => !v)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-medium text-[#52525B] dark:text-[#B9BFE3] hover:text-[#DC2626] dark:hover:text-[#FCA5A5] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Report outdated or incorrect info</span>
              </button>

              {reportOpen && (
                <form
                  onSubmit={handleReportSubmit}
                  className="space-y-3 pt-2 border-t border-[#E2E8F0] dark:border-[#2E325C]"
                >
                  <label htmlFor="report-reason" className="sr-only">
                    Report reason
                  </label>
                  <select
                    id="report-reason"
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs text-[#18181B] dark:text-[#F4F6FF]"
                  >
                    {REPORT_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={2}
                    required
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Briefly explain what needs moderation review..."
                    className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] p-2.5 text-xs text-[#18181B] dark:text-[#F4F6FF]"
                  />
                  <button
                    type="submit"
                    disabled={reportSending}
                    className="w-full min-h-[40px] rounded-xl bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold disabled:opacity-60"
                  >
                    {reportSending ? 'Submitting...' : 'Submit Report for Review'}
                  </button>
                  {reportSuccess && (
                    <p className="text-xs text-[#0F766E] dark:text-[#5EEAD4]">
                      {reportSuccess}
                    </p>
                  )}
                  {reportError && (
                    <p className="text-xs text-[#DC2626] dark:text-[#FCA5A5] flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {reportError}
                    </p>
                  )}
                </form>
              )}
            </section>
          </aside>
        </div>

        {/* Related Opportunities (strict relevance match, hidden cleanly if insufficient matches) */}
        {relatedOpportunities.length > 0 && (
          <ScrollReveal className="pt-8 border-t border-[#E2E8F0] dark:border-[#2E325C] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                <h2 className="font-display text-lg sm:text-xl font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                  Related opportunities
                </h2>
              </div>
              <Link
                to={`/opportunities?category=${encodeURIComponent(opportunity.category)}`}
                className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
              >
                Explore all {opportunity.category} →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {relatedOpportunities.map((rel) => (
                <OpportunityCard
                  key={rel.id}
                  opportunity={rel}
                  isSaved={savedIds.includes(rel.id)}
                  onToggleSave={toggleSavedId}
                  compact
                  fromUrl={backToExploreUrl}
                />
              ))}
            </div>
          </ScrollReveal>
        )}

        {/* Recently Viewed Opportunities */}
        {recentlyViewedOthers.length > 0 && (
          <ScrollReveal className="pt-6 border-t border-[#E2E8F0] dark:border-[#2E325C] space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                  Recently viewed
                </h2>
              </div>
              <button
                type="button"
                onClick={clearRecentlyViewed}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52525B] dark:text-[#94A3B8] hover:text-[#DC2626]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear history</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentlyViewedOthers.map((rv) => (
                <OpportunityCard
                  key={`rv-${rv.id}`}
                  opportunity={rv}
                  isSaved={savedIds.includes(rv.id)}
                  onToggleSave={toggleSavedId}
                  compact
                  fromUrl={backToExploreUrl}
                />
              ))}
            </div>
          </ScrollReveal>
        )}
      </article>
    </AppShell>
  );
};
