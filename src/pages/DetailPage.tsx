import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  CalendarPlus,
  Check,
  CheckCircle2,
  ExternalLink,
  Flag,
  Share2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchOpportunityBySlug, submitIssueReport } from '../lib/api.ts';
import { downloadOpportunityCalendar } from '../lib/calendar.ts';
import { formatWatDate, formatWatDateTime } from '../lib/dates.ts';
import type { Opportunity } from '../shared/types.ts';

const REPORT_REASONS = [
  'Expired or closed early',
  'Broken or incorrect link',
  'Inaccurate date, fee, or eligibility',
  'Duplicate listing',
  'Suspicious or unverified source',
];

export const DetailPage: React.FC<{ unreadCount?: number }> = ({
  unreadCount = 0,
}) => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { savedIds, toggleSavedId, getPrepState, toggleApplied, toggleSkillCheck, setPrepNote } =
    useAppStorage();

  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportStatus, setReportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchOpportunityBySlug(slug);
        if (!cancelled) setOpportunity(data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error && err.message === 'NOT_FOUND'
              ? 'This opportunity could not be found or is no longer public.'
              : 'Unable to load opportunity details.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const handleShare = async () => {
    if (!opportunity) return;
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
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareFeedback('Link copied');
      window.setTimeout(() => setShareFeedback(null), 2400);
    } catch {
      setShareFeedback('Copy failed');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opportunity) return;
    setReportSubmitting(true);
    setReportStatus(null);
    try {
      const res = await submitIssueReport({
        opportunity_id: opportunity.id,
        reason: reportReason,
        details: reportDetails,
      });
      setReportStatus({ type: 'success', message: res.message });
      setReportDetails('');
    } catch (err) {
      setReportStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to send report.',
      });
    } finally {
      setReportSubmitting(false);
    }
  };

  const isSaved = opportunity ? savedIds.includes(opportunity.id) : false;
  const isExpired = opportunity?.status === 'expired';
  const isCancelled = opportunity?.status === 'cancelled';
  const isClosed = isExpired || isCancelled;

  const primaryCtaLabel =
    opportunity?.category === 'Events' || opportunity?.category === 'Workshops'
      ? 'Register on Official Site'
      : 'Apply on Official Site';

  return (
    <AppShell
      pageTitle="Opportunity Detail"
      savedCount={savedIds.length}
      unreadCount={unreadCount}
      hideBottomNav
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-24">
        {/* Top Utility Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[#17251D] dark:text-[#F4F1E6] hover:text-[#0F2F22] dark:hover:text-[#D4A94E] pr-2"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back</span>
          </button>

          {opportunity && (
            <div className="flex flex-wrap items-center gap-2">
              {shareFeedback && (
                <span className="text-xs font-medium text-[#2D8050] dark:text-[#6BCB95]" role="status">
                  {shareFeedback}
                </span>
              )}
              {!isClosed && (opportunity.start_at || opportunity.deadline_at) && (
                <button
                  type="button"
                  onClick={() => downloadOpportunityCalendar(opportunity)}
                  aria-label="Download calendar reminder (.ics)"
                  title="Add to Calendar (.ics)"
                  className="min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] hover:bg-[#E8EFE3] dark:hover:bg-[#162E23] transition-colors inline-flex items-center gap-1.5"
                >
                  <CalendarPlus className="w-4 h-4 text-[#0F2F22] dark:text-[#D4A94E]" aria-hidden="true" />
                  <span className="hidden sm:inline">Add to Calendar</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleShare()}
                aria-label="Share opportunity link"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] text-[#17251D] dark:text-[#F4F1E6] hover:bg-[#E8EFE3] dark:hover:bg-[#162E23] transition-colors"
              >
                <Share2 className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => toggleSavedId(opportunity.id)}
                aria-label={isSaved ? 'Remove from saved' : 'Save opportunity'}
                aria-pressed={isSaved}
                className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-colors ${
                  isSaved
                    ? 'bg-[#E8EFE3] border-[#0F2F22] text-[#0F2F22] dark:bg-[#162E23] dark:border-[#D4A94E] dark:text-[#D4A94E]'
                    : 'bg-[#FFFCF7] border-[#E3E7DB] text-[#17251D] hover:bg-[#E8EFE3] dark:bg-[#11241B] dark:border-[#233F32] dark:text-[#F4F1E6] dark:hover:bg-[#162E23]'
                }`}
              >
                <Bookmark
                  className="w-4 h-4"
                  fill={isSaved ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>
            </div>
          )}
        </div>

        {loading && (
          <div className="space-y-6 animate-pulse" aria-busy="true">
            <div className="aspect-[16/9] rounded-3xl bg-[#E8EFE3] dark:bg-[#162E23]" />
            <div className="h-8 w-3/4 rounded bg-[#E8EFE3] dark:bg-[#162E23]" />
            <div className="h-4 w-1/2 rounded bg-[#E8EFE3] dark:bg-[#162E23]" />
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-8 text-center">
            <h1 className="font-display text-2xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
              Opportunity unavailable
            </h1>
            <p className="mt-2 text-sm text-[#66746A] dark:text-[#A5B8AC]">{error}</p>
            <Link
              to="/opportunities"
              className="mt-5 inline-flex min-h-[44px] items-center justify-center px-5 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-sm font-medium text-[#F8F6ED] dark:text-[#0A1711]"
            >
              Browse open opportunities
            </Link>
          </div>
        )}

        {!loading && !error && opportunity && (
          <article className="space-y-7">
            {/* Hero Visual */}
            <div className="rounded-3xl overflow-hidden border border-[#E3E7DB] dark:border-[#233F32]">
              <ImageWithFallback
                src={opportunity.banner_url}
                alt={`${opportunity.title} — ${opportunity.organiser}`}
                category={opportunity.category}
                aspectClassName="aspect-[16/9]"
                priority
              />
            </div>

            {/* Closed / Cancelled Warning */}
            {isClosed && (
              <div
                role="alert"
                className="rounded-2xl border border-[#B84C45]/40 dark:border-[#E57D76]/40 bg-[#FFFCF7] dark:bg-[#11241B] p-4 flex items-start gap-3 text-sm text-[#B84C45] dark:text-[#E57D76]"
              >
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold">
                    {isCancelled
                      ? 'This opportunity has been cancelled.'
                      : 'This opportunity has closed or expired.'}
                  </p>
                  <p className="mt-0.5 text-xs text-[#66746A] dark:text-[#A5B8AC]">
                    Applications or registrations are no longer active. Check the original announcement for archival updates.
                  </p>
                </div>
              </div>
            )}

            {/* Header & Honest Verification Context */}
            <header className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#66746A] dark:text-[#A5B8AC]">
                <span className="font-semibold text-[#0F2F22] dark:text-[#D4A94E]">
                  {opportunity.category}
                </span>
                <span aria-hidden="true">·</span>
                {opportunity.is_sample ? (
                  <span className="font-medium text-[#B84C45] dark:text-[#E57D76]">
                    Sample / Demo Data (Illustrative placeholder)
                  </span>
                ) : opportunity.verified_at ? (
                  <span className="inline-flex items-center gap-1 font-medium text-[#2D8050] dark:text-[#6BCB95]">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Source checked {formatWatDate(opportunity.verified_at)}
                  </span>
                ) : (
                  <span>Community Post</span>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight leading-tight text-[#0F2F22] dark:text-[#F4F1E6]">
                {opportunity.title}
              </h1>
              <p className="text-base font-medium text-[#5E8066] dark:text-[#8FB89A]">
                {opportunity.organiser}
              </p>
            </header>

            {/* Structured Fact Grid */}
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 sm:p-6 text-sm">
              <div>
                <dt className="text-xs font-medium text-[#66746A] dark:text-[#A5B8AC]">
                  Application Deadline (WAT)
                </dt>
                <dd className="mt-1 font-medium text-[#17251D] dark:text-[#F4F1E6] tabular-nums">
                  {formatWatDateTime(opportunity.deadline_at)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#66746A] dark:text-[#A5B8AC]">
                  Event / Programme Date (WAT)
                </dt>
                <dd className="mt-1 font-medium text-[#17251D] dark:text-[#F4F1E6] tabular-nums">
                  {formatWatDateTime(opportunity.start_at)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#66746A] dark:text-[#A5B8AC]">
                  Location &amp; Mode
                </dt>
                <dd className="mt-1 font-medium text-[#17251D] dark:text-[#F4F1E6]">
                  {opportunity.mode} · {opportunity.location}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#66746A] dark:text-[#A5B8AC]">
                  Cost / Fee
                </dt>
                <dd className="mt-1 font-medium text-[#17251D] dark:text-[#F4F1E6]">
                  {opportunity.fee}
                </dd>
              </div>
              <div className="sm:col-span-2 pt-2 border-t border-[#E3E7DB] dark:border-[#233F32]">
                <dt className="text-xs font-medium text-[#66746A] dark:text-[#A5B8AC]">
                  Eligibility
                </dt>
                <dd className="mt-1 text-[#17251D] dark:text-[#F4F1E6]">
                  {opportunity.eligibility}
                </dd>
              </div>
              {opportunity.required_skills.length > 0 && (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-[#66746A] dark:text-[#A5B8AC]">
                    What you may need
                  </dt>
                  <dd className="mt-1 text-[#17251D] dark:text-[#F4F1E6]">
                    {opportunity.required_skills.join(' · ')}
                  </dd>
                </div>
              )}
            </dl>

            {/* Main Description */}
            <section aria-labelledby="about-opp-heading" className="space-y-3">
              <h2
                id="about-opp-heading"
                className="font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]"
              >
                About this opportunity
              </h2>
              <div className="space-y-3 text-sm sm:text-base text-[#17251D]/90 dark:text-[#F4F1E6]/90 leading-relaxed max-w-prose">
                {opportunity.description.split('\n').map((para, idx) =>
                  para.trim() ? <p key={idx}>{para}</p> : null
                )}
              </div>
              {opportunity.interest_tags.length > 0 && (
                <p className="pt-2 text-xs text-[#66746A] dark:text-[#A5B8AC]">
                  Topics: {opportunity.interest_tags.join(' · ')}
                </p>
              )}
            </section>

            {/* Personal Readiness & Applied Status (Local Browser Only) */}
            {(() => {
              const prep = getPrepState(opportunity.id);
              return (
                <section
                  aria-labelledby="prep-checklist-heading"
                  className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2
                        id="prep-checklist-heading"
                        className="font-display text-lg font-semibold text-[#17251D] dark:text-[#F4F1E6]"
                      >
                        Personal Preparation &amp; Status
                      </h2>
                      <p className="text-xs text-[#66746A] dark:text-[#A5B8AC] mt-0.5">
                        Saved locally in your browser. Saved is not applied until you register on the official site.
                      </p>
                    </div>

                    <button
                      type="button"
                      aria-pressed={prep.applied}
                      onClick={() => toggleApplied(opportunity.id)}
                      className={`min-h-[44px] px-4 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-colors self-start sm:self-auto ${
                        prep.applied
                          ? 'bg-[#E8EFE3] border-[#0F2F22] text-[#0F2F22] dark:bg-[#162E23] dark:border-[#D4A94E] dark:text-[#D4A94E]'
                          : 'bg-[#F8F6ED] border-[#E3E7DB] text-[#17251D] hover:border-[#5E8066] dark:bg-[#0A1711] dark:border-[#233F32] dark:text-[#F4F1E6]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {prep.applied ? 'Marked as Applied' : 'Mark as Applied'}
                      </span>
                    </button>
                  </div>

                  {opportunity.required_skills.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[#E3E7DB] dark:border-[#233F32]">
                      <p className="text-xs font-medium text-[#66746A] dark:text-[#A5B8AC]">
                        Readiness checklist
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {opportunity.required_skills.map((skill) => {
                          const checked = prep.checkedSkills.includes(skill);
                          return (
                            <label
                              key={skill}
                              className={`min-h-[44px] px-3 py-2 rounded-xl border flex items-center gap-2.5 text-xs cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-[#E8EFE3]/70 border-[#5E8066] text-[#0F2F22] dark:bg-[#162E23] dark:border-[#D4A94E]/60 dark:text-[#F4F1E6]'
                                  : 'bg-[#F8F6ED] border-[#E3E7DB] text-[#17251D] dark:bg-[#0A1711] dark:border-[#233F32] dark:text-[#F4F1E6]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSkillCheck(opportunity.id, skill)}
                                className="w-4 h-4 accent-[#0F2F22] dark:accent-[#D4A94E]"
                              />
                              <span className={checked ? 'line-through opacity-80' : ''}>
                                {skill}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="prep-personal-note"
                      className="block text-xs font-medium text-[#66746A] dark:text-[#A5B8AC] mb-1.5"
                    >
                      Personal reminder note (optional)
                    </label>
                    <input
                      id="prep-personal-note"
                      type="text"
                      maxLength={240}
                      value={prep.note}
                      onChange={(e) => setPrepNote(opportunity.id, e.target.value)}
                      placeholder="e.g. Draft statement by Thursday, bring student ID..."
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-xs sm:text-sm text-[#17251D] dark:text-[#F4F1E6] placeholder:text-[#66746A] dark:placeholder:text-[#A5B8AC]"
                    />
                  </div>
                </section>
              );
            })()}

            {/* Source Verification & Report Actions */}
            <section className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#66746A] dark:text-[#A5B8AC]">
                  Official Source Reference
                </p>
                <a
                  href={opportunity.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:underline"
                >
                  <span>View original announcement</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>

              <button
                type="button"
                onClick={() => setReportOpen((v) => !v)}
                className="min-h-[44px] px-3.5 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] text-xs font-medium text-[#66746A] dark:text-[#A5B8AC] hover:text-[#17251D] dark:hover:text-[#F4F1E6] hover:bg-[#F8F6ED] dark:hover:bg-[#162E23] inline-flex items-center gap-2 self-start sm:self-auto"
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Report incorrect information</span>
              </button>
            </section>

            {/* Inline Report Form */}
            {reportOpen && (
              <form
                onSubmit={handleReportSubmit}
                className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 space-y-4"
              >
                <h3 className="font-display text-base font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                  Flag a correction or broken link
                </h3>
                <div>
                  <label
                    htmlFor="report-reason"
                    className="block text-xs font-medium text-[#66746A] dark:text-[#A5B8AC] mb-1.5"
                  >
                    Reason
                  </label>
                  <select
                    id="report-reason"
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                  >
                    {REPORT_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="report-details"
                    className="block text-xs font-medium text-[#66746A] dark:text-[#A5B8AC] mb-1.5"
                  >
                    Details
                  </label>
                  <textarea
                    id="report-details"
                    required
                    minLength={5}
                    rows={3}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Share what changed or the corrected link/date..."
                    className="w-full p-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6] placeholder:text-[#66746A] dark:placeholder:text-[#A5B8AC]"
                  />
                </div>

                {reportStatus && (
                  <p
                    role="status"
                    className={`text-xs font-medium ${
                      reportStatus.type === 'success'
                        ? 'text-[#2D8050] dark:text-[#6BCB95]'
                        : 'text-[#B84C45] dark:text-[#E57D76]'
                    }`}
                  >
                    {reportStatus.message}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReportOpen(false)}
                    className="min-h-[44px] px-4 rounded-xl text-xs font-medium text-[#66746A] dark:text-[#A5B8AC]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={reportSubmitting}
                    className="min-h-[44px] px-5 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-xs font-medium text-[#F8F6ED] dark:text-[#0A1711] disabled:opacity-60"
                  >
                    {reportSubmitting ? 'Sending...' : 'Submit Report'}
                  </button>
                </div>
              </form>
            )}

            {/* Desktop Inline CTA */}
            <div className="hidden md:flex items-center justify-between pt-2">
              <p className="text-xs text-[#66746A] dark:text-[#A5B8AC]">
                External links open the organiser&apos;s official page in a new tab.
              </p>
              {isClosed ? (
                <span className="px-5 py-3 rounded-xl bg-[#E3E7DB] dark:bg-[#162E23] text-sm font-medium text-[#66746A] dark:text-[#A5B8AC]">
                  Registration Closed
                </span>
              ) : (
                <a
                  href={opportunity.registration_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-sm font-medium text-[#F8F6ED] dark:text-[#0A1711] hover:bg-[#173E2E] dark:hover:bg-[#E1BA66] transition-colors inline-flex items-center gap-2"
                >
                  <span>{primaryCtaLabel}</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              )}
            </div>
          </article>
        )}
      </div>

      {/* Mobile Sticky Bottom CTA (<= 10% viewport height) */}
      {!loading && !error && opportunity && (
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7]/95 dark:bg-[#11241B]/95 backdrop-blur-md px-4 py-3 pb-safe">
          {isClosed ? (
            <div className="w-full h-11 rounded-xl bg-[#E3E7DB] dark:bg-[#162E23] text-[#66746A] dark:text-[#A5B8AC] text-sm font-medium flex items-center justify-center">
              {isCancelled ? 'Event Cancelled' : 'Applications Closed'}
            </div>
          ) : (
            <a
              href={opportunity.registration_url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-12 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-[#F8F6ED] dark:text-[#0A1711] text-sm font-medium flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
            >
              <span>{primaryCtaLabel}</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </AppShell>
  );
};
