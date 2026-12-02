import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
  Flag,
  Gift,
  GraduationCap,
  MapPin,
  Share2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { OpportunityAssistant } from '../components/OpportunityAssistant.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchOpportunityBySlug, submitIssueReport } from '../lib/api.ts';
import {
  downloadOpportunityIcs,
  formatDeadlineSummary,
  formatWatDate,
  formatWatDateTime,
} from '../lib/dates.ts';
import {
  TRACKER_STATUSES,
  type Opportunity,
  type TrackerStatus,
} from '../shared/types.ts';

export const DetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const {
    savedIds,
    toggleSavedId,
    getPrepState,
    setTrackerStatus,
    toggleReminder,
    toggleSkillCheck,
    setPrepNote,
  } = useAppStorage();

  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Broken or incorrect link');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSending, setReportSending] = useState(false);
  const [reportSuccess, setReportSuccess] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetchOpportunityBySlug(slug)
      .then((opp) => {
        if (active) setOpportunity(opp);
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
  }, [slug]);

  if (loading) {
    return (
      <AppShell pageTitle="Loading..." savedCount={savedIds.length}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="h-64 rounded-3xl bg-[#FFFBF5]/60 dark:bg-[#11251E]/60 animate-pulse" />
          <div className="h-48 rounded-2xl bg-[#FFFBF5]/60 dark:bg-[#11251E]/60 animate-pulse" />
        </div>
      </AppShell>
    );
  }

  if (error || !opportunity) {
    return (
      <AppShell pageTitle="Not found" savedCount={savedIds.length}>
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#242A26] dark:text-[#F4EFE7]">
            Listing unavailable
          </h1>
          <p className="text-sm text-[#747C75] dark:text-[#A6B5AC]">{error}</p>
          <Link
            to="/opportunities"
            className="min-h-[44px] px-5 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-sm font-semibold inline-flex items-center gap-2"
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
  const isClosed =
    opportunity.status === 'expired' || opportunity.status === 'cancelled';

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: opportunity.title,
          text: `${opportunity.title} — ${opportunity.organiser}`,
          url,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareNote('Link copied');
      window.setTimeout(() => setShareNote(null), 2200);
    } catch {
      setShareNote('Copy link from your address bar');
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
      <article className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 pb-24 md:pb-8">
        {/* Back link & utility bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/opportunities"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#173D32] dark:text-[#D8C39E] hover:underline min-h-[44px]"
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
                  ? 'border-[#173D32] bg-[#173D32] text-[#F7EFE6] dark:border-[#D8C39E] dark:bg-[#D8C39E] dark:text-[#102C25]'
                  : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#242A26] dark:text-[#F4EFE7]'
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
                  ? 'border-[#256D4E] bg-[#DCE6DA]/70 text-[#173D32] dark:bg-[#173128] dark:text-[#D8C39E]'
                  : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#242A26] dark:text-[#F4EFE7]'
              }`}
            >
              <CalendarPlus className="w-4 h-4" aria-hidden="true" />
              <span>{prep.reminderSet ? 'Reminder Set' : 'Set Reminder'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="min-h-[44px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-xs font-semibold text-[#242A26] dark:text-[#F4EFE7] inline-flex items-center gap-2"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
              <span>{shareNote || 'Share'}</span>
            </button>
          </div>
        </div>

        {reminderNotice && (
          <div
            role="status"
            className="rounded-xl border border-[#256D4E]/30 bg-[#DCE6DA]/60 dark:bg-[#173128] px-4 py-3 text-xs font-medium text-[#173D32] dark:text-[#D8C39E] flex items-center gap-2"
          >
            <Bell className="w-4 h-4 shrink-0" />
            <span>{reminderNotice}</span>
          </div>
        )}

        {/* Hero Banner + Title Summary */}
        <section className="rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] overflow-hidden">
          <ImageWithFallback
            src={opportunity.banner_url}
            alt={`${opportunity.title} — ${opportunity.organiser}`}
            category={opportunity.category}
            aspectClassName="aspect-[16/8] sm:aspect-[21/8]"
            priority
          />

          <div className="p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#747C75] dark:text-[#A6B5AC]">
              <span className="font-semibold text-[#173D32] dark:text-[#D8C39E]">
                {opportunity.category}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium">
                {opportunity.is_sample
                  ? 'Sample / Demo Data'
                  : opportunity.verified_at
                    ? `Source verified ${formatWatDate(opportunity.verified_at)}`
                    : 'Community reviewed'}
              </span>
              {isClosed && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#B44842] dark:text-[#E57D76]">
                    {opportunity.status === 'cancelled' ? 'Cancelled' : 'Applications Closed'}
                  </span>
                </>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#242A26] dark:text-[#F4EFE7] leading-tight">
              {opportunity.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#747C75] dark:text-[#A6B5AC]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#173D32] dark:text-[#D8C39E]">
                <Building2 className="w-4 h-4" aria-hidden="true" />
                {opportunity.organiser}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
                {opportunity.institution}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4" aria-hidden="true" />
                {opportunity.mode} · {opportunity.location}
              </span>
            </div>

            <p className="text-sm sm:text-base text-[#242A26]/90 dark:text-[#F4EFE7]/90 leading-relaxed max-w-3xl">
              {opportunity.summary}
            </p>
          </div>
        </section>

        {/* Main 2-column Detail Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 cols: Full Details, Qualifications, Benefits, Instructions, AI Assistant */}
          <div className="lg:col-span-8 space-y-6">
            {/* Key Facts Grid */}
            <section className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#747C75] dark:text-[#A6B5AC]">
                  Opening Date
                </p>
                <p className="mt-1 text-sm font-medium text-[#242A26] dark:text-[#F4EFE7] font-mono tabular-nums">
                  {opportunity.opening_at
                    ? formatWatDate(opportunity.opening_at)
                    : 'Not supplied by source'}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#747C75] dark:text-[#A6B5AC]">
                  Application Deadline
                </p>
                <p
                  className={`mt-1 text-sm font-semibold font-mono tabular-nums ${
                    isClosed
                      ? 'text-[#B44842] dark:text-[#E57D76]'
                      : 'text-[#173D32] dark:text-[#D8C39E]'
                  }`}
                >
                  {opportunity.deadline_at
                    ? formatWatDateTime(opportunity.deadline_at)
                    : 'Open / Rolling'}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#747C75] dark:text-[#A6B5AC]">
                  Programme / Event Start
                </p>
                <p className="mt-1 text-sm font-medium text-[#242A26] dark:text-[#F4EFE7] font-mono tabular-nums">
                  {opportunity.start_at
                    ? formatWatDateTime(opportunity.start_at)
                    : 'Not supplied by source'}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#747C75] dark:text-[#A6B5AC]">
                  Cost / Compensation
                </p>
                <p className="mt-1 text-sm font-medium text-[#242A26] dark:text-[#F4EFE7]">
                  {opportunity.fee || 'Not supplied by source'}
                </p>
              </div>
            </section>

            {/* About the Opportunity */}
            <section className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 sm:p-6 space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                About this opportunity
              </h2>
              <div className="text-sm sm:text-[15px] text-[#242A26]/90 dark:text-[#F4EFE7]/90 whitespace-pre-line leading-relaxed">
                {opportunity.description}
              </div>
            </section>

            {/* Eligibility & Qualifications */}
            <section className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#173D32] dark:text-[#D8C39E]" />
                <h2 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                  Eligibility &amp; required qualifications
                </h2>
              </div>
              <p className="text-sm font-medium text-[#242A26] dark:text-[#F4EFE7]">
                {opportunity.eligibility || 'Not supplied by source.'}
              </p>

              {opportunity.qualifications.length > 0 ? (
                <ul className="space-y-2 text-sm text-[#747C75] dark:text-[#A6B5AC]">
                  {opportunity.qualifications.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-4 h-4 text-[#256D4E] dark:text-[#7FD1A7] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                  Additional qualifications: Not supplied by source.
                </p>
              )}
            </section>

            {/* Benefits & Application Requirements Checklist */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <section className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 sm:p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <Gift className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" />
                  <h2 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                    Benefits
                  </h2>
                </div>
                {opportunity.benefits.length > 0 ? (
                  <ul className="space-y-2 text-sm text-[#747C75] dark:text-[#A6B5AC]">
                    {opportunity.benefits.map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <span className="text-[#173D32] dark:text-[#D8C39E] font-bold">·</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                    Not supplied by source.
                  </p>
                )}
              </section>

              <section className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 sm:p-6 space-y-3">
                <h2 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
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
                          className="w-full min-h-[40px] flex items-center gap-2.5 text-left text-sm text-[#242A26] dark:text-[#F4EFE7] py-1"
                        >
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-[#173D32] border-[#173D32] text-[#F7EFE6] dark:bg-[#D8C39E] dark:border-[#D8C39E] dark:text-[#102C25]'
                                : 'border-[#DFD7C8] dark:border-[#214036]'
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
                  <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                    No prerequisites listed by source.
                  </p>
                )}
              </section>
            </div>

            {/* Application Instructions */}
            <section className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 sm:p-6 space-y-2">
              <h2 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                Application instructions
              </h2>
              <p className="text-sm text-[#747C75] dark:text-[#A6B5AC] leading-relaxed">
                {opportunity.application_instructions ||
                  'Follow the official registration link below and verify all instructions directly on the organiser portal.'}
              </p>
            </section>

            {/* AI Assistant Companion (Screen 6 Item 17) */}
            <OpportunityAssistant
              opportunityId={opportunity.id}
              opportunityTitle={opportunity.title}
            />
          </div>

          {/* Right 4 cols: Apply CTA, Tracker Status, Personal Notes, Official Source, Report */}
          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
            {/* Primary Apply Box */}
            <section className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#173D32] dark:bg-[#173128] text-[#F7EFE6] p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono text-[#D8C39E]">
                <Clock className="w-4 h-4" aria-hidden="true" />
                <span>
                  {formatDeadlineSummary(opportunity.deadline_at, opportunity.status)}
                </span>
              </div>

              <a
                href={opportunity.registration_url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] px-5 rounded-xl bg-[#E9DDCB] text-[#102C25] hover:bg-[#FFFBF5] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>{isClosed ? 'Visit Archived Link' : 'Apply / Official Portal'}</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>

              <a
                href={opportunity.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[42px] px-4 rounded-xl border border-[#F7EFE6]/20 text-xs font-medium text-[#DCE6DA] hover:bg-[#102C25]/50 inline-flex items-center justify-center gap-2 transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-[#D8C39E]" aria-hidden="true" />
                <span>Inspect Official Source URL</span>
              </a>
            </section>

            {/* Personal Application Tracker */}
            <section className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                  Your Application Tracker
                </h2>
                <Link
                  to="/tracker"
                  className="text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] hover:underline"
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
                  className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-sm font-medium text-[#242A26] dark:text-[#F4EFE7]"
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
                  className="block text-xs font-medium text-[#747C75] dark:text-[#A6B5AC] mb-1"
                >
                  Personal prep notes (stored on this device)
                </label>
                <textarea
                  id="detail-prep-note"
                  rows={3}
                  value={prep.note}
                  onChange={(e) => setPrepNote(opportunity.id, e.target.value)}
                  placeholder="Referee contact, essay draft notes, documents needed..."
                  className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-3 text-xs sm:text-sm text-[#242A26] dark:text-[#F4EFE7] placeholder:text-[#747C75]"
                />
              </div>
            </section>

            {/* Source Attribution & Report Incorrect Info */}
            <section className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3">
              <div className="flex items-start gap-2.5 text-xs text-[#747C75] dark:text-[#A6B5AC]">
                <Calendar className="w-4 h-4 shrink-0 mt-0.5 text-[#173D32] dark:text-[#D8C39E]" />
                <span>
                  {opportunity.is_sample
                    ? 'Illustrative demo record showing structure and timeline tracking.'
                    : 'Submitted via contributor moderation. Please verify dates on the official link.'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setReportOpen((v) => !v)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-medium text-[#747C75] dark:text-[#A6B5AC] hover:text-[#B44842] dark:hover:text-[#E57D76] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Report outdated or incorrect info</span>
              </button>

              {reportOpen && (
                <form onSubmit={handleReportSubmit} className="space-y-3 pt-2 border-t border-[#DFD7C8] dark:border-[#214036]">
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs text-[#242A26] dark:text-[#F4EFE7]"
                  >
                    <option value="Expired or closed early">Expired or closed early</option>
                    <option value="Broken or incorrect link">Broken or incorrect link</option>
                    <option value="Inaccurate date, fee, or eligibility">
                      Inaccurate date, fee, or eligibility
                    </option>
                    <option value="Duplicate listing">Duplicate listing</option>
                    <option value="Suspicious or unverified source">
                      Suspicious or unverified source
                    </option>
                  </select>
                  <textarea
                    rows={2}
                    required
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Briefly explain what needs correction..."
                    className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-2.5 text-xs text-[#242A26] dark:text-[#F4EFE7]"
                  />
                  <button
                    type="submit"
                    disabled={reportSending}
                    className="w-full min-h-[40px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold"
                  >
                    {reportSending ? 'Submitting...' : 'Send Report'}
                  </button>
                  {reportSuccess && (
                    <p className="text-xs text-[#256D4E] dark:text-[#7FD1A7]">{reportSuccess}</p>
                  )}
                  {reportError && (
                    <p className="text-xs text-[#B44842] dark:text-[#E57D76] flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {reportError}
                    </p>
                  )}
                </form>
              )}
            </section>
          </aside>
        </div>
      </article>
    </AppShell>
  );
};
