import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Lock, Send } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { submitOpportunity } from '../lib/api.ts';
import {
  INTEREST_TAGS,
  OPPORTUNITY_CATEGORIES,
  PARTICIPATION_MODES,
  type InterestTag,
  type OpportunityCategory,
  type ParticipationMode,
} from '../shared/types.ts';
import { submissionSchema } from '../shared/validation.ts';

export const SubmitPage: React.FC<{ unreadCount?: number }> = ({
  unreadCount = 0,
}) => {
  const { savedIds } = useAppStorage();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<OpportunityCategory>('Events');
  const [organiser, setOrganiser] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [startAt, setStartAt] = useState('');
  const [deadlineAt, setDeadlineAt] = useState('');
  const [location, setLocation] = useState('');
  const [mode, setMode] = useState<ParticipationMode>('Physical');
  const [eligibility, setEligibility] = useState('');
  const [requiredSkillsRaw, setRequiredSkillsRaw] = useState('');
  const [fee, setFee] = useState('Free');
  const [sourceUrl, setSourceUrl] = useState('');
  const [registrationUrl, setRegistrationUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [selectedTags, setSelectedTags] = useState<InterestTag[]>([]);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [postedSlug, setPostedSlug] = useState<string | null>(null);

  const toggleTag = (tag: InterestTag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toIsoOrNull = (localValue: string): string | null => {
    if (!localValue.trim()) return null;
    // Treat datetime-local entry as WAT (+01:00)
    const parsed = new Date(`${localValue}:00+01:00`);
    return Number.isNaN(parsed.getTime()) ? localValue : parsed.toISOString();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const payload = {
      title,
      category,
      organiser,
      contact_email: contactEmail,
      summary,
      description,
      start_at: toIsoOrNull(startAt),
      deadline_at: toIsoOrNull(deadlineAt),
      location,
      mode,
      eligibility,
      required_skills: requiredSkillsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      fee,
      source_url: sourceUrl,
      registration_url: registrationUrl,
      banner_url: bannerUrl,
      interest_tags: selectedTags,
    };

    const clientCheck = submissionSchema.safeParse(payload);
    if (!clientCheck.success) {
      const flat = clientCheck.error.flatten().fieldErrors;
      const mapped: Record<string, string> = {};
      for (const [key, errs] of Object.entries(flat)) {
        if (errs && errs.length > 0) mapped[key] = errs[0];
      }
      setFieldErrors(mapped);
      setFormError('Please correct the highlighted fields below.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitOpportunity(payload);
      setSuccessMessage(result.message);
      setPostedSlug(result.slug || null);
      setTitle('');
      setOrganiser('');
      setContactEmail('');
      setSummary('');
      setDescription('');
      setStartAt('');
      setDeadlineAt('');
      setLocation('');
      setEligibility('');
      setRequiredSkillsRaw('');
      setFee('Free');
      setSourceUrl('');
      setRegistrationUrl('');
      setBannerUrl('');
      setSelectedTags([]);
    } catch (err) {
      const eObj = err as Error & { fieldErrors?: Record<string, string[]> };
      if (eObj.fieldErrors) {
        const mapped: Record<string, string> = {};
        for (const [key, errs] of Object.entries(eObj.fieldErrors)) {
          if (errs && errs.length > 0) mapped[key] = errs[0];
        }
        setFieldErrors(mapped);
      }
      setFormError(eObj.message || 'Could not post opportunity.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (name: string) =>
    `w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-sm bg-[#FFFCF7] dark:bg-[#0A1711] text-[#17251D] dark:text-[#F4F1E6] placeholder:text-[#66746A] dark:placeholder:text-[#A5B8AC] focus:outline-none ${
      fieldErrors[name]
        ? 'border-[#B84C45] dark:border-[#E57D76] focus:border-[#B84C45] dark:focus:border-[#E57D76]'
        : 'border-[#E3E7DB] dark:border-[#233F32] focus:border-[#0F2F22] dark:focus:border-[#D4A94E]'
    }`;

  return (
    <AppShell
      pageTitle="Post Opportunity"
      savedCount={savedIds.length}
      unreadCount={unreadCount}
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6]">
            Post an Opportunity
          </h1>
          <p className="mt-1.5 text-sm text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
            Share student events, internships, volunteering roles, scholarships, competitions, or workshops. Posted listings appear immediately on the site while moderators remain able to verify sources.
          </p>
        </div>

        {successMessage ? (
          <div
            role="status"
            className="rounded-2xl border border-[#2D8050]/40 dark:border-[#6BCB95]/40 bg-[#FFFCF7] dark:bg-[#11241B] p-6 sm:p-8 space-y-4"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="w-6 h-6 text-[#2D8050] dark:text-[#6BCB95] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                  {successMessage}
                </h2>
                <p className="mt-1.5 text-sm text-[#66746A] dark:text-[#A5B8AC]">
                  Your listing is live right now on Home and Explore. Moderators can still verify the source link or update details anytime.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              {postedSlug && (
                <Link
                  to={`/opportunities/${postedSlug}`}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-sm font-medium text-[#F8F6ED] dark:text-[#0A1711] inline-flex items-center"
                >
                  View posted listing →
                </Link>
              )}
              <Link
                to="/opportunities"
                className="min-h-[44px] px-4 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm font-medium text-[#17251D] dark:text-[#F4F1E6] inline-flex items-center"
              >
                Explore all
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSuccessMessage(null);
                  setPostedSlug(null);
                }}
                className="min-h-[44px] px-4 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] text-sm font-medium text-[#66746A] dark:text-[#A5B8AC] hover:text-[#17251D] dark:hover:text-[#F4F1E6]"
              >
                Post another
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 sm:p-7 space-y-5"
          >
            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-[#B84C45]/40 dark:border-[#E57D76]/40 bg-[#B84C45]/5 dark:bg-[#E57D76]/10 px-4 py-3 text-xs sm:text-sm font-medium text-[#B84C45] dark:text-[#E57D76]"
              >
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="sub-title" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Opportunity Title *
                </label>
                <input
                  id="sub-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Faculty of Engineering Innovation Workshop"
                  className={inputClass('title')}
                />
                {fieldErrors.title && (
                  <p className="mt-1 text-xs text-[#B84C45] dark:text-[#E57D76]">{fieldErrors.title}</p>
                )}
              </div>

              <div>
                <label htmlFor="sub-category" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Category *
                </label>
                <select
                  id="sub-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as OpportunityCategory)}
                  className={inputClass('category')}
                >
                  {OPPORTUNITY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="sub-organiser" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Organiser / Host *
                </label>
                <input
                  id="sub-organiser"
                  type="text"
                  required
                  value={organiser}
                  onChange={(e) => setOrganiser(e.target.value)}
                  placeholder="e.g. UNILAG Career Development Services"
                  className={inputClass('organiser')}
                />
                {fieldErrors.organiser && (
                  <p className="mt-1 text-xs text-[#B84C45] dark:text-[#E57D76]">{fieldErrors.organiser}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="sub-email" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Your Contact Email (Private — for moderator follow-up only) *
                </label>
                <input
                  id="sub-email"
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="organiser@domain.edu.ng"
                  className={inputClass('contact_email')}
                />
                <p className="mt-1 text-[11px] text-[#66746A] dark:text-[#A5B8AC] inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  Never published publicly.
                </p>
                {fieldErrors.contact_email && (
                  <p className="mt-1 text-xs text-[#B84C45] dark:text-[#E57D76]">{fieldErrors.contact_email}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="sub-summary" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Short Summary (1–2 sentences) *
                </label>
                <input
                  id="sub-summary"
                  type="text"
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Concise overview shown on feed cards..."
                  className={inputClass('summary')}
                />
                {fieldErrors.summary && (
                  <p className="mt-1 text-xs text-[#B84C45] dark:text-[#E57D76]">{fieldErrors.summary}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="sub-desc" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Full Description *
                </label>
                <textarea
                  id="sub-desc"
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share schedule, benefits, application steps, and expectations..."
                  className={inputClass('description')}
                />
                {fieldErrors.description && (
                  <p className="mt-1 text-xs text-[#B84C45] dark:text-[#E57D76]">{fieldErrors.description}</p>
                )}
              </div>

              <div>
                <label htmlFor="sub-start" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Event / Programme Date (WAT)
                </label>
                <input
                  id="sub-start"
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                  className={inputClass('start_at')}
                />
                {fieldErrors.start_at && (
                  <p className="mt-1 text-xs text-[#B84C45] dark:text-[#E57D76]">{fieldErrors.start_at}</p>
                )}
              </div>

              <div>
                <label htmlFor="sub-deadline" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Application Deadline (WAT)
                </label>
                <input
                  id="sub-deadline"
                  type="datetime-local"
                  value={deadlineAt}
                  onChange={(e) => setDeadlineAt(e.target.value)}
                  className={inputClass('deadline_at')}
                />
                {fieldErrors.deadline_at && (
                  <p className="mt-1 text-xs text-[#B84C45] dark:text-[#E57D76]">{fieldErrors.deadline_at}</p>
                )}
              </div>

              <div>
                <label htmlFor="sub-location" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Location / Venue *
                </label>
                <input
                  id="sub-location"
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Faculty of Science, UNILAG"
                  className={inputClass('location')}
                />
                {fieldErrors.location && (
                  <p className="mt-1 text-xs text-[#B84C45] dark:text-[#E57D76]">{fieldErrors.location}</p>
                )}
              </div>

              <div>
                <label htmlFor="sub-mode" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Participation Mode *
                </label>
                <select
                  id="sub-mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as ParticipationMode)}
                  className={inputClass('mode')}
                >
                  {PARTICIPATION_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="sub-eligibility" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Eligibility *
                </label>
                <input
                  id="sub-eligibility"
                  type="text"
                  required
                  value={eligibility}
                  onChange={(e) => setEligibility(e.target.value)}
                  placeholder="e.g. 200L–400L Undergraduates"
                  className={inputClass('eligibility')}
                />
                {fieldErrors.eligibility && (
                  <p className="mt-1 text-xs text-[#B84C45] dark:text-[#E57D76]">{fieldErrors.eligibility}</p>
                )}
              </div>

              <div>
                <label htmlFor="sub-fee" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Cost / Fee *
                </label>
                <input
                  id="sub-fee"
                  type="text"
                  required
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  placeholder="Free or exact amount"
                  className={inputClass('fee')}
                />
                {fieldErrors.fee && (
                  <p className="mt-1 text-xs text-[#B84C45] dark:text-[#E57D76]">{fieldErrors.fee}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="sub-skills" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Required Skills / Documents (comma-separated, optional)
                </label>
                <input
                  id="sub-skills"
                  type="text"
                  value={requiredSkillsRaw}
                  onChange={(e) => setRequiredSkillsRaw(e.target.value)}
                  placeholder="e.g. Student ID, Short essay, Portfolio link"
                  className={inputClass('required_skills')}
                />
              </div>

              <div>
                <label htmlFor="sub-source" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Official Source URL (Announcement Page) *
                </label>
                <input
                  id="sub-source"
                  type="url"
                  required
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://..."
                  className={inputClass('source_url')}
                />
                {fieldErrors.source_url && (
                  <p className="mt-1 text-xs text-[#B84C45] dark:text-[#E57D76]">{fieldErrors.source_url}</p>
                )}
              </div>

              <div>
                <label htmlFor="sub-reg" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Official Registration / Application URL *
                </label>
                <input
                  id="sub-reg"
                  type="url"
                  required
                  value={registrationUrl}
                  onChange={(e) => setRegistrationUrl(e.target.value)}
                  placeholder="https://..."
                  className={inputClass('registration_url')}
                />
                {fieldErrors.registration_url && (
                  <p className="mt-1 text-xs text-[#B84C45] dark:text-[#E57D76]">{fieldErrors.registration_url}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="sub-banner" className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5">
                  Optional Banner Image URL
                </label>
                <input
                  id="sub-banner"
                  type="url"
                  value={bannerUrl}
                  onChange={(e) => setBannerUrl(e.target.value)}
                  placeholder="https://... (leave empty for category visual)"
                  className={inputClass('banner_url')}
                />
                {fieldErrors.banner_url && (
                  <p className="mt-1 text-xs text-[#B84C45] dark:text-[#E57D76]">{fieldErrors.banner_url}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <span className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-2">
                  Relevant Topics (optional)
                </span>
                <div className="flex flex-wrap gap-2">
                  {INTEREST_TAGS.map((tag) => {
                    const active = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleTag(tag)}
                        className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#E8EFE3] border-[#0F2F22] text-[#0F2F22] dark:bg-[#162E23] dark:border-[#D4A94E] dark:text-[#F4F1E6]'
                            : 'bg-[#F8F6ED] border-[#E3E7DB] text-[#17251D] hover:border-[#5E8066] dark:bg-[#0A1711] dark:border-[#233F32] dark:text-[#F4F1E6] dark:hover:border-[#8FB89A]'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E3E7DB] dark:border-[#233F32] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-[#66746A] dark:text-[#A5B8AC]">
                Posted listings go live right away and remain open to moderator review.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[48px] px-6 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-sm font-medium text-[#F8F6ED] dark:text-[#0A1711] hover:bg-[#173E2E] dark:hover:bg-[#E1BA66] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Posting...' : 'Post Opportunity'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
};
