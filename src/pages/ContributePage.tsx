import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
  LogOut,
  PlusCircle,
  Send,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { useAuthSession } from '../hooks/useAuthContext.tsx';
import {
  contributorCreateSubmission,
  contributorLogin,
  contributorRegister,
  contributorUpdateSubmission,
  fetchCategories,
  fetchContributorSubmissions,
} from '../lib/api.ts';
import { formatWatDate } from '../lib/dates.ts';
import { INITIAL_CATEGORIES } from '../server/seedData.ts';
import {
  INTEREST_TAGS,
  PARTICIPATION_MODES,
  type CategoryEntry,
  type InterestTag,
  type ParticipationMode,
  type SubmissionRecord,
} from '../shared/types.ts';

function splitLinesOrCommas(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 15);
}

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export const ContributePage: React.FC = () => {
  const { savedIds } = useAppStorage();
  const { contributorToken, contributor, setContributorSession } = useAuthSession();

  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authOrg, setAuthOrg] = useState('');
  const [authInst, setAuthInst] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [categories, setCategories] = useState<CategoryEntry[]>(INITIAL_CATEGORIES);
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Submission Form State
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Internships');
  const [organiser, setOrganiser] = useState('');
  const [institution, setInstitution] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [openingAt, setOpeningAt] = useState('');
  const [startAt, setStartAt] = useState('');
  const [deadlineAt, setDeadlineAt] = useState('');
  const [location, setLocation] = useState('');
  const [mode, setMode] = useState<ParticipationMode>('Hybrid');
  const [eligibility, setEligibility] = useState('');
  const [qualificationsText, setQualificationsText] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [benefitsText, setBenefitsText] = useState('');
  const [instructions, setInstructions] = useState('');
  const [fee, setFee] = useState('Free');
  const [sourceUrl, setSourceUrl] = useState('');
  const [registrationUrl, setRegistrationUrl] = useState('');
  const [selectedTags, setSelectedTags] = useState<InterestTag[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    fetchCategories().then((cats) => {
      if (cats.length > 0) setCategories(cats);
    });
  }, []);

  const loadMySubmissions = useCallback(async () => {
    if (!contributorToken) return;
    try {
      const list = await fetchContributorSubmissions(contributorToken);
      setSubmissions(list);
    } catch (err) {
      if (err instanceof Error && err.message === 'UNAUTHORIZED') {
        setContributorSession(null, null);
      }
    }
  }, [contributorToken, setContributorSession]);

  useEffect(() => {
    if (contributor) {
      setOrganiser((prev) => prev || contributor.organisation);
      setInstitution((prev) => prev || contributor.institution);
      setContactEmail((prev) => prev || contributor.email);
      void loadMySubmissions();
    }
  }, [contributor, loadMySubmissions]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory(categories[0]?.name || 'Internships');
    setOrganiser(contributor?.organisation || '');
    setInstitution(contributor?.institution || '');
    setContactEmail(contributor?.email || '');
    setSummary('');
    setDescription('');
    setOpeningAt('');
    setStartAt('');
    setDeadlineAt('');
    setLocation('');
    setMode('Hybrid');
    setEligibility('');
    setQualificationsText('');
    setSkillsText('');
    setBenefitsText('');
    setInstructions('');
    setFee('Free');
    setSourceUrl('');
    setRegistrationUrl('');
    setSelectedTags([]);
  };

  const loadSubmissionIntoForm = (sub: SubmissionRecord) => {
    const pf = sub.proposed_fields;
    setEditingId(sub.id);
    setTitle(pf.title);
    setCategory(pf.category);
    setOrganiser(pf.organiser);
    setInstitution(pf.institution);
    setContactEmail(sub.submitter_contact_private || contributor?.email || '');
    setSummary(pf.summary);
    setDescription(pf.description);
    setOpeningAt(toLocalDateTimeInput(pf.opening_at));
    setStartAt(toLocalDateTimeInput(pf.start_at));
    setDeadlineAt(toLocalDateTimeInput(pf.deadline_at));
    setLocation(pf.location);
    setMode(pf.mode);
    setEligibility(pf.eligibility);
    setQualificationsText(pf.qualifications.join('\n'));
    setSkillsText(pf.required_skills.join(', '));
    setBenefitsText(pf.benefits.join('\n'));
    setInstructions(pf.application_instructions);
    setFee(pf.fee);
    setSourceUrl(pf.source_url);
    setRegistrationUrl(pf.registration_url);
    setSelectedTags(pf.interest_tags);
    setFormMessage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (authMode === 'register') {
        const res = await contributorRegister({
          name: authName.trim(),
          email: authEmail.trim(),
          organisation: authOrg.trim(),
          institution: authInst.trim(),
          password: authPassword,
        });
        setContributorSession(res.token, res.contributor);
      } else {
        const res = await contributorLogin({
          email: authEmail.trim(),
          password: authPassword,
        });
        setContributorSession(res.token, res.contributor);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSubmission = async (saveAsDraft: boolean) => {
    if (!contributorToken) return;
    setSubmitting(true);
    setFormMessage(null);

    const payload = {
      title: title.trim(),
      category,
      organiser: organiser.trim(),
      institution: institution.trim() || 'Multi-institution / Open',
      contact_email: contactEmail.trim() || contributor?.email || '',
      summary: summary.trim(),
      description: description.trim(),
      opening_at: openingAt ? new Date(openingAt).toISOString() : null,
      start_at: startAt ? new Date(startAt).toISOString() : null,
      deadline_at: deadlineAt ? new Date(deadlineAt).toISOString() : null,
      location: location.trim(),
      mode,
      eligibility: eligibility.trim(),
      qualifications: splitLinesOrCommas(qualificationsText),
      required_skills: splitLinesOrCommas(skillsText),
      benefits: splitLinesOrCommas(benefitsText),
      application_instructions: instructions.trim(),
      fee: fee.trim() || 'Free',
      source_url: sourceUrl.trim(),
      registration_url: registrationUrl.trim(),
      interest_tags: selectedTags,
      save_as_draft: saveAsDraft,
    };

    try {
      const res = editingId
        ? await contributorUpdateSubmission(contributorToken, editingId, payload)
        : await contributorCreateSubmission(contributorToken, payload);
      setFormMessage({ type: 'ok', text: res.message });
      resetForm();
      await loadMySubmissions();
    } catch (err) {
      setFormMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not save submission.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell pageTitle="Contribute" savedCount={savedIds.length}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {/* Header */}
        <div className="max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Moderated Contributor Portal</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#242A26] dark:text-[#F4EFE7]">
            Have an opportunity to share?
          </h1>
          <p className="text-sm sm:text-base text-[#747C75] dark:text-[#A6B5AC] leading-relaxed">
            Browsing Beyond the Classroom is always free and open without an account. To protect students from outdated or unverified links, contributor submissions require sign-in and moderation approval before going public.
          </p>
        </div>

        {!contributorToken || !contributor ? (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-6 sm:p-8 space-y-5">
              <div className="inline-flex rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/60 dark:bg-[#0B1A15] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError(null);
                  }}
                  className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold ${
                    authMode === 'register'
                      ? 'bg-[#173D32] text-[#F7EFE6] dark:bg-[#D8C39E] dark:text-[#102C25]'
                      : 'text-[#747C75] dark:text-[#A6B5AC]'
                  }`}
                >
                  Create Contributor Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold ${
                    authMode === 'login'
                      ? 'bg-[#173D32] text-[#F7EFE6] dark:bg-[#D8C39E] dark:text-[#102C25]'
                      : 'text-[#747C75] dark:text-[#A6B5AC]'
                  }`}
                >
                  Sign In
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {authMode === 'register' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="reg-name" className="block text-xs font-semibold mb-1">
                          Your full name *
                        </label>
                        <input
                          id="reg-name"
                          type="text"
                          required
                          value={authName}
                          onChange={(e) => setAuthName(e.target.value)}
                          placeholder="e.g. Chidi Okafor"
                          className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="reg-org" className="block text-xs font-semibold mb-1">
                          Organisation / Student Club *
                        </label>
                        <input
                          id="reg-org"
                          type="text"
                          required
                          value={authOrg}
                          onChange={(e) => setAuthOrg(e.target.value)}
                          placeholder="e.g. Faculty Engineering Guild"
                          className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="reg-inst" className="block text-xs font-semibold mb-1">
                        University / Institution or City *
                      </label>
                      <input
                        id="reg-inst"
                        type="text"
                        required
                        value={authInst}
                        onChange={(e) => setAuthInst(e.target.value)}
                        placeholder="e.g. University of Lagos / National Open"
                        className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
                      />
                    </div>
                  </>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="auth-email" className="block text-xs font-semibold mb-1">
                      Email address *
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="contributor@organisation.org"
                      className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-pass" className="block text-xs font-semibold mb-1">
                      Password (min 8 chars) *
                    </label>
                    <input
                      id="auth-pass"
                      type="password"
                      required
                      minLength={8}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
                    />
                  </div>
                </div>

                {authError && (
                  <p className="text-xs font-medium text-[#B44842] dark:text-[#E57D76]">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="min-h-[46px] px-6 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-sm font-semibold inline-flex items-center gap-2"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>
                    {authLoading
                      ? 'Please wait...'
                      : authMode === 'register'
                        ? 'Register & Open Portal'
                        : 'Sign In to Portal'}
                  </span>
                </button>
              </form>
            </div>

            <aside className="lg:col-span-5 rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#173D32] text-[#F7EFE6] p-6 sm:p-8 space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#D8C39E]">
                How Contributor Moderation Works
              </h2>
              <ul className="space-y-3 text-sm text-[#DCE6DA]/90 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <FileText className="w-4 h-4 text-[#D8C39E] shrink-0 mt-1" />
                  <span>Save incomplete listings as private drafts while gathering links.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#D8C39E] shrink-0 mt-1" />
                  <span>
                    Submitted opportunities enter <strong>Pending Review</strong> so moderators can check source links and dates.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#D8C39E] shrink-0 mt-1" />
                  <span>
                    Track status (Draft, Pending, Approved, Rejected, Published, Expired) and review notes in real time.
                  </span>
                </li>
              </ul>
            </aside>
          </section>
        ) : (
          <div className="space-y-8">
            {/* Signed-in Contributor Strip */}
            <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                  Signed-in Contributor
                </p>
                <p className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                  {contributor.name} · {contributor.organisation}
                </p>
                <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                  {contributor.institution} · {contributor.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContributorSession(null, null)}
                className="min-h-[42px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center gap-2"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 7 Cols: Create / Edit Submission Form */}
              <section className="lg:col-span-7 rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-xl font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                    {editingId ? 'Edit Draft / Submission' : 'New Opportunity Submission'}
                  </h2>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] underline"
                    >
                      Cancel edit
                    </button>
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSubmission(false);
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label htmlFor="sub-title" className="block text-xs font-semibold mb-1">
                      Opportunity Title *
                    </label>
                    <input
                      id="sub-title"
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Faculty Engineering Innovation Hackathon 2026"
                      className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="sub-cat" className="block text-xs font-semibold mb-1">
                        Category *
                      </label>
                      <select
                        id="sub-cat"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-sm"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="sub-mode" className="block text-xs font-semibold mb-1">
                        Delivery Format *
                      </label>
                      <select
                        id="sub-mode"
                        value={mode}
                        onChange={(e) => setMode(e.target.value as ParticipationMode)}
                        className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-sm"
                      >
                        {PARTICIPATION_MODES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="sub-org" className="block text-xs font-semibold mb-1">
                        Organiser / Host *
                      </label>
                      <input
                        id="sub-org"
                        type="text"
                        required
                        value={organiser}
                        onChange={(e) => setOrganiser(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="sub-inst" className="block text-xs font-semibold mb-1">
                        Institution / Scope *
                      </label>
                      <input
                        id="sub-inst"
                        type="text"
                        required
                        value={institution}
                        onChange={(e) => setInstitution(e.target.value)}
                        placeholder="e.g. Multi-institution / UNILAG"
                        className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="sub-loc" className="block text-xs font-semibold mb-1">
                        Location *
                      </label>
                      <input
                        id="sub-loc"
                        type="text"
                        required
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g. Lagos & Virtual"
                        className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="sub-fee" className="block text-xs font-semibold mb-1">
                        Fee / Stipend *
                      </label>
                      <input
                        id="sub-fee"
                        type="text"
                        required
                        value={fee}
                        onChange={(e) => setFee(e.target.value)}
                        placeholder="e.g. Free or Paid Stipend"
                        className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="sub-summary" className="block text-xs font-semibold mb-1">
                      Short Summary (15–260 chars) *
                    </label>
                    <textarea
                      id="sub-summary"
                      rows={2}
                      required
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      placeholder="Concise overview students will read on opportunity cards..."
                      className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-3 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="sub-desc" className="block text-xs font-semibold mb-1">
                      Full Description (min 30 chars) *
                    </label>
                    <textarea
                      id="sub-desc"
                      rows={4}
                      required
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Detailed scope, schedule, expectations, and context..."
                      className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-3 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="sub-elig" className="block text-xs font-semibold mb-1">
                      Eligibility Criteria *
                    </label>
                    <input
                      id="sub-elig"
                      type="text"
                      required
                      value={eligibility}
                      onChange={(e) => setEligibility(e.target.value)}
                      placeholder="e.g. 200L–400L Undergraduates in Accredited Universities"
                      className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="sub-open" className="block text-xs font-semibold mb-1">
                        Opening Date
                      </label>
                      <input
                        id="sub-open"
                        type="datetime-local"
                        value={openingAt}
                        onChange={(e) => setOpeningAt(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-2.5 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="sub-dead" className="block text-xs font-semibold mb-1">
                        Deadline
                      </label>
                      <input
                        id="sub-dead"
                        type="datetime-local"
                        value={deadlineAt}
                        onChange={(e) => setDeadlineAt(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-2.5 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="sub-start" className="block text-xs font-semibold mb-1">
                        Start Date
                      </label>
                      <input
                        id="sub-start"
                        type="datetime-local"
                        value={startAt}
                        onChange={(e) => setStartAt(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-2.5 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="sub-source" className="block text-xs font-semibold mb-1">
                        Official Source URL *
                      </label>
                      <input
                        id="sub-source"
                        type="url"
                        required
                        value={sourceUrl}
                        onChange={(e) => setSourceUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="sub-reg" className="block text-xs font-semibold mb-1">
                        Application / Registration URL *
                      </label>
                      <input
                        id="sub-reg"
                        type="url"
                        required
                        value={registrationUrl}
                        onChange={(e) => setRegistrationUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="sub-qual" className="block text-xs font-semibold mb-1">
                        Qualifications (one per line)
                      </label>
                      <textarea
                        id="sub-qual"
                        rows={2}
                        value={qualificationsText}
                        onChange={(e) => setQualificationsText(e.target.value)}
                        placeholder="Valid Student ID&#10;Minimum 3.5 CGPA"
                        className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-2.5 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="sub-ben" className="block text-xs font-semibold mb-1">
                        Benefits (one per line)
                      </label>
                      <textarea
                        id="sub-ben"
                        rows={2}
                        value={benefitsText}
                        onChange={(e) => setBenefitsText(e.target.value)}
                        placeholder="Certificate of completion&#10;Mentorship sessions"
                        className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-2.5 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="sub-skills" className="block text-xs font-semibold mb-1">
                      Required Skills / Checklist (comma-separated)
                    </label>
                    <input
                      id="sub-skills"
                      type="text"
                      value={skillsText}
                      onChange={(e) => setSkillsText(e.target.value)}
                      placeholder="1-page CV, Personal Statement, GitHub link"
                      className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="sub-inst-text" className="block text-xs font-semibold mb-1">
                      Application Instructions
                    </label>
                    <textarea
                      id="sub-inst-text"
                      rows={2}
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      placeholder="Explain step-by-step how students apply on the official portal..."
                      className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-2.5 text-xs"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-semibold mb-1.5">Topic Tags</span>
                    <div className="flex flex-wrap gap-2">
                      {INTEREST_TAGS.map((tag) => {
                        const active = selectedTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              setSelectedTags((prev) =>
                                prev.includes(tag)
                                  ? prev.filter((t) => t !== tag)
                                  : [...prev, tag]
                              )
                            }
                            className={`min-h-[34px] px-3 rounded-lg border text-xs font-medium ${
                              active
                                ? 'border-[#173D32] bg-[#173D32] text-[#F7EFE6] dark:border-[#D8C39E] dark:bg-[#D8C39E] dark:text-[#102C25]'
                                : 'border-[#DFD7C8] dark:border-[#214036]'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {formMessage && (
                    <p
                      className={`text-xs font-semibold ${
                        formMessage.type === 'ok'
                          ? 'text-[#256D4E] dark:text-[#7FD1A7]'
                          : 'text-[#B44842] dark:text-[#E57D76]'
                      }`}
                    >
                      {formMessage.text}
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleSubmission(true)}
                      className="min-h-[46px] px-5 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-sm font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Save as Draft</span>
                    </button>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 min-h-[46px] px-6 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-sm font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <Send className="w-4 h-4" />
                      <span>{submitting ? 'Submitting...' : 'Submit for Moderator Review'}</span>
                    </button>
                  </div>
                </form>
              </section>

              {/* Right 5 Cols: My Submissions & Review Status */}
              <aside className="lg:col-span-5 rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-6 space-y-4">
                <h2 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                  My Submissions ({submissions.length})
                </h2>

                {submissions.length === 0 ? (
                  <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC] leading-relaxed">
                    You haven&apos;t saved any drafts or submitted listings yet. Submitted items enter moderator verification before appearing publicly.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {submissions.map((sub) => {
                      const canEdit =
                        sub.status === 'draft' ||
                        sub.status === 'pending' ||
                        sub.status === 'rejected';
                      return (
                        <div
                          key={sub.id}
                          className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                              {sub.status}
                            </span>
                            <span className="font-mono text-[#747C75] dark:text-[#A6B5AC]">
                              {formatWatDate(sub.updated_at)}
                            </span>
                          </div>
                          <p className="font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                            {sub.proposed_fields.title}
                          </p>
                          <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                            {sub.proposed_fields.category} · {sub.proposed_fields.institution}
                          </p>
                          {sub.review_note && (
                            <p className="text-xs text-[#747C75] dark:text-[#A6B5AC] bg-[#F7EFE6]/70 dark:bg-[#0B1A15] rounded-lg px-2.5 py-1.5">
                              Note: {sub.review_note}
                            </p>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => loadSubmissionIntoForm(sub)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] hover:underline pt-1"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit &amp; Update</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </aside>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
};
