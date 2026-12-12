import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  LogOut,
  MessageSquare,
  PlusCircle,
  Search,
  Send,
  UserPlus,
} from 'lucide-react';
import contributeHeroImg from '../assets/images/hero_community_volunteer_1795779549098.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { PageHeroBanner } from '../components/PageHeroBanner.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { useAuthSession } from '../hooks/useAuthContext.tsx';
import {
  checkContributorDuplicate,
  contributorCreateSubmission,
  contributorLogin,
  contributorRegister,
  contributorUpdateSubmission,
  fetchCategories,
  fetchContributorSubmissions,
  fetchPublicConfig,
  type DuplicateMatch,
} from '../lib/api.ts';
import { formatWatDate } from '../lib/dates.ts';
import { INITIAL_CATEGORIES } from '../server/seedData.ts';
import {
  INTEREST_TAGS,
  PARTICIPATION_MODES,
  type CategoryEntry,
  type InterestTag,
  type ParticipationMode,
  type PublicConfigResponse,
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

function formatSubmissionStatus(status: SubmissionRecord['status']): string {
  if (status === 'updates_requested') return 'Updates Requested';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export const ContributePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { savedIds } = useAppStorage();
  const { contributorToken, contributor, setContributorSession } = useAuthSession();

  const [authMode, setAuthMode] = useState<'login' | 'register'>(
    searchParams.get('mode') === 'login' ? 'login' : 'register'
  );
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authOrg, setAuthOrg] = useState('');
  const [authInst, setAuthInst] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [publicConfig, setPublicConfig] = useState<PublicConfigResponse | null>(null);
  const [whatsappCopied, setWhatsappCopied] = useState(false);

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
  const [requiredDocsText, setRequiredDocsText] = useState('');
  const [benefitsText, setBenefitsText] = useState('');
  const [instructions, setInstructions] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [supportingEvidence, setSupportingEvidence] = useState('');
  const [fee, setFee] = useState('Free');
  const [sourceUrl, setSourceUrl] = useState('');
  const [registrationUrl, setRegistrationUrl] = useState('');
  const [selectedTags, setSelectedTags] = useState<InterestTag[]>([]);

  const [duplicateMatches, setDuplicateMatches] = useState<DuplicateMatch[]>([]);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    fetchCategories().then((cats) => {
      if (cats.length > 0) setCategories(cats);
    });
    fetchPublicConfig().then(setPublicConfig).catch(() => {});
    const onChannels = () => {
      fetchPublicConfig().then(setPublicConfig).catch(() => {});
    };
    window.addEventListener('btc:channels-updated', onChannels);
    return () => window.removeEventListener('btc:channels-updated', onChannels);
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

  const runDuplicateCheck = useCallback(async () => {
    if (!contributorToken) return;
    const cleanTitle = title.trim();
    const cleanSource = sourceUrl.trim();
    const cleanReg = registrationUrl.trim();
    if (cleanTitle.length < 4 && !cleanSource && !cleanReg) {
      setDuplicateMatches([]);
      return;
    }
    setCheckingDuplicates(true);
    try {
      const matches = await checkContributorDuplicate(contributorToken, {
        title: cleanTitle,
        source_url: cleanSource,
        registration_url: cleanReg,
      });
      setDuplicateMatches(
        matches.filter((m) => !(editingId && m.kind === 'submission' && m.id === editingId))
      );
    } catch {
      // Non-blocking pre-check
    } finally {
      setCheckingDuplicates(false);
    }
  }, [contributorToken, title, sourceUrl, registrationUrl, editingId]);

  useEffect(() => {
    if (!contributorToken) return;
    const timer = window.setTimeout(() => {
      if (title.trim().length >= 6 || sourceUrl.trim().startsWith('http')) {
        void runDuplicateCheck();
      }
    }, 550);
    return () => window.clearTimeout(timer);
  }, [contributorToken, title, sourceUrl, runDuplicateCheck]);

  const whatsappTemplate = useMemo(() => {
    return [
      '*OPPORTUNITY SUBMISSION — BEYOND THE CLASSROOM*',
      `Title: ${title.trim() || '[Programme / Opportunity Title]'}`,
      `Category: ${category || 'Internships'}`,
      `Organiser: ${organiser.trim() || '[Host Organisation / Club]'}`,
      `Institution / Scope: ${institution.trim() || '[Target University or Open]'}`,
      `Location & Format: ${location.trim() || '[City / Remote]'} (${mode})`,
      `Eligibility: ${eligibility.trim() || '[Who can apply]'}`,
      `Deadline: ${deadlineAt ? deadlineAt.replace('T', ' ') : '[Closing Date & Time]'}`,
      `Official Source URL: ${sourceUrl.trim() || '[https://...]'}`,
      `Application URL: ${registrationUrl.trim() || '[https://...]'}`,
      `Required Documents: ${requiredDocsText.trim().replace(/\n+/g, ', ') || '[CV / Transcript / etc.]'}`,
      `Notes / Proof: ${supportingEvidence.trim() || '[Official announcement link or organiser contact]'}`,
    ].join('\n');
  }, [
    title,
    category,
    organiser,
    institution,
    location,
    mode,
    eligibility,
    deadlineAt,
    sourceUrl,
    registrationUrl,
    requiredDocsText,
    supportingEvidence,
  ]);

  const handleCopyWhatsappTemplate = async () => {
    try {
      await navigator.clipboard.writeText(whatsappTemplate);
      setWhatsappCopied(true);
      window.setTimeout(() => setWhatsappCopied(false), 2500);
    } catch {
      setWhatsappCopied(false);
    }
  };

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
    setRequiredDocsText('');
    setBenefitsText('');
    setInstructions('');
    setContactInfo('');
    setSupportingEvidence('');
    setFee('Free');
    setSourceUrl('');
    setRegistrationUrl('');
    setSelectedTags([]);
    setDuplicateMatches([]);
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
    setRequiredDocsText((pf.required_documents || []).join('\n'));
    setBenefitsText(pf.benefits.join('\n'));
    setInstructions(pf.application_instructions);
    setContactInfo(pf.contact_info || '');
    setSupportingEvidence(pf.supporting_evidence || '');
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
      required_documents: splitLinesOrCommas(requiredDocsText),
      benefits: splitLinesOrCommas(benefitsText),
      application_instructions: instructions.trim(),
      contact_info: contactInfo.trim(),
      supporting_evidence: supportingEvidence.trim(),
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
    <AppShell pageTitle="Contribute" savedCount={savedIds.length} transparentHero={true}>
      <PageHeroBanner
        withNavOffset
        scrimVariant="warm"
        imageSrc={contributeHeroImg}
        imageAlt="Student leaders contributing verified campus opportunities"
        eyebrow="Moderated Contributor Portal"
        title="Have an opportunity to share?"
        subtitle="Browsing Beyond the Classroom is always free and open without an account. To protect students from outdated or unverified links, contributor submissions enter moderation review before going public."
        compact
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">

        {!contributorToken || !contributor ? (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 sm:p-8 space-y-5">
              <div className="inline-flex rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/60 dark:bg-[#0B1A15] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError(null);
                  }}
                  className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold ${
                    authMode === 'register'
                      ? 'bg-[#0F766E] text-[#FFFFFF]'
                      : 'text-[#52525B] dark:text-[#B9BFE3]'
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
                      ? 'bg-[#0F766E] text-[#FFFFFF]'
                      : 'text-[#52525B] dark:text-[#B9BFE3]'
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
                          className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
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
                          className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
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
                        className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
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
                      className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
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
                      className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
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
                  className="min-h-[46px] px-6 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2"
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

            <aside className="lg:col-span-5 rounded-3xl border border-[#0F766E]/25 bg-[#0B2A22] text-[#FFFFFF] p-6 sm:p-8 space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#5EEAD4]">
                How Contributor Moderation Works
              </h2>
              <ul className="space-y-3 text-sm text-[#E2E8F0] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <FileText className="w-4 h-4 text-[#5EEAD4] shrink-0 mt-1" />
                  <span>Save incomplete listings as private drafts while gathering links and documents.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#5EEAD4] shrink-0 mt-1" />
                  <span>
                    Submitted opportunities enter <strong>Pending Review</strong> so moderators verify official links, dates, and avoid duplicates.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#5EEAD4] shrink-0 mt-1" />
                  <span>
                    Track status (Draft, Pending, Updates Requested, Published, Rejected) and edit when moderators request updates.
                  </span>
                </li>
              </ul>
            </aside>
          </section>
        ) : (
          <div className="space-y-8">
            {/* Signed-in Contributor Strip */}
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                  Signed-in Contributor
                </p>
                <p className="font-display text-base font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                  {contributor.name} · {contributor.organisation}
                </p>
                <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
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
              <section className="lg:col-span-7 rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-xl font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                    {editingId ? 'Edit Draft / Submission' : 'New Opportunity Submission'}
                  </h2>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={checkingDuplicates}
                      onClick={() => void runDuplicateCheck()}
                      className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center gap-1 hover:underline"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>{checkingDuplicates ? 'Checking...' : 'Check Duplicates'}</span>
                    </button>
                    {editingId && (
                      <button
                        type="button"
                        onClick={resetForm}
                        className="text-xs font-semibold text-[#B44842] dark:text-[#E57D76] underline"
                      >
                        Cancel edit
                      </button>
                    )}
                  </div>
                </div>

                {duplicateMatches.length > 0 && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-[#B44842]/35 bg-[#B44842]/10 p-4 space-y-2 text-xs text-[#B44842] dark:text-[#E57D76]"
                  >
                    <p className="font-semibold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Possible duplicate listing detected ({duplicateMatches.length})</span>
                    </p>
                    <ul className="space-y-1">
                      {duplicateMatches.map((m) => (
                        <li key={`${m.kind}-${m.id}`} className="flex items-center justify-between gap-2">
                          <span>
                            <strong>{m.title}</strong> · {m.organiser} ({m.kind}, {m.status})
                          </span>
                          {m.slug && (
                            <Link
                              to={`/opportunities/${m.slug}`}
                              className="underline font-semibold shrink-0"
                            >
                              View
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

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
                      className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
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
                        className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-sm"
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
                        className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-sm"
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
                        className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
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
                        className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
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
                        className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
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
                        className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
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
                      className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] p-3 text-sm"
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
                      className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] p-3 text-sm"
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
                      className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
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
                        className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-2.5 text-xs"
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
                        className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-2.5 text-xs"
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
                        className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-2.5 text-xs"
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
                        className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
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
                        className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-sm"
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
                        className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] p-2.5 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="sub-docs" className="block text-xs font-semibold mb-1">
                        Required Documents (one per line)
                      </label>
                      <textarea
                        id="sub-docs"
                        rows={2}
                        value={requiredDocsText}
                        onChange={(e) => setRequiredDocsText(e.target.value)}
                        placeholder="1-page CV&#10;Academic Transcript&#10;Reference Letter"
                        className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] p-2.5 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="sub-skills" className="block text-xs font-semibold mb-1">
                        Required Skills (comma-separated)
                      </label>
                      <input
                        id="sub-skills"
                        type="text"
                        value={skillsText}
                        onChange={(e) => setSkillsText(e.target.value)}
                        placeholder="Python, Technical Writing, Teamwork"
                        className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="sub-ben" className="block text-xs font-semibold mb-1">
                        Benefits (comma or line-separated)
                      </label>
                      <input
                        id="sub-ben"
                        type="text"
                        value={benefitsText}
                        onChange={(e) => setBenefitsText(e.target.value)}
                        placeholder="Monthly stipend, Mentorship, Certificate"
                        className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="sub-contact-info" className="block text-xs font-semibold mb-1">
                        Public Inquiry Contact Info (optional)
                      </label>
                      <input
                        id="sub-contact-info"
                        type="text"
                        value={contactInfo}
                        onChange={(e) => setContactInfo(e.target.value)}
                        placeholder="e.g. programmes@organiser.org"
                        className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="sub-evidence" className="block text-xs font-semibold mb-1">
                        Moderator Verification Note / Proof
                      </label>
                      <input
                        id="sub-evidence"
                        type="text"
                        value={supportingEvidence}
                        onChange={(e) => setSupportingEvidence(e.target.value)}
                        placeholder="e.g. Official press release or department circular ref"
                        className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs"
                      />
                    </div>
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
                      className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] p-2.5 text-xs"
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
                      className="flex-1 min-h-[46px] px-6 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <Send className="w-4 h-4" />
                      <span>{submitting ? 'Submitting...' : 'Submit for Moderator Review'}</span>
                    </button>
                  </div>
                </form>
              </section>

              {/* Right 5 Cols: My Submissions & Review Status */}
              <aside className="lg:col-span-5 rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 space-y-4">
                <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                  My Submissions ({submissions.length})
                </h2>

                {submissions.length === 0 ? (
                  <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                    You haven&apos;t saved any drafts or submitted listings yet. Submitted items enter moderator verification before appearing publicly.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {submissions.map((sub) => {
                      const canEdit =
                        sub.status === 'draft' ||
                        sub.status === 'pending' ||
                        sub.status === 'updates_requested' ||
                        sub.status === 'rejected';
                      return (
                        <div
                          key={sub.id}
                          className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span
                              className={`font-semibold uppercase tracking-wider ${
                                sub.status === 'updates_requested'
                                  ? 'text-[#B44842] dark:text-[#E57D76]'
                                  : 'text-[#0F766E] dark:text-[#5EEAD4]'
                              }`}
                            >
                              {formatSubmissionStatus(sub.status)}
                            </span>
                            <span className="font-mono text-[#52525B] dark:text-[#B9BFE3]">
                              {formatWatDate(sub.updated_at)}
                            </span>
                          </div>
                          <p className="font-display text-sm font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                            {sub.proposed_fields.title}
                          </p>
                          <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                            {sub.proposed_fields.category} · {sub.proposed_fields.institution}
                          </p>
                          {sub.review_note && (
                            <p className="text-xs text-[#52525B] dark:text-[#B9BFE3] bg-[#F7EFE6]/70 dark:bg-[#0B1A15] rounded-lg px-2.5 py-1.5">
                              Moderator Note: {sub.review_note}
                            </p>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => loadSubmissionIntoForm(sub)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline pt-1"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>
                                {sub.status === 'updates_requested'
                                  ? 'Respond & Resubmit'
                                  : 'Edit & Update'}
                              </span>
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

        {/* Controlled WhatsApp Submission Workflow (Feature 16) */}
        <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 sm:p-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                <MessageSquare className="w-4 h-4" aria-hidden="true" />
                <span>Controlled WhatsApp Submission Workflow</span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                Forward a structured notice via official moderation intake
              </h2>
              <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                BTC does not scrape private WhatsApp chats or bypass community permissions. Use this formatted template to forward official announcements into moderation review.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopyWhatsappTemplate()}
                className="min-h-[42px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{whatsappCopied ? 'Copied Template' : 'Copy Template'}</span>
              </button>

              {publicConfig?.whatsappDigits && (
                <a
                  href={`https://wa.me/${publicConfig.whatsappDigits}?text=${encodeURIComponent(
                    whatsappTemplate
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 rounded-xl bg-[#256D4E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <span>Send via Official WhatsApp</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              {publicConfig?.whatsappChannelUrl && (
                <a
                  href={publicConfig.whatsappChannelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 rounded-xl border border-[#15803D]/40 text-xs font-semibold text-[#15803D] dark:text-[#86EFAC] inline-flex items-center gap-1.5"
                >
                  <span>WhatsApp Channel</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              {(publicConfig?.xUrl || publicConfig?.xHandle) && (
                <a
                  href={
                    publicConfig.xUrl ||
                    `https://x.com/${(publicConfig.xHandle || '').replace(/^@+/, '')}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] inline-flex items-center gap-1.5"
                >
                  <span>Follow {publicConfig.xHandle || 'BTC'} on X</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>

          <pre className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/60 dark:bg-[#0B1A15] p-4 text-xs text-[#18181B] dark:text-[#F4F6FF] whitespace-pre-wrap font-mono overflow-x-auto">
            {whatsappTemplate}
          </pre>

          {!publicConfig?.whatsappDigits && (
            <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
              Note: No direct WhatsApp intake number is configured yet (<code className="font-mono">BTC_WHATSAPP_NUMBER</code> or Admin Channels tab). Copy the formatted template above or submit directly in the contributor form.
            </p>
          )}
        </section>
      </div>
    </AppShell>
  );
};
