import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bookmark,
  CalendarPlus,
  CheckSquare,
  Clock,
  Compass,
  ExternalLink,
  Info,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchOpportunities } from '../lib/api.ts';
import {
  daysUntil,
  downloadOpportunityIcs,
  formatDeadlineSummary,
  formatWatDate,
} from '../lib/dates.ts';
import { deriveInAppUpdates } from '../lib/updates.ts';
import {
  TRACKER_STATUSES,
  type Opportunity,
  type TrackerStatus,
} from '../shared/types.ts';

export const SavedPage: React.FC = () => {
  const location = useLocation();
  const {
    preferences,
    savedIds,
    toggleSavedId,
    clearSaved,
    readUpdateIds,
    getPrepState,
    setTrackerStatus,
    setPrepNote,
    prepMap,
  } = useAppStorage();

  const [activeTab, setActiveTab] = useState<'saved' | 'tracker'>(() =>
    location.pathname === '/tracker' ? 'tracker' : 'saved'
  );
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [allOpps, setAllOpps] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (location.pathname === '/tracker') {
      setActiveTab('tracker');
    }
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    fetchOpportunities({ includeClosed: true })
      .then((list) => {
        if (active) setAllOpps(list);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const unreadCount = useMemo(() => {
    const items = deriveInAppUpdates(allOpps, savedIds, preferences);
    return items.filter((item) => !readUpdateIds.includes(item.id)).length;
  }, [allOpps, savedIds, preferences, readUpdateIds]);

  const savedOpportunities = useMemo(
    () => allOpps.filter((o) => savedIds.includes(o.id)),
    [allOpps, savedIds]
  );

  // Tracker includes saved opportunities PLUS any opportunity with prep state
  const trackedEntries = useMemo(() => {
    const trackedIdSet = new Set([...savedIds, ...Object.keys(prepMap)]);
    const items = allOpps.filter((o) => trackedIdSet.has(o.id));
    return items
      .map((opp) => {
        const prep = getPrepState(opp.id);
        const derivedStatus: TrackerStatus =
          opp.status === 'expired' && prep.trackerStatus !== 'Completed' && prep.trackerStatus !== 'Applied'
            ? 'Missed deadline'
            : prep.trackerStatus;
        return { opp, prep, derivedStatus };
      })
      .filter((entry) => statusFilter === 'All' || entry.derivedStatus === statusFilter)
      .sort((a, b) => {
        const aMs = a.opp.deadline_at ? Date.parse(a.opp.deadline_at) : Number.MAX_SAFE_INTEGER;
        const bMs = b.opp.deadline_at ? Date.parse(b.opp.deadline_at) : Number.MAX_SAFE_INTEGER;
        return aMs - bMs;
      });
  }, [allOpps, savedIds, prepMap, getPrepState, statusFilter]);

  return (
    <AppShell
      pageTitle={activeTab === 'tracker' ? 'Tracker' : 'Saved'}
      unreadCount={unreadCount}
      savedCount={savedIds.length}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Header & Mode Switch */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#242A26] dark:text-[#F4EFE7]">
              {activeTab === 'tracker' ? 'Deadline & Application Tracker' : 'Saved Opportunities'}
            </h1>
            <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC] mt-1">
              Bookmark opportunities, track preparation stages, and keep upcoming deadlines visible.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-1 self-start">
            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
                activeTab === 'saved'
                  ? 'bg-[#173D32] text-[#F7EFE6] dark:bg-[#D8C39E] dark:text-[#102C25]'
                  : 'text-[#747C75] dark:text-[#A6B5AC]'
              }`}
            >
              <Bookmark className="w-4 h-4" />
              <span>Saved ({savedOpportunities.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tracker')}
              className={`min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
                activeTab === 'tracker'
                  ? 'bg-[#173D32] text-[#F7EFE6] dark:bg-[#D8C39E] dark:text-[#102C25]'
                  : 'text-[#747C75] dark:text-[#A6B5AC]'
              }`}
            >
              <CheckSquare className="w-4 h-4" />
              <span>Tracker ({trackedEntries.length})</span>
            </button>
          </div>
        </div>

        {/* Local Storage Transparency + Beyond AI Workspace Shortcut */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-7 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#DCE6DA]/50 dark:bg-[#173128]/70 px-4 py-3 flex items-start gap-3 text-xs text-[#242A26] dark:text-[#F4EFE7]">
            <Info className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E] shrink-0 mt-0.5" />
            <span>
              Saved bookmarks, tracker stages, and notes are stored locally on this device so you do not need an account to prepare. Cross-device cloud sync is on our roadmap.
            </span>
          </div>
          <div className="lg:col-span-5 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#242A26] dark:text-[#F4EFE7] truncate">
                  Need help preparing an application?
                </p>
                <p className="text-[11px] text-[#747C75] dark:text-[#A6B5AC] truncate">
                  Check eligibility &amp; prep steps with Beyond AI
                </p>
              </div>
            </div>
            <Link
              to={
                savedOpportunities[0]
                  ? `/assistant?opportunity=${encodeURIComponent(savedOpportunities[0].slug)}`
                  : '/assistant'
              }
              className="min-h-[38px] px-3.5 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center shrink-0"
            >
              Ask Beyond AI
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-64 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5]/60 dark:bg-[#11251E]/60 animate-pulse"
              />
            ))}
          </div>
        ) : activeTab === 'saved' ? (
          savedOpportunities.length === 0 ? (
            <div className="rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-10 text-center space-y-4">
              <Bookmark className="w-10 h-10 mx-auto text-[#173D32] dark:text-[#D8C39E] opacity-75" />
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                  Nothing saved yet
                </h2>
                <p className="text-sm text-[#747C75] dark:text-[#A6B5AC] max-w-md mx-auto">
                  Tap the bookmark icon on any internship, scholarship, event, or fellowship to review deadlines and track applications here.
                </p>
              </div>
              <Link
                to="/opportunities"
                className="min-h-[44px] px-5 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-sm font-semibold inline-flex items-center gap-2"
              >
                <Compass className="w-4 h-4" />
                <span>Explore Opportunities</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex justify-end">
                {confirmClear ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        clearSaved();
                        setConfirmClear(false);
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-[#B44842] text-white text-xs font-semibold"
                    >
                      Confirm clear all
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="min-h-[38px] px-3 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="min-h-[38px] px-3 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-medium text-[#747C75] hover:text-[#B44842] inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear saved</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {savedOpportunities.map((opp) => (
                  <OpportunityCard
                    key={opp.id}
                    opportunity={opp}
                    isSaved
                    onToggleSave={toggleSavedId}
                  />
                ))}
              </div>
            </div>
          )
        ) : (
          <div className="space-y-5">
            {/* Tracker Status Filter */}
            <div className="flex flex-wrap items-center gap-2">
              {['All', ...TRACKER_STATUSES].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
                    statusFilter === st
                      ? 'border-[#173D32] bg-[#173D32] text-[#F7EFE6] dark:border-[#D8C39E] dark:bg-[#D8C39E] dark:text-[#102C25]'
                      : 'border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-[#747C75] dark:text-[#A6B5AC]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {trackedEntries.length === 0 ? (
              <div className="rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-10 text-center space-y-3">
                <p className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                  No tracked applications in this stage
                </p>
                <p className="text-sm text-[#747C75] dark:text-[#A6B5AC]">
                  Save any opportunity or change its tracker status on its detail page to monitor deadlines here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {trackedEntries.map(({ opp, prep, derivedStatus }) => {
                  const days = daysUntil(opp.deadline_at);
                  const urgent = days !== null && days >= 0 && days <= 5 && opp.status === 'published';
                  return (
                    <div
                      key={opp.id}
                      className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 sm:p-5 space-y-4"
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#747C75] dark:text-[#A6B5AC]">
                            <span className="font-semibold text-[#173D32] dark:text-[#D8C39E]">
                              {opp.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{opp.organiser}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-mono tabular-nums inline-flex items-center gap-1 ${
                                urgent ? 'text-[#B44842] dark:text-[#E57D76] font-semibold' : ''
                              }`}
                            >
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              {formatDeadlineSummary(opp.deadline_at, opp.status)}
                            </span>
                          </div>

                          <Link
                            to={`/opportunities/${opp.slug}`}
                            className="block font-display text-base sm:text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7] hover:text-[#173D32] dark:hover:text-[#D8C39E]"
                          >
                            {opp.title}
                          </Link>
                          <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                            {opp.institution} · {opp.deadline_at ? `Deadline ${formatWatDate(opp.deadline_at)}` : 'Rolling'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <label htmlFor={`tracker-${opp.id}`} className="sr-only">
                            Status for {opp.title}
                          </label>
                          <select
                            id={`tracker-${opp.id}`}
                            value={derivedStatus}
                            onChange={(e) =>
                              setTrackerStatus(opp.id, e.target.value as TrackerStatus)
                            }
                            className="min-h-[42px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/60 dark:bg-[#0B1A15] px-3 text-xs font-semibold text-[#242A26] dark:text-[#F4EFE7]"
                          >
                            {TRACKER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => downloadOpportunityIcs(opp)}
                            title="Export .ics calendar reminder"
                            className="min-h-[42px] px-3 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold text-[#242A26] dark:text-[#F4EFE7] hover:bg-[#DCE6DA]/50 dark:hover:bg-[#173128] inline-flex items-center gap-1.5"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                            <span>Calendar</span>
                          </button>

                          <a
                            href={opp.registration_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[42px] px-3.5 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <span>Portal</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>

                      <div>
                        <label htmlFor={`note-${opp.id}`} className="sr-only">
                          Notes for {opp.title}
                        </label>
                        <input
                          id={`note-${opp.id}`}
                          type="text"
                          value={prep.note}
                          onChange={(e) => setPrepNote(opp.id, e.target.value)}
                          placeholder="Add quick prep note (e.g., draft personal statement, request transcript)..."
                          className="w-full min-h-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#F7EFE6]/40 dark:bg-[#0B1A15]/70 px-3.5 text-xs text-[#242A26] dark:text-[#F4EFE7] placeholder:text-[#747C75]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
};
