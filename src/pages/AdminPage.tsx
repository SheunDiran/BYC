import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  LogOut,
  PlusCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import {
  adminCreateOpportunity,
  adminPatchOpportunity,
  adminUpdateReport,
  claimAdminPasscode,
  fetchAdminOverview,
  getAdminAuthStatus,
  loginAdmin,
  type AdminOverviewData,
} from '../lib/api.ts';
import { formatWatDateTime } from '../lib/dates.ts';
import {
  OPPORTUNITY_CATEGORIES,
  PARTICIPATION_MODES,
  type Opportunity,
  type OpportunityCategory,
  type OpportunityStatus,
  type ParticipationMode,
} from '../shared/types.ts';

type AdminTab = 'pending' | 'listings' | 'create' | 'reports' | 'roadmap';

export const AdminPage: React.FC = () => {
  const { savedIds } = useAppStorage();

  // Strictly in-memory session token (never stored in localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<{
    envConfigured: boolean;
    needsClaim: boolean;
  } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('pending');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Edit modal state
  const [editingOpp, setEditingOpp] = useState<Opportunity | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editOrganiser, setEditOrganiser] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editEligibility, setEditEligibility] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editFee, setEditFee] = useState('');
  const [editSourceUrl, setEditSourceUrl] = useState('');
  const [editRegUrl, setEditRegUrl] = useState('');
  const [editCategory, setEditCategory] = useState<OpportunityCategory>('Events');
  const [editMode, setEditMode] = useState<ParticipationMode>('Physical');
  const [editFeatured, setEditFeatured] = useState(false);

  // Reject prompt state
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Create verified listing state
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<OpportunityCategory>('Events');
  const [newOrganiser, setNewOrganiser] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newMode, setNewMode] = useState<ParticipationMode>('Physical');
  const [newEligibility, setNewEligibility] = useState('');
  const [newFee, setNewFee] = useState('Free');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newRegUrl, setNewRegUrl] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [newStart, setNewStart] = useState('');
  const [newFeatured, setNewFeatured] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    void getAdminAuthStatus()
      .then(setAuthStatus)
      .catch(() => setAuthStatus({ envConfigured: false, needsClaim: false }));
  }, []);

  const loadOverview = useCallback(async (authToken: string) => {
    setLoadingOverview(true);
    try {
      const data = await fetchAdminOverview(authToken);
      setOverview(data);
    } catch (err) {
      if (err instanceof Error && err.message === 'UNAUTHORIZED') {
        setToken(null);
        setAuthError('Session expired. Please sign in again.');
      }
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      void loadOverview(token);
    }
  }, [token, loadOverview]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      if (authStatus?.needsClaim) {
        if (passcode.length < 8) {
          throw new Error('Passcode must be at least 8 characters.');
        }
        if (passcode !== confirmPasscode) {
          throw new Error('Passcodes do not match.');
        }
        const issued = await claimAdminPasscode(passcode);
        setToken(issued);
        setAuthStatus({ envConfigured: false, needsClaim: false });
      } else {
        const issued = await loginAdmin(passcode);
        setToken(issued);
      }
      setPasscode('');
      setConfirmPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const openEditor = (opp: Opportunity) => {
    setEditingOpp(opp);
    setEditTitle(opp.title);
    setEditOrganiser(opp.organiser);
    setEditSummary(opp.summary);
    setEditEligibility(opp.eligibility);
    setEditLocation(opp.location);
    setEditFee(opp.fee);
    setEditSourceUrl(opp.source_url);
    setEditRegUrl(opp.registration_url);
    setEditCategory(opp.category);
    setEditMode(opp.mode);
    setEditFeatured(opp.featured);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !editingOpp) return;
    try {
      await adminPatchOpportunity(token, editingOpp.id, {
        title: editTitle,
        organiser: editOrganiser,
        summary: editSummary,
        eligibility: editEligibility,
        location: editLocation,
        fee: editFee,
        source_url: editSourceUrl,
        registration_url: editRegUrl,
        category: editCategory,
        mode: editMode,
        featured: editFeatured,
      });
      setEditingOpp(null);
      setActionMessage(`Updated "${editTitle}".`);
      await loadOverview(token);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleStatusChange = async (
    id: string,
    status: OpportunityStatus,
    extra?: Record<string, unknown>
  ) => {
    if (!token) return;
    try {
      await adminPatchOpportunity(token, id, { status, ...extra });
      setActionMessage(`Listing updated to ${status}.`);
      setRejectingId(null);
      setRejectReason('');
      await loadOverview(token);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleCreateVerified = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setCreateError(null);
    try {
      const toIso = (v: string) =>
        v.trim() ? new Date(`${v}:00+01:00`).toISOString() : null;
      await adminCreateOpportunity(token, {
        title: newTitle,
        category: newCategory,
        organiser: newOrganiser,
        summary: newSummary,
        description: newDesc,
        location: newLocation,
        mode: newMode,
        eligibility: newEligibility,
        fee: newFee,
        source_url: newSourceUrl,
        registration_url: newRegUrl,
        deadline_at: toIso(newDeadline),
        start_at: toIso(newStart),
        featured: newFeatured,
        required_skills: [],
        interest_tags: [],
        banner_url: '',
      });
      setNewTitle('');
      setNewOrganiser('');
      setNewSummary('');
      setNewDesc('');
      setNewLocation('');
      setNewEligibility('');
      setNewSourceUrl('');
      setNewRegUrl('');
      setNewDeadline('');
      setNewStart('');
      setNewFeatured(false);
      setActionMessage('Verified listing created and published.');
      setActiveTab('listings');
      await loadOverview(token);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create listing.');
    }
  };

  const pendingItems =
    overview?.opportunities.filter((o) => o.status === 'pending') || [];

  const filteredListings =
    overview?.opportunities.filter((o) =>
      statusFilter === 'all' ? true : o.status === statusFilter
    ) || [];

  const submissionByOppId = new Map(
    (overview?.submissions || []).map((s) => [s.opportunity_id, s])
  );

  return (
    <AppShell pageTitle="Moderator Console" savedCount={savedIds.length}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6]">
              Moderator Console
            </h1>
            <p className="mt-1 text-sm text-[#66746A] dark:text-[#A5B8AC]">
              Verify sources, review community submissions, and manage opportunity statuses.
            </p>
          </div>
          {token && (
            <button
              type="button"
              onClick={() => {
                setToken(null);
                setOverview(null);
              }}
              className="min-h-[44px] px-4 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] hover:bg-[#E8EFE3] dark:hover:bg-[#162E23] inline-flex items-center gap-2 self-start sm:self-auto"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          )}
        </div>

        {/* Unauthenticated Sign-In / First-Run Claim */}
        {!token && (
          <div className="max-w-md mx-auto rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#E8EFE3] dark:bg-[#162E23] text-[#0F2F22] dark:text-[#D4A94E] flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                  {authStatus?.needsClaim
                    ? 'Claim Initial Moderator Passcode'
                    : 'Moderator Sign In'}
                </h2>
                <p className="text-xs text-[#66746A] dark:text-[#A5B8AC]">
                  Server-verified session · Protected moderation access
                </p>
              </div>
            </div>

            {authStatus?.needsClaim && (
              <p className="text-xs text-[#66746A] dark:text-[#A5B8AC] leading-relaxed rounded-xl bg-[#F8F6ED] dark:bg-[#0A1711] border border-[#E3E7DB] dark:border-[#233F32] p-3">
                No moderator passcode is configured yet. Choose an initial passcode (at least 8 characters) to lock this console, or set <code className="font-mono">ADMIN_PASSCODE</code> in environment secrets.
              </p>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-passcode"
                  className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5"
                >
                  Passcode
                </label>
                <input
                  id="admin-passcode"
                  type="password"
                  required
                  minLength={authStatus?.needsClaim ? 8 : 1}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                />
              </div>

              {authStatus?.needsClaim && (
                <div>
                  <label
                    htmlFor="admin-passcode-confirm"
                    className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1.5"
                  >
                    Confirm Passcode
                  </label>
                  <input
                    id="admin-passcode-confirm"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                  />
                </div>
              )}

              {authError && (
                <p role="alert" className="text-xs font-medium text-[#B84C45] dark:text-[#E57D76]">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full min-h-[46px] rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-sm font-medium text-[#F8F6ED] dark:text-[#0A1711] hover:bg-[#173E2E] dark:hover:bg-[#E1BA66] transition-colors disabled:opacity-60"
              >
                {authBusy
                  ? 'Verifying...'
                  : authStatus?.needsClaim
                    ? 'Set Passcode & Enter Console'
                    : 'Sign In to Console'}
              </button>
            </form>
          </div>
        )}

        {/* Authenticated Console */}
        {token && (
          <div className="space-y-6">
            {actionMessage && (
              <div
                role="status"
                className="rounded-xl border border-[#2D8050]/40 dark:border-[#6BCB95]/40 bg-[#FFFCF7] dark:bg-[#11241B] px-4 py-3 text-xs sm:text-sm font-medium text-[#2D8050] dark:text-[#6BCB95] flex items-center justify-between gap-3"
              >
                <span>{actionMessage}</span>
                <button
                  type="button"
                  onClick={() => setActionMessage(null)}
                  className="text-[#66746A] dark:text-[#A5B8AC] hover:text-[#17251D] dark:hover:text-[#F4F1E6]"
                  aria-label="Dismiss notice"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Real Database Counts */}
            {overview && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Pending Review', value: overview.counts.pending },
                  { label: 'Published', value: overview.counts.published },
                  { label: 'Expired', value: overview.counts.expired },
                  { label: 'Cancelled', value: overview.counts.cancelled },
                  {
                    label: 'Rejected / Archived',
                    value: overview.counts.rejected + overview.counts.archived,
                  },
                  { label: 'Open Reports', value: overview.counts.openReports },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-4"
                  >
                    <p className="text-xs text-[#66746A] dark:text-[#A5B8AC]">{stat.label}</p>
                    <p className="mt-1 font-display text-2xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6] tabular-nums">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Tabs */}
            <div className="flex flex-wrap items-center gap-2 pb-1">
              {[
                { id: 'pending' as AdminTab, label: `Pending (${pendingItems.length})` },
                { id: 'listings' as AdminTab, label: 'All Listings' },
                { id: 'create' as AdminTab, label: 'Create Verified' },
                {
                  id: 'reports' as AdminTab,
                  label: `Reports (${overview?.counts.openReports ?? 0})`,
                },
                { id: 'roadmap' as AdminTab, label: 'Sourcing Roadmap' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] px-4 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    activeTab === tab.id
                      ? 'bg-[#0F2F22] dark:bg-[#D4A94E] text-[#F8F6ED] dark:text-[#0A1711]'
                      : 'bg-[#FFFCF7] dark:bg-[#11241B] border border-[#E3E7DB] dark:border-[#233F32] text-[#17251D] dark:text-[#F4F1E6] hover:bg-[#E8EFE3] dark:hover:bg-[#162E23]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {loadingOverview && !overview && (
              <div className="h-40 rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] animate-pulse" />
            )}

            {/* Tab: Pending Queue */}
            {overview && activeTab === 'pending' && (
              <section className="space-y-4">
                {pendingItems.length === 0 ? (
                  <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-8 text-center text-sm text-[#66746A] dark:text-[#A5B8AC]">
                    No pending items right now. Listings created via Post go live immediately under All Listings for source auditing.
                  </div>
                ) : (
                  pendingItems.map((opp) => {
                    const sub = submissionByOppId.get(opp.id);
                    const dupes = overview.duplicateFlags[opp.id];
                    return (
                      <article
                        key={opp.id}
                        className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div>
                            <p className="text-xs text-[#66746A] dark:text-[#A5B8AC]">
                              {opp.category} · {opp.mode} · Submitted{' '}
                              {formatWatDateTime(opp.created_at)}
                            </p>
                            <h2 className="mt-1 font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                              {opp.title}
                            </h2>
                            <p className="text-sm font-medium text-[#5E8066] dark:text-[#8FB89A]">
                              {opp.organiser}
                            </p>
                          </div>

                          {dupes && (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B84C45] dark:text-[#E57D76]">
                              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                              Possible duplicate of: {dupes[0]}
                            </span>
                          )}
                        </div>

                        <p className="text-sm text-[#17251D]/90 dark:text-[#F4F1E6]/90">
                          {opp.summary}
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#66746A] dark:text-[#A5B8AC] border-t border-[#E3E7DB] dark:border-[#233F32] pt-3">
                          <div>
                            <span className="font-medium text-[#17251D] dark:text-[#F4F1E6]">
                              Source URL:{' '}
                            </span>
                            <a
                              href={opp.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#0F2F22] dark:text-[#D4A94E] underline break-all"
                            >
                              {opp.source_url}
                            </a>
                          </div>
                          <div>
                            <span className="font-medium text-[#17251D] dark:text-[#F4F1E6]">
                              Registration URL:{' '}
                            </span>
                            <a
                              href={opp.registration_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#0F2F22] dark:text-[#D4A94E] underline break-all"
                            >
                              {opp.registration_url}
                            </a>
                          </div>
                          {sub && (
                            <div>
                              <span className="font-medium text-[#17251D] dark:text-[#F4F1E6]">
                                Private Submitter Contact:{' '}
                              </span>
                              <span>{sub.submitter_contact_private}</span>
                            </div>
                          )}
                          <div>
                            <span className="font-medium text-[#17251D] dark:text-[#F4F1E6]">
                              Deadline:{' '}
                            </span>
                            <span>{formatWatDateTime(opp.deadline_at)}</span>
                          </div>
                        </div>

                        {rejectingId === opp.id ? (
                          <div className="pt-2 space-y-3 border-t border-[#E3E7DB] dark:border-[#233F32]">
                            <label
                              htmlFor={`reject-reason-${opp.id}`}
                              className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6]"
                            >
                              Rejection reason (stored internally)
                            </label>
                            <input
                              id={`reject-reason-${opp.id}`}
                              type="text"
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder="e.g. Unverifiable URL or expired deadline"
                              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleStatusChange(opp.id, 'rejected', {
                                    rejection_reason:
                                      rejectReason.trim() || 'Did not meet verification criteria',
                                  })
                                }
                                className="min-h-[44px] px-4 rounded-xl bg-[#B84C45] text-xs font-medium text-white"
                              >
                                Confirm Reject
                              </button>
                              <button
                                type="button"
                                onClick={() => setRejectingId(null)}
                                className="min-h-[44px] px-4 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] text-xs font-medium text-[#66746A] dark:text-[#A5B8AC]"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E3E7DB] dark:border-[#233F32]">
                            <button
                              type="button"
                              onClick={() =>
                                void handleStatusChange(opp.id, 'published', {
                                  mark_verified: true,
                                })
                              }
                              className="min-h-[44px] px-4 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-xs font-medium text-[#F8F6ED] dark:text-[#0A1711] inline-flex items-center gap-1.5"
                            >
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              <span>Verify &amp; Publish</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditor(opp)}
                              className="min-h-[44px] px-4 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-xs font-medium text-[#17251D] dark:text-[#F4F1E6]"
                            >
                              Edit Details
                            </button>
                            <button
                              type="button"
                              onClick={() => setRejectingId(opp.id)}
                              className="min-h-[44px] px-4 rounded-xl border border-[#B84C45]/40 dark:border-[#E57D76]/40 text-xs font-medium text-[#B84C45] dark:text-[#E57D76]"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </section>
            )}

            {/* Tab: All Listings (Compact table on desktop, cards on mobile) */}
            {overview && activeTab === 'listings' && (
              <section className="space-y-4">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  {['all', 'published', 'pending', 'expired', 'cancelled', 'rejected', 'archived'].map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium capitalize whitespace-nowrap ${
                          statusFilter === st
                            ? 'bg-[#E8EFE3] border border-[#0F2F22] text-[#0F2F22] dark:bg-[#162E23] dark:border-[#D4A94E] dark:text-[#D4A94E]'
                            : 'bg-[#FFFCF7] border border-[#E3E7DB] text-[#66746A] dark:bg-[#11241B] dark:border-[#233F32] dark:text-[#A5B8AC]'
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden lg:block rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-[#66746A] dark:text-[#A5B8AC]">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Title &amp; Organiser</th>
                        <th className="py-3 px-4 font-semibold">Category</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold">Verification</th>
                        <th className="py-3 px-4 font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E7DB] dark:divide-[#233F32]">
                      {filteredListings.map((opp) => (
                        <tr key={opp.id} className="hover:bg-[#F8F6ED]/60 dark:hover:bg-[#162E23]/60">
                          <td className="py-3.5 px-4 max-w-xs">
                            <p className="font-semibold text-[#17251D] dark:text-[#F4F1E6] truncate">
                              {opp.title}
                            </p>
                            <p className="text-[#66746A] dark:text-[#A5B8AC] truncate">
                              {opp.organiser}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">{opp.category}</td>
                          <td className="py-3.5 px-4 capitalize font-medium whitespace-nowrap">
                            {opp.status}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap text-[#66746A] dark:text-[#A5B8AC]">
                            {opp.is_sample
                              ? 'Sample Demo'
                              : opp.verified_at
                                ? 'Source Checked'
                                : 'Unverified'}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditor(opp)}
                                className="px-2.5 py-1.5 rounded-lg border border-[#E3E7DB] dark:border-[#233F32] hover:bg-[#E8EFE3] dark:hover:bg-[#162E23]"
                              >
                                Edit
                              </button>
                              {opp.status !== 'published' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleStatusChange(opp.id, 'published', {
                                      mark_verified: true,
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-[#0F2F22] dark:bg-[#D4A94E] text-[#F8F6ED] dark:text-[#0A1711]"
                                >
                                  Publish
                                </button>
                              )}
                              {opp.status === 'published' && (
                                <button
                                  type="button"
                                  onClick={() => void handleStatusChange(opp.id, 'cancelled')}
                                  className="px-2.5 py-1.5 rounded-lg border border-[#B84C45]/40 dark:border-[#E57D76]/40 text-[#B84C45] dark:text-[#E57D76]"
                                >
                                  Cancel
                                </button>
                              )}
                              {opp.status !== 'archived' && (
                                <button
                                  type="button"
                                  onClick={() => void handleStatusChange(opp.id, 'archived')}
                                  className="px-2.5 py-1.5 rounded-lg border border-[#E3E7DB] dark:border-[#233F32] text-[#66746A] dark:text-[#A5B8AC]"
                                >
                                  Archive
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="lg:hidden space-y-3">
                  {filteredListings.map((opp) => (
                    <div
                      key={opp.id}
                      className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-4 space-y-3"
                    >
                      <div className="text-xs text-[#66746A] dark:text-[#A5B8AC] flex items-center justify-between gap-2">
                        <span>
                          {opp.category} · <span className="capitalize font-medium">{opp.status}</span>
                        </span>
                        <span>{opp.is_sample ? 'Sample Demo' : 'Source Checked'}</span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                        {opp.title}
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openEditor(opp)}
                          className="min-h-[40px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] text-xs font-medium text-[#17251D] dark:text-[#F4F1E6]"
                        >
                          Edit
                        </button>
                        {opp.status !== 'published' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleStatusChange(opp.id, 'published', {
                                mark_verified: true,
                              })
                            }
                            className="min-h-[40px] px-3 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-xs font-medium text-[#F8F6ED] dark:text-[#0A1711]"
                          >
                            Publish
                          </button>
                        )}
                        {opp.status === 'published' && (
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(opp.id, 'cancelled')}
                            className="min-h-[40px] px-3 rounded-xl border border-[#B84C45]/40 dark:border-[#E57D76]/40 text-xs font-medium text-[#B84C45] dark:text-[#E57D76]"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Tab: Create Verified Listing (Route C) */}
            {overview && activeTab === 'create' && (
              <form
                onSubmit={handleCreateVerified}
                className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 sm:p-7 max-w-3xl space-y-4"
              >
                <div className="flex items-center gap-2 text-[#0F2F22] dark:text-[#D4A94E]">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                  <h2 className="font-display text-xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6]">
                    Create Source-Verified Listing
                  </h2>
                </div>

                {createError && (
                  <p role="alert" className="text-xs font-medium text-[#B84C45] dark:text-[#E57D76]">
                    {createError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1">Title *</label>
                    <input
                      type="text"
                      required
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1">Category *</label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as OpportunityCategory)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                    >
                      {OPPORTUNITY_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1">Organiser *</label>
                    <input
                      type="text"
                      required
                      value={newOrganiser}
                      onChange={(e) => setNewOrganiser(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1">Short Summary *</label>
                    <input
                      type="text"
                      required
                      minLength={15}
                      value={newSummary}
                      onChange={(e) => setNewSummary(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1">Full Description *</label>
                    <textarea
                      required
                      minLength={30}
                      rows={4}
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      className="w-full p-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1">Location *</label>
                    <input
                      type="text"
                      required
                      value={newLocation}
                      onChange={(e) => setNewLocation(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1">Mode *</label>
                    <select
                      value={newMode}
                      onChange={(e) => setNewMode(e.target.value as ParticipationMode)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                    >
                      {PARTICIPATION_MODES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1">Eligibility *</label>
                    <input
                      type="text"
                      required
                      value={newEligibility}
                      onChange={(e) => setNewEligibility(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1">Fee *</label>
                    <input
                      type="text"
                      required
                      value={newFee}
                      onChange={(e) => setNewFee(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1">Start Date (WAT)</label>
                    <input
                      type="datetime-local"
                      value={newStart}
                      onChange={(e) => setNewStart(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1">Deadline (WAT)</label>
                    <input
                      type="datetime-local"
                      value={newDeadline}
                      onChange={(e) => setNewDeadline(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1">Official Source URL *</label>
                    <input
                      type="url"
                      required
                      value={newSourceUrl}
                      onChange={(e) => setNewSourceUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#17251D] dark:text-[#F4F1E6] mb-1">Official Apply/Register URL *</label>
                    <input
                      type="url"
                      required
                      value={newRegUrl}
                      onChange={(e) => setNewRegUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="inline-flex items-center gap-2 min-h-[44px] text-sm cursor-pointer text-[#17251D] dark:text-[#F4F1E6]">
                      <input
                        type="checkbox"
                        checked={newFeatured}
                        onChange={(e) => setNewFeatured(e.target.checked)}
                        className="w-4 h-4 accent-[#0F2F22] dark:accent-[#D4A94E]"
                      />
                      <span>Feature on Home dashboard</span>
                    </label>
                  </div>
                </div>

                <button
                  type="submit"
                  className="min-h-[46px] px-5 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-sm font-medium text-[#F8F6ED] dark:text-[#0A1711] inline-flex items-center gap-2"
                >
                  <PlusCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Publish Verified Listing</span>
                </button>
              </form>
            )}

            {/* Tab: Issue Reports */}
            {overview && activeTab === 'reports' && (
              <section className="space-y-3">
                {overview.reports.length === 0 ? (
                  <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-8 text-center text-sm text-[#66746A] dark:text-[#A5B8AC]">
                    No issue reports have been filed.
                  </div>
                ) : (
                  overview.reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="text-xs text-[#66746A] dark:text-[#A5B8AC]">
                          <span className="font-semibold text-[#B84C45] dark:text-[#E57D76]">
                            {rep.reason}
                          </span>{' '}
                          · <span className="capitalize">{rep.status}</span> ·{' '}
                          {formatWatDateTime(rep.created_at)}
                        </p>
                        <p className="font-display text-base font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                          {rep.opportunity_title}
                        </p>
                        <p className="text-sm text-[#66746A] dark:text-[#A5B8AC]">
                          {rep.details}
                        </p>
                      </div>

                      {rep.status === 'open' && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              await adminUpdateReport(token, rep.id, 'resolved');
                              await loadOverview(token);
                            }}
                            className="min-h-[40px] px-3.5 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-xs font-medium text-[#F8F6ED] dark:text-[#0A1711]"
                          >
                            Mark Resolved
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminUpdateReport(token, rep.id, 'dismissed');
                              await loadOverview(token);
                            }}
                            className="min-h-[40px] px-3.5 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] text-xs font-medium text-[#66746A] dark:text-[#A5B8AC]"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </section>
            )}

            {/* Tab: Future 7 AM Discovery Engine Roadmap Registry */}
            {overview && activeTab === 'roadmap' && (
              <section className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
                    Content Source Registry (Future-Phase Roadmap)
                  </h2>
                  <p className="mt-1 text-sm text-[#66746A] dark:text-[#A5B8AC] leading-relaxed">
                    Planned 7:00 AM WAT lawful feed monitoring is not active in this MVP. Candidate extractions in future phases will always land in Pending Review and never auto-publish.
                  </p>
                </div>
                <div className="divide-y divide-[#E3E7DB] dark:divide-[#233F32] border-t border-[#E3E7DB] dark:border-[#233F32]">
                  {overview.source_registry.map((src) => (
                    <div
                      key={src.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[#17251D] dark:text-[#F4F1E6]">
                          {src.name}
                        </p>
                        <p className="text-xs text-[#66746A] dark:text-[#A5B8AC]">
                          {src.kind} · {src.cadence}
                        </p>
                      </div>
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium text-[#0F2F22] dark:text-[#D4A94E] inline-flex items-center gap-1 hover:underline"
                      >
                        <span>{src.url}</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* Edit Opportunity Modal */}
      {editingOpp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#091E15]/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="edit-modal-title"
                className="font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]"
              >
                Edit Opportunity
              </h2>
              <button
                type="button"
                onClick={() => setEditingOpp(null)}
                aria-label="Close editor"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#66746A] dark:text-[#A5B8AC] hover:text-[#17251D] dark:hover:text-[#F4F1E6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5 text-sm text-[#17251D] dark:text-[#F4F1E6]">
              <div>
                <label className="block text-xs font-medium mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Category</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as OpportunityCategory)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711]"
                  >
                    {OPPORTUNITY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Mode</label>
                  <select
                    value={editMode}
                    onChange={(e) => setEditMode(e.target.value as ParticipationMode)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711]"
                  >
                    {PARTICIPATION_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Organiser</label>
                <input
                  type="text"
                  required
                  value={editOrganiser}
                  onChange={(e) => setEditOrganiser(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Summary</label>
                <textarea
                  rows={2}
                  required
                  value={editSummary}
                  onChange={(e) => setEditSummary(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Location</label>
                  <input
                    type="text"
                    required
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Fee</label>
                  <input
                    type="text"
                    required
                    value={editFee}
                    onChange={(e) => setEditFee(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Eligibility</label>
                <input
                  type="text"
                  required
                  value={editEligibility}
                  onChange={(e) => setEditEligibility(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Source URL</label>
                <input
                  type="url"
                  required
                  value={editSourceUrl}
                  onChange={(e) => setEditSourceUrl(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Registration URL</label>
                <input
                  type="url"
                  required
                  value={editRegUrl}
                  onChange={(e) => setEditRegUrl(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711]"
                />
              </div>
              <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editFeatured}
                  onChange={(e) => setEditFeatured(e.target.checked)}
                  className="w-4 h-4 accent-[#0F2F22] dark:accent-[#D4A94E]"
                />
                <span>Featured on Home</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E3E7DB] dark:border-[#233F32]">
                <button
                  type="button"
                  onClick={() => setEditingOpp(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] text-xs font-medium text-[#66746A] dark:text-[#A5B8AC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-xs font-medium text-[#F8F6ED] dark:text-[#0A1711]"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
};
