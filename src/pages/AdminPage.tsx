import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Edit3,
  ExternalLink,
  Flag,
  FolderPlus,
  Inbox,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  MessageSquareWarning,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { useAuthSession } from '../hooks/useAuthContext.tsx';
import {
  adminCreateAnnouncement,
  adminCreateCategory,
  adminCreateOpportunity,
  adminPatchOpportunity,
  adminPreviewIngestion,
  adminQueueIngestionDraft,
  adminReviewSubmission,
  adminUpdateAnnouncement,
  adminUpdateCategory,
  adminUpdateContributor,
  adminUpdateReport,
  claimAdminPasscode,
  fetchAdminOverview,
  getAdminAuthStatus,
  loginAdmin,
  type AdminOverviewData,
  type IngestionPreviewResult,
} from '../lib/api.ts';
import { formatWatDate, formatWatDateTime } from '../lib/dates.ts';
import {
  PARTICIPATION_MODES,
  type ParticipationMode,
  type SubmissionProposedFields,
  type SubmissionRecord,
} from '../shared/types.ts';

type AdminTab =
  | 'queue'
  | 'ingestion'
  | 'listings'
  | 'categories'
  | 'contributors'
  | 'announcements'
  | 'reports'
  | 'audit';

const SAMPLE_WHATSAPP_FORWARD = `📢 *COWRYTECH UNDERGRADUATE PRODUCT & ENGINEERING FELLOWSHIP 2026*
Open to 200L–400L students across Nigerian universities (Engineering, CS, Design & Business).
✅ 12-week hybrid mentorship + ₦120,000 monthly stipend
📍 Lagos & Remote
🗓️ Application closes 30 July 2026
Apply via official portal: https://cowrytech.example.org/fellowship`;

export const AdminPage: React.FC = () => {
  const { savedIds } = useAppStorage();
  const { adminToken, setAdminToken } = useAuthSession();

  const [authStatus, setAuthStatus] = useState<{
    envConfigured: boolean;
    needsClaim: boolean;
  } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [tab, setTab] = useState<AdminTab>('queue');
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});

  // Queue & Listing Filters + Inline Moderation Edits
  const [queueFilter, setQueueFilter] = useState<string>('all');
  const [queueQuery, setQueueQuery] = useState<string>('');
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editedFields, setEditedFields] = useState<Partial<SubmissionProposedFields>>({});
  const [listingFilter, setListingFilter] = useState<string>('all');
  const [listingQuery, setListingQuery] = useState<string>('');

  // New Category
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // New Announcement
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  // Quick verified opportunity create
  const [newTitle, setNewTitle] = useState('');
  const [newCat, setNewCat] = useState('Internships');
  const [newOrg, setNewOrg] = useState('');
  const [newInst, setNewInst] = useState('Multi-institution / Open');
  const [newSummary, setNewSummary] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newLoc, setNewLoc] = useState('Nigeria (Remote)');
  const [newMode, setNewMode] = useState<ParticipationMode>('Online');
  const [newElig, setNewElig] = useState('Open to undergraduates');
  const [newUrl, setNewUrl] = useState('https://');

  // WhatsApp / Forwarded Announcement Ingestion Prototype
  const [ingestRaw, setIngestRaw] = useState('');
  const [ingestBusy, setIngestBusy] = useState(false);
  const [ingestResult, setIngestResult] = useState<IngestionPreviewResult | null>(null);
  const [ingestDraft, setIngestDraft] = useState({
    title: '',
    category: 'Internships',
    organiser: '',
    institution: 'Multi-institution / Open',
    location: '',
    mode: 'Online' as ParticipationMode,
    eligibility: '',
    fee: 'Free',
    source_url: '',
    registration_url: '',
    summary: '',
    description: '',
  });

  useEffect(() => {
    getAdminAuthStatus().then(setAuthStatus).catch(() => {});
  }, []);

  const loadOverview = useCallback(async () => {
    if (!adminToken) return;
    try {
      const data = await fetchAdminOverview(adminToken);
      setOverview(data);
    } catch (err) {
      if (err instanceof Error && err.message === 'UNAUTHORIZED') {
        setAdminToken(null);
      }
    }
  }, [adminToken, setAdminToken]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const filteredSubmissions = useMemo(() => {
    if (!overview) return [];
    const q = queueQuery.trim().toLowerCase();
    return overview.submissions.filter((sub) => {
      if (queueFilter !== 'all' && sub.status !== queueFilter) return false;
      if (!q) return true;
      return (
        sub.proposed_fields.title.toLowerCase().includes(q) ||
        sub.proposed_fields.organiser.toLowerCase().includes(q) ||
        sub.proposed_fields.category.toLowerCase().includes(q) ||
        (sub.contributor_name || '').toLowerCase().includes(q)
      );
    });
  }, [overview, queueFilter, queueQuery]);

  const filteredOpportunities = useMemo(() => {
    if (!overview) return [];
    const q = listingQuery.trim().toLowerCase();
    return overview.opportunities.filter((opp) => {
      if (listingFilter !== 'all' && opp.status !== listingFilter) return false;
      if (!q) return true;
      return (
        opp.title.toLowerCase().includes(q) ||
        opp.organiser.toLowerCase().includes(q) ||
        opp.institution.toLowerCase().includes(q) ||
        opp.category.toLowerCase().includes(q)
      );
    });
  }, [overview, listingFilter, listingQuery]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const token = authStatus?.needsClaim
        ? await claimAdminPasscode(passcode)
        : await loginAdmin(passcode);
      setAdminToken(token);
      setPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const openModerationEditor = (sub: SubmissionRecord) => {
    if (editingSubId === sub.id) {
      setEditingSubId(null);
      setEditedFields({});
      return;
    }
    setEditingSubId(sub.id);
    setEditedFields({
      title: sub.proposed_fields.title,
      category: sub.proposed_fields.category,
      organiser: sub.proposed_fields.organiser,
      institution: sub.proposed_fields.institution,
      location: sub.proposed_fields.location,
      fee: sub.proposed_fields.fee,
      eligibility: sub.proposed_fields.eligibility,
      source_url: sub.proposed_fields.source_url,
      registration_url: sub.proposed_fields.registration_url,
      summary: sub.proposed_fields.summary,
    });
  };

  const handleReviewSubmission = async (
    id: string,
    action: 'approve' | 'reject' | 'request_updates'
  ) => {
    if (!adminToken) return;
    const note = (rejectNotes[id] || '').trim();
    if ((action === 'reject' || action === 'request_updates') && note.length < 3) {
      setActionMessage(
        action === 'reject'
          ? 'Enter brief feedback in the note field before rejecting.'
          : 'Enter specific update instructions in the note field before requesting updates.'
      );
      return;
    }
    try {
      await adminReviewSubmission(adminToken, id, {
        action,
        review_note: note || undefined,
        proposed_fields: editingSubId === id ? editedFields : undefined,
      });
      setActionMessage(
        action === 'approve'
          ? 'Submission approved and published live.'
          : action === 'request_updates'
            ? 'Updates requested from contributor with moderation notes.'
            : 'Submission rejected with feedback.'
      );
      if (editingSubId === id) {
        setEditingSubId(null);
        setEditedFields({});
      }
      await loadOverview();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await adminCreateCategory(adminToken, { name: catName.trim(), description: catDesc.trim() });
      setCatName('');
      setCatDesc('');
      setActionMessage('Category added to live explorer & onboarding.');
      await loadOverview();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Could not add category.');
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await adminCreateAnnouncement(adminToken, {
        title: annTitle.trim(),
        body: annBody.trim(),
      });
      setAnnTitle('');
      setAnnBody('');
      setActionMessage('Platform announcement published to Alerts.');
      await loadOverview();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Could not post announcement.');
    }
  };

  const handleCreateVerified = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await adminCreateOpportunity(adminToken, {
        title: newTitle.trim(),
        category: newCat,
        organiser: newOrg.trim(),
        institution: newInst.trim(),
        summary: newSummary.trim(),
        description: newDesc.trim(),
        location: newLoc.trim(),
        mode: newMode,
        eligibility: newElig.trim(),
        fee: 'Free',
        source_url: newUrl.trim(),
        registration_url: newUrl.trim(),
        featured: true,
      });
      setNewTitle('');
      setNewOrg('');
      setNewSummary('');
      setNewDesc('');
      setActionMessage('Verified opportunity published directly.');
      await loadOverview();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Could not create listing.');
    }
  };

  const handlePreviewIngestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setIngestBusy(true);
    setActionMessage(null);
    try {
      const result = await adminPreviewIngestion(adminToken, {
        raw_text: ingestRaw,
        source_channel: 'WhatsApp Community Forward (Intake)',
      });
      setIngestResult(result);
      setIngestDraft({
        title: result.preview.title || '',
        category: result.preview.category || 'Other',
        organiser: result.preview.organiser || '',
        institution: result.preview.institution || 'Multi-institution / Open',
        location: result.preview.location || '',
        mode: result.preview.mode || 'Online',
        eligibility: result.preview.eligibility || '',
        fee: result.preview.fee || 'Free',
        source_url: result.preview.source_url || '',
        registration_url: result.preview.registration_url || result.preview.source_url || '',
        summary: result.preview.summary || '',
        description: result.preview.description || '',
      });
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Ingestion preview failed.');
    } finally {
      setIngestBusy(false);
    }
  };

  const handleQueueIngestedDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await adminQueueIngestionDraft(adminToken, ingestDraft);
      setActionMessage('Extracted draft queued into Review Queue for human verification (not auto-published).');
      setIngestRaw('');
      setIngestResult(null);
      setTab('queue');
      await loadOverview();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Could not queue draft.');
    }
  };

  return (
    <AppShell pageTitle="Moderator Console" savedCount={savedIds.length}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
              <ShieldCheck className="w-4 h-4" />
              <span>Admin &amp; Moderation Dashboard</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#242A26] dark:text-[#F4EFE7] mt-1">
              Beyond the Classroom Moderation
            </h1>
          </div>

          {adminToken && (
            <button
              type="button"
              onClick={() => setAdminToken(null)}
              className="min-h-[42px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          )}
        </div>

        {!adminToken ? (
          <section className="max-w-md rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-6 sm:p-8 space-y-4">
            <div className="w-10 h-10 rounded-xl bg-[#DCE6DA] dark:bg-[#173128] text-[#173D32] dark:text-[#D8C39E] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
              {authStatus?.needsClaim
                ? 'Set Initial Moderator Passcode'
                : 'Sign In as Moderator'}
            </h2>
            <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC]">
              {authStatus?.needsClaim
                ? 'No admin passcode is configured yet. Create an 8+ character passcode to manage submissions, categories, contributors, and reports.'
                : 'Enter your moderator passcode to open the review queue. Session tokens stay strictly in memory.'}
            </p>
            <form onSubmit={handleAuth} className="space-y-3">
              <label htmlFor="admin-passcode" className="sr-only">
                Moderator passcode
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                minLength={8}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter moderator passcode"
                className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3.5 text-sm"
              />
              {authError && (
                <p className="text-xs font-medium text-[#B44842] dark:text-[#E57D76]">
                  {authError}
                </p>
              )}
              <button
                type="submit"
                disabled={authBusy}
                className="w-full min-h-[44px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-sm font-semibold"
              >
                {authBusy
                  ? 'Signing in...'
                  : authStatus?.needsClaim
                    ? 'Claim & Open Console'
                    : 'Sign In'}
              </button>
            </form>
          </section>
        ) : overview ? (
          <div className="space-y-6">
            {/* Summary Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
              {[
                { label: 'Pending Queue', val: overview.counts.pendingSubmissions },
                { label: 'Updates Req.', val: overview.counts.updatesRequestedSubmissions || 0 },
                { label: 'Published', val: overview.counts.published },
                { label: 'Expired', val: overview.counts.expired },
                { label: 'Open Reports', val: overview.counts.openReports },
                { label: 'Contributors', val: overview.counts.contributors },
                { label: 'Subscribers', val: overview.counts.newsletterCount },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4"
                >
                  <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">{m.label}</p>
                  <p className="mt-1 font-display text-2xl font-bold font-mono tabular-nums text-[#173D32] dark:text-[#D8C39E]">
                    {m.val}
                  </p>
                </div>
              ))}
            </div>

            {actionMessage && (
              <div className="rounded-xl border border-[#256D4E]/30 bg-[#DCE6DA]/60 dark:bg-[#173128] px-4 py-3 text-xs font-semibold text-[#173D32] dark:text-[#D8C39E]">
                {actionMessage}
              </div>
            )}

            {/* Tabs */}
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'queue', label: `Review Queue (${overview.counts.pendingSubmissions})` },
                { id: 'ingestion', label: 'Ingestion Inbox' },
                { id: 'listings', label: `Listings (${overview.opportunities.length})` },
                { id: 'categories', label: `Categories (${overview.categories.length})` },
                { id: 'contributors', label: `Contributors (${overview.contributors.length})` },
                { id: 'announcements', label: 'Announcements' },
                { id: 'reports', label: `Reports (${overview.counts.openReports})` },
                { id: 'audit', label: `Audit Log (${overview.audit_logs.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as AdminTab)}
                  className={`min-h-[40px] px-4 rounded-xl border text-xs font-semibold transition-colors ${
                    tab === t.id
                      ? 'border-[#173D32] bg-[#173D32] text-[#F7EFE6] dark:border-[#D8C39E] dark:bg-[#D8C39E] dark:text-[#102C25]'
                      : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#747C75] dark:text-[#A6B5AC]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab 1: Review Queue with filters, duplicate warnings, inline editing & request_updates */}
            {tab === 'queue' && (
              <div className="space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'pending', label: 'Pending' },
                      { id: 'updates_requested', label: 'Updates Requested' },
                      { id: 'published', label: 'Published' },
                      { id: 'rejected', label: 'Rejected' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setQueueFilter(f.id)}
                        className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold ${
                          queueFilter === f.id
                            ? 'border-[#173D32] bg-[#173D32] text-[#F7EFE6] dark:border-[#D8C39E] dark:bg-[#D8C39E] dark:text-[#102C25]'
                            : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#747C75]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full md:w-72">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#747C75]" />
                    <input
                      type="search"
                      value={queueQuery}
                      onChange={(e) => setQueueQuery(e.target.value)}
                      placeholder="Filter queue by title, host..."
                      className="w-full min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] pl-9 pr-3 text-xs"
                    />
                  </div>
                </div>

                {filteredSubmissions.length === 0 ? (
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-8 text-center text-sm text-[#747C75]">
                    No matching submissions in this view.
                  </div>
                ) : (
                  filteredSubmissions.map((sub) => {
                    const dupFlags = overview.duplicateFlags[sub.id] || [];
                    const isReviewable =
                      sub.status === 'pending' || sub.status === 'updates_requested';
                    const isEditing = editingSubId === sub.id;
                    return (
                      <div
                        key={sub.id}
                        className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                            {sub.status.replace('_', ' ')} · {sub.proposed_fields.category}
                          </span>
                          <span className="font-mono text-[#747C75]">
                            {formatWatDate(sub.created_at)}
                          </span>
                        </div>

                        {dupFlags.length > 0 && (
                          <div className="rounded-xl border border-[#B44842]/30 bg-[#B44842]/10 px-3 py-2 text-xs text-[#B44842] dark:text-[#E57D76] flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>Possible duplicate match: {dupFlags.join('; ')}</span>
                          </div>
                        )}

                        <h3 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                          {sub.proposed_fields.title}
                        </h3>
                        <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                          By {sub.contributor_name || 'Contributor'} ({sub.submitter_contact_private}) ·{' '}
                          {sub.proposed_fields.organiser} · {sub.proposed_fields.institution}
                        </p>
                        <p className="text-sm text-[#242A26]/90 dark:text-[#F4EFE7]/90">
                          {sub.proposed_fields.summary}
                        </p>

                        {(sub.proposed_fields.supporting_evidence || sub.proposed_fields.contact_info) && (
                          <div className="text-xs text-[#747C75] dark:text-[#A6B5AC] space-y-0.5">
                            {sub.proposed_fields.supporting_evidence && (
                              <p>
                                <strong>Proof / Reference:</strong> {sub.proposed_fields.supporting_evidence}
                              </p>
                            )}
                            {sub.proposed_fields.contact_info && (
                              <p>
                                <strong>Inquiry Contact:</strong> {sub.proposed_fields.contact_info}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-4 text-xs">
                          <a
                            href={sub.proposed_fields.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#173D32] dark:text-[#D8C39E] underline"
                          >
                            Source URL <ExternalLink className="w-3 h-3" />
                          </a>
                          <a
                            href={sub.proposed_fields.registration_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#173D32] dark:text-[#D8C39E] underline"
                          >
                            Application URL <ExternalLink className="w-3 h-3" />
                          </a>
                          {isReviewable && (
                            <button
                              type="button"
                              onClick={() => openModerationEditor(sub)}
                              className="inline-flex items-center gap-1 font-semibold text-[#173D32] dark:text-[#D8C39E] underline"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>{isEditing ? 'Hide Field Edits' : 'Edit Details Before Review'}</span>
                            </button>
                          )}
                        </div>

                        {isEditing && (
                          <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/45 dark:bg-[#0B1A15] p-4 space-y-3">
                            <p className="text-xs font-semibold text-[#173D32] dark:text-[#D8C39E]">
                              Edit moderated fields before approving or requesting updates:
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <input
                                type="text"
                                value={editedFields.title || ''}
                                onChange={(e) =>
                                  setEditedFields((prev) => ({ ...prev, title: e.target.value }))
                                }
                                placeholder="Title"
                                className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs"
                              />
                              <select
                                value={editedFields.category || sub.proposed_fields.category}
                                onChange={(e) =>
                                  setEditedFields((prev) => ({ ...prev, category: e.target.value }))
                                }
                                className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs"
                              >
                                {overview.categories.map((c) => (
                                  <option key={c.id} value={c.name}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={editedFields.organiser || ''}
                                onChange={(e) =>
                                  setEditedFields((prev) => ({ ...prev, organiser: e.target.value }))
                                }
                                placeholder="Organiser"
                                className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs"
                              />
                              <input
                                type="text"
                                value={editedFields.location || ''}
                                onChange={(e) =>
                                  setEditedFields((prev) => ({ ...prev, location: e.target.value }))
                                }
                                placeholder="Location"
                                className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs"
                              />
                              <input
                                type="url"
                                value={editedFields.source_url || ''}
                                onChange={(e) =>
                                  setEditedFields((prev) => ({ ...prev, source_url: e.target.value }))
                                }
                                placeholder="Source URL"
                                className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs"
                              />
                              <input
                                type="url"
                                value={editedFields.registration_url || ''}
                                onChange={(e) =>
                                  setEditedFields((prev) => ({
                                    ...prev,
                                    registration_url: e.target.value,
                                  }))
                                }
                                placeholder="Registration URL"
                                className="min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs"
                              />
                            </div>
                            <input
                              type="text"
                              value={editedFields.eligibility || ''}
                              onChange={(e) =>
                                setEditedFields((prev) => ({ ...prev, eligibility: e.target.value }))
                              }
                              placeholder="Eligibility"
                              className="w-full min-h-[38px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs"
                            />
                            <textarea
                              rows={2}
                              value={editedFields.summary || ''}
                              onChange={(e) =>
                                setEditedFields((prev) => ({ ...prev, summary: e.target.value }))
                              }
                              placeholder="Summary"
                              className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-2.5 text-xs"
                            />
                          </div>
                        )}

                        {isReviewable && (
                          <div className="pt-3 border-t border-[#DFD7C8] dark:border-[#214036] flex flex-col lg:flex-row gap-2.5">
                            <input
                              type="text"
                              value={rejectNotes[sub.id] || ''}
                              onChange={(e) =>
                                setRejectNotes((prev) => ({ ...prev, [sub.id]: e.target.value }))
                              }
                              placeholder="Moderation note (required for Request Updates or Reject)..."
                              className="flex-1 min-h-[42px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => void handleReviewSubmission(sub.id, 'approve')}
                                className="min-h-[42px] px-4 rounded-xl bg-[#256D4E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Approve &amp; Publish</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleReviewSubmission(sub.id, 'request_updates')
                                }
                                className="min-h-[42px] px-4 rounded-xl border border-[#173D32] text-[#173D32] dark:border-[#D8C39E] dark:text-[#D8C39E] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                              >
                                <MessageSquareWarning className="w-4 h-4" />
                                <span>Request Updates</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleReviewSubmission(sub.id, 'reject')}
                                className="min-h-[42px] px-4 rounded-xl bg-[#B44842] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                              >
                                <XCircle className="w-4 h-4" />
                                <span>Reject</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Tab 1B: WhatsApp & Community Ingestion Inbox */}
            {tab === 'ingestion' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <section className="lg:col-span-5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-4">
                  <div className="flex items-start gap-2.5">
                    <Inbox className="w-5 h-5 text-[#173D32] dark:text-[#D8C39E] shrink-0 mt-0.5" />
                    <div>
                      <h2 className="font-display text-base font-semibold">
                        Forwarded Announcement Inbox
                      </h2>
                      <p className="text-xs text-[#747C75] dark:text-[#A6B5AC] mt-1">
                        Extracts structured opportunity details from consented WhatsApp or community forward messages and queues them for human verification—never auto-publishing.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIngestRaw(SAMPLE_WHATSAPP_FORWARD)}
                    className="min-h-[36px] px-3 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold text-[#173D32] dark:text-[#D8C39E]"
                  >
                    Load Sample Forwarded Alert
                  </button>

                  <form onSubmit={handlePreviewIngestion} className="space-y-3">
                    <label htmlFor="ingest-raw-msg" className="sr-only">
                      Paste forwarded WhatsApp or Telegram announcement text
                    </label>
                    <textarea
                      id="ingest-raw-msg"
                      rows={7}
                      required
                      value={ingestRaw}
                      onChange={(e) => setIngestRaw(e.target.value)}
                      placeholder="Paste raw forwarded opportunity text here..."
                      className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-3 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={ingestBusy || ingestRaw.trim().length < 20}
                      className="w-full min-h-[42px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {ingestBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                      <span>Run Extraction Preview</span>
                    </button>
                  </form>
                </section>

                <section className="lg:col-span-7 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-4">
                  {!ingestResult ? (
                    <div className="py-12 text-center space-y-2 text-xs text-[#747C75] dark:text-[#A6B5AC]">
                      <Sparkles className="w-8 h-8 mx-auto opacity-60 text-[#173D32] dark:text-[#D8C39E]" />
                      <p className="font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                        No extraction preview run yet
                      </p>
                      <p>
                        Paste a forwarded notice on the left to inspect extracted fields, flagged missing links/deadlines, and send to Review Queue.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleQueueIngestedDraft} className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-base font-semibold">
                          Extracted Draft (Human Review Required)
                        </h3>
                        <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-[#DCE6DA] dark:bg-[#173128] text-[#173D32] dark:text-[#D8C39E]">
                          {ingestResult.extractorMode === 'gemini-structured'
                            ? 'Gemini Structured Extractor'
                            : 'Deterministic Heuristic Extractor'}
                        </span>
                      </div>

                      {ingestResult.preview.missingOrAmbiguousFields.length > 0 && (
                        <div className="rounded-xl border border-[#B44842]/30 bg-[#B44842]/10 p-3 space-y-1 text-xs text-[#B44842] dark:text-[#E57D76]">
                          <p className="font-semibold flex items-center gap-1.5">
                            <AlertTriangle className="w-4 h-4" />
                            <span>Missing or ambiguous details flagged:</span>
                          </p>
                          <ul className="list-disc list-inside space-y-0.5">
                            {ingestResult.preview.missingOrAmbiguousFields.map((flag) => (
                              <li key={flag}>{flag}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          required
                          value={ingestDraft.title}
                          onChange={(e) => setIngestDraft((d) => ({ ...d, title: e.target.value }))}
                          placeholder="Title"
                          className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        />
                        <select
                          value={ingestDraft.category}
                          onChange={(e) => setIngestDraft((d) => ({ ...d, category: e.target.value }))}
                          className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        >
                          {overview.categories.map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          value={ingestDraft.organiser}
                          onChange={(e) =>
                            setIngestDraft((d) => ({ ...d, organiser: e.target.value }))
                          }
                          placeholder="Organiser"
                          className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        />
                        <input
                          type="text"
                          required
                          value={ingestDraft.location}
                          onChange={(e) =>
                            setIngestDraft((d) => ({ ...d, location: e.target.value }))
                          }
                          placeholder="Location"
                          className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        />
                        <input
                          type="url"
                          required
                          value={ingestDraft.source_url}
                          onChange={(e) =>
                            setIngestDraft((d) => ({ ...d, source_url: e.target.value }))
                          }
                          placeholder="Verified Source URL (https://...)"
                          className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        />
                        <input
                          type="url"
                          required
                          value={ingestDraft.registration_url}
                          onChange={(e) =>
                            setIngestDraft((d) => ({ ...d, registration_url: e.target.value }))
                          }
                          placeholder="Registration URL (https://...)"
                          className="min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                        />
                      </div>

                      <input
                        type="text"
                        required
                        value={ingestDraft.eligibility}
                        onChange={(e) =>
                          setIngestDraft((d) => ({ ...d, eligibility: e.target.value }))
                        }
                        placeholder="Eligibility"
                        className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                      />
                      <textarea
                        rows={2}
                        required
                        value={ingestDraft.summary}
                        onChange={(e) =>
                          setIngestDraft((d) => ({ ...d, summary: e.target.value }))
                        }
                        placeholder="Summary"
                        className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-2.5 text-xs"
                      />
                      <textarea
                        rows={3}
                        required
                        value={ingestDraft.description}
                        onChange={(e) =>
                          setIngestDraft((d) => ({ ...d, description: e.target.value }))
                        }
                        placeholder="Full description"
                        className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-2.5 text-xs"
                      />

                      <button
                        type="submit"
                        className="w-full min-h-[42px] rounded-xl bg-[#256D4E] text-white text-xs font-semibold"
                      >
                        Send Draft to Pending Review Queue
                      </button>
                    </form>
                  )}
                </section>
              </div>
            )}

            {/* Tab 2: Listings Catalog + Filters + Quick Direct Create */}
            {tab === 'listings' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {['all', 'published', 'expired', 'cancelled', 'archived'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setListingFilter(st)}
                          className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold capitalize ${
                            listingFilter === st
                              ? 'border-[#173D32] bg-[#173D32] text-[#F7EFE6] dark:border-[#D8C39E] dark:bg-[#D8C39E] dark:text-[#102C25]'
                              : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#747C75]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                    <div className="relative sm:w-56">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#747C75]" />
                      <input
                        type="search"
                        value={listingQuery}
                        onChange={(e) => setListingQuery(e.target.value)}
                        placeholder="Search listings..."
                        className="w-full min-h-[36px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] pl-8 pr-3 text-xs"
                      />
                    </div>
                  </div>

                  {filteredOpportunities.map((opp) => (
                    <div
                      key={opp.id}
                      className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                          {opp.status} · {opp.category}
                          {opp.featured ? ' · Featured' : ''}
                          {opp.is_sample ? ' · Sample' : ''}
                        </p>
                        <p className="font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7] truncate">
                          {opp.title}
                        </p>
                        <p className="text-xs text-[#747C75] truncate">
                          {opp.organiser} · {opp.institution}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await adminPatchOpportunity(adminToken, opp.id, {
                              featured: !opp.featured,
                            });
                            await loadOverview();
                          }}
                          className="min-h-[36px] px-3 rounded-lg border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold"
                        >
                          {opp.featured ? 'Unfeature' : 'Feature'}
                        </button>
                        {!opp.verified_at && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminPatchOpportunity(adminToken, opp.id, {
                                mark_verified: true,
                                status: 'published',
                              });
                              await loadOverview();
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-[#256D4E] text-white text-xs font-semibold"
                          >
                            Verify Source
                          </button>
                        )}
                        {opp.status !== 'published' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminPatchOpportunity(adminToken, opp.id, {
                                status: 'published',
                              });
                              await loadOverview();
                            }}
                            className="min-h-[36px] px-3 rounded-lg border border-[#256D4E]/40 text-[#256D4E] dark:text-[#7FD1A7] text-xs font-semibold"
                          >
                            Restore
                          </button>
                        )}
                        {opp.status !== 'expired' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminPatchOpportunity(adminToken, opp.id, {
                                status: 'expired',
                              });
                              await loadOverview();
                            }}
                            className="min-h-[36px] px-3 rounded-lg border border-[#B44842]/40 text-[#B44842] text-xs font-semibold"
                          >
                            Mark Expired
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleCreateVerified}
                  className="lg:col-span-5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3"
                >
                  <h2 className="font-display text-base font-semibold">
                    Publish Verified Listing
                  </h2>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Title"
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                  />
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                  >
                    {overview.categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={newOrg}
                    onChange={(e) => setNewOrg(e.target.value)}
                    placeholder="Organiser"
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={newInst}
                    onChange={(e) => setNewInst(e.target.value)}
                    placeholder="Institution"
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={newLoc}
                      onChange={(e) => setNewLoc(e.target.value)}
                      placeholder="Location"
                      className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                    />
                    <select
                      value={newMode}
                      onChange={(e) => setNewMode(e.target.value as ParticipationMode)}
                      className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                    >
                      {PARTICIPATION_MODES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    required
                    value={newElig}
                    onChange={(e) => setNewElig(e.target.value)}
                    placeholder="Eligibility"
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                  />
                  <input
                    type="url"
                    required
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    placeholder="Official URL (https://...)"
                    className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-xs"
                  />
                  <textarea
                    rows={2}
                    required
                    value={newSummary}
                    onChange={(e) => setNewSummary(e.target.value)}
                    placeholder="Short summary (15+ chars)"
                    className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-2.5 text-xs"
                  />
                  <textarea
                    rows={3}
                    required
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Full description (30+ chars)"
                    className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-2.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full min-h-[42px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold"
                  >
                    Create &amp; Publish Verified
                  </button>
                </form>
              </div>
            )}

            {/* Tab 3: Expandable Categories Manager */}
            {tab === 'categories' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-2.5">
                  {overview.categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                          {cat.name}
                        </p>
                        <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                          {cat.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminUpdateCategory(adminToken, cat.id, { active: !cat.active });
                          await loadOverview();
                        }}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold shrink-0 ${
                          cat.active
                            ? 'bg-[#256D4E] text-white'
                            : 'border border-[#DFD7C8] dark:border-[#214036] text-[#747C75]'
                        }`}
                      >
                        {cat.active ? 'Active' : 'Hidden'}
                      </button>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleCreateCategory}
                  className="lg:col-span-5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <FolderPlus className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" />
                    <h2 className="font-display text-base font-semibold">
                      Add Expandable Category
                    </h2>
                  </div>
                  <input
                    type="text"
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="e.g. Research Assistants"
                    className="w-full min-h-[42px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-sm"
                  />
                  <textarea
                    rows={2}
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                    placeholder="Brief description shown during onboarding..."
                    className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-3 text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full min-h-[42px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold"
                  >
                    Add Category
                  </button>
                </form>
              </div>
            )}

            {/* Tab 4: Contributors Moderation */}
            {tab === 'contributors' && (
              <div className="space-y-3">
                {overview.contributors.length === 0 ? (
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-8 text-center text-sm text-[#747C75]">
                    No registered contributors yet.
                  </div>
                ) : (
                  overview.contributors.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3">
                        <Users className="w-5 h-5 text-[#173D32] dark:text-[#D8C39E] mt-0.5" />
                        <div>
                          <p className="font-display text-sm font-semibold">
                            {c.name} · {c.organisation}
                          </p>
                          <p className="text-xs text-[#747C75]">
                            {c.institution} · {c.email} · Status: <strong>{c.status}</strong>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {c.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminUpdateContributor(adminToken, c.id, 'approved');
                              await loadOverview();
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-[#256D4E] text-white text-xs font-semibold"
                          >
                            Approve
                          </button>
                        )}
                        {c.status !== 'suspended' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminUpdateContributor(adminToken, c.id, 'suspended');
                              await loadOverview();
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-[#B44842] text-white text-xs font-semibold"
                          >
                            Suspend
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab 5: Platform Announcements */}
            {tab === 'announcements' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-3">
                  {overview.announcements.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 flex items-start justify-between gap-4"
                    >
                      <div>
                        <p className="font-display text-sm font-semibold">{a.title}</p>
                        <p className="text-xs text-[#747C75] mt-1">{a.body}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminUpdateAnnouncement(adminToken, a.id, !a.active);
                          await loadOverview();
                        }}
                        className="min-h-[36px] px-3 rounded-lg border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold shrink-0"
                      >
                        {a.active ? 'Active' : 'Archived'}
                      </button>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleCreateAnnouncement}
                  className="lg:col-span-5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" />
                    <h2 className="font-display text-base font-semibold">
                      Publish Platform Announcement
                    </h2>
                  </div>
                  <input
                    type="text"
                    required
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Announcement title"
                    className="w-full min-h-[42px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] px-3 text-sm"
                  />
                  <textarea
                    rows={3}
                    required
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Message visible inside student Alerts..."
                    className="w-full rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/50 dark:bg-[#0B1A15] p-3 text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full min-h-[42px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold"
                  >
                    Publish Notice
                  </button>
                </form>
              </div>
            )}

            {/* Tab 6: Reports */}
            {tab === 'reports' && (
              <div className="space-y-3">
                {overview.reports.length === 0 ? (
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-8 text-center text-sm text-[#747C75]">
                    No user reports received.
                  </div>
                ) : (
                  overview.reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3">
                        <Flag className="w-4 h-4 text-[#B44842] mt-1 shrink-0" />
                        <div>
                          <p className="font-display text-sm font-semibold">
                            {rep.opportunity_title} · {rep.reason}
                          </p>
                          <p className="text-xs text-[#747C75] mt-0.5">
                            {rep.details} ({rep.status})
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {rep.status === 'open' && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                await adminUpdateReport(adminToken, rep.id, 'resolved');
                                await loadOverview();
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-[#256D4E] text-white text-xs font-semibold"
                            >
                              Resolve
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await adminUpdateReport(adminToken, rep.id, 'dismissed');
                                await loadOverview();
                              }}
                              className="min-h-[36px] px-3 rounded-lg border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold"
                            >
                              Dismiss
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab 7: Audit Log */}
            {tab === 'audit' && (
              <div className="space-y-3">
                {overview.audit_logs.length === 0 ? (
                  <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-8 text-center text-sm text-[#747C75]">
                    No moderation audit actions recorded yet.
                  </div>
                ) : (
                  overview.audit_logs.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <ClipboardList className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E] mt-1 shrink-0" />
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#173D32] dark:text-[#D8C39E]">
                            {entry.action} · {entry.target_type}
                          </p>
                          <p className="font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                            {entry.target_label}
                          </p>
                          {entry.note && (
                            <p className="text-xs text-[#747C75] dark:text-[#A6B5AC] mt-0.5">
                              {entry.note}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="text-right text-[11px] font-mono text-[#747C75] dark:text-[#A6B5AC] shrink-0">
                        <p>{entry.actor}</p>
                        <p>{formatWatDateTime(entry.timestamp)}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="h-48 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5]/60 animate-pulse" />
        )}
      </div>
    </AppShell>
  );
};
