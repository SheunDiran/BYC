import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  CalendarPlus,
  CheckSquare,
  Clock,
  Compass,
  Download,
  ExternalLink,
  Info,
  Trash2,
} from 'lucide-react';
import workshopHeroImg from '../assets/images/welcome_students_workshop_1795779547728.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { PageHeroBanner } from '../components/PageHeroBanner.tsx';
import { ScrollReveal } from '../components/ScrollReveal.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchOpportunities } from '../lib/api.ts';
import { downloadBatchOpportunityCalendar } from '../lib/calendar.ts';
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
  type ReminderWindowDays,
  type TrackerStatus,
} from '../shared/types.ts';

const REMINDER_WINDOWS: { days: ReminderWindowDays; label: string }[] = [
  { days: 7, label: '7 days before' },
  { days: 3, label: '3 days before' },
  { days: 1, label: '1 day before' },
];

export const SavedPage: React.FC = () => {
  const location = useLocation();
  const {
    preferences,
    toggleReminderInterval,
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
  const [calendarFeedback, setCalendarFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (location.pathname === '/tracker') {
      setActiveTab('tracker');
    }
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    fetchOpportunities({ includeClosed: true, limit: 250 })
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

  const openSavedOpportunities = useMemo(
    () => savedOpportunities.filter((o) => o.status === 'published'),
    [savedOpportunities]
  );

  const closedSavedOpportunities = useMemo(
    () => savedOpportunities.filter((o) => o.status !== 'published'),
    [savedOpportunities]
  );

  const allTrackedEntries = useMemo(() => {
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
      .sort((a, b) => {
        const aMs = a.opp.deadline_at ? Date.parse(a.opp.deadline_at) : Number.MAX_SAFE_INTEGER;
        const bMs = b.opp.deadline_at ? Date.parse(b.opp.deadline_at) : Number.MAX_SAFE_INTEGER;
        return aMs - bMs;
      });
  }, [allOpps, savedIds, prepMap, getPrepState]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { All: allTrackedEntries.length };
    for (const st of TRACKER_STATUSES) {
      counts[st] = 0;
    }
    for (const entry of allTrackedEntries) {
      counts[entry.derivedStatus] = (counts[entry.derivedStatus] || 0) + 1;
    }
    return counts;
  }, [allTrackedEntries]);

  const trackedEntries = useMemo(
    () =>
      allTrackedEntries.filter(
        (entry) => statusFilter === 'All' || entry.derivedStatus === statusFilter
      ),
    [allTrackedEntries, statusFilter]
  );

  const datedSavedCount = useMemo(
    () => openSavedOpportunities.filter((o) => Boolean(o.start_at || o.deadline_at)).length,
    [openSavedOpportunities]
  );

  const handleBatchExport = (list: Opportunity[]) => {
    const datedCount = list.filter((o) => Boolean(o.start_at || o.deadline_at)).length;
    if (datedCount === 0) return;
    downloadBatchOpportunityCalendar(list);
    setCalendarFeedback(`Prepared ${datedCount} deadline event${datedCount === 1 ? '' : 's'} for your calendar.`);
    window.setTimeout(() => setCalendarFeedback(null), 3500);
  };

  return (
    <AppShell
      pageTitle={activeTab === 'tracker' ? 'Tracker' : 'Saved'}
      unreadCount={unreadCount}
      savedCount={savedIds.length}
      transparentHero={true}
    >
      <PageHeroBanner
        withNavOffset
        scrimVariant="emerald"
        imageSrc={workshopHeroImg}
        imageAlt="Students collaborating around laptops in a preparation workshop"
        eyebrow="Personal Workspace"
        title={activeTab === 'tracker' ? 'Deadline & Application Tracker' : 'Saved Opportunities'}
        subtitle="Bookmark opportunities, configure deadline alert windows, and track application preparation in one focused workspace."
        compact
        rightSlot={
          <div className="inline-flex rounded-xl border border-[#FFFFFF]/25 bg-[#0B221B]/80 backdrop-blur-md p-1">
            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
                activeTab === 'saved'
                  ? 'bg-[#FFFFFF] text-[#0B221B]'
                  : 'text-[#E2E8F0] hover:text-[#FFFFFF]'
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
                  ? 'bg-[#FFFFFF] text-[#0B221B]'
                  : 'text-[#E2E8F0] hover:text-[#FFFFFF]'
              }`}
            >
              <CheckSquare className="w-4 h-4" />
              <span>Tracker ({trackedEntries.length})</span>
            </button>
          </div>
        }
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Local Storage Transparency */}
        <ScrollReveal>
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] px-4 py-3.5 flex items-start gap-3 text-xs text-[#18181B] dark:text-[#E2E8F0]">
            <Info className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0 mt-0.5" />
            <span>
              Saved bookmarks, tracker stages, and notes are stored locally on this device so you do not need an account to prepare.
            </span>
          </div>
        </ScrollReveal>

        {/* Deadline Reminder Windows */}
        <ScrollReveal delay={0.04}>
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4] shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                  Deadline alert windows for active saved listings
                </p>
                <p className="text-[11px] text-[#52525B] dark:text-[#B9BFE3]">
                  Expired or closed listings are automatically excluded from upcoming deadline alerts.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {REMINDER_WINDOWS.map((win) => {
                const active = preferences.reminderIntervals.includes(win.days);
                return (
                  <button
                    key={win.days}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleReminderInterval(win.days)}
                    className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                        : 'border-[#E2E8F0] dark:border-[#2E325C] text-[#52525B] dark:text-[#B9BFE3]'
                    }`}
                  >
                    {win.label}
                  </button>
                );
              })}
            </div>
          </div>
        </ScrollReveal>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-64 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36]/60 animate-pulse"
              />
            ))}
          </div>
        ) : activeTab === 'saved' ? (
          savedOpportunities.length === 0 ? (
            <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] p-10 text-center space-y-4">
              <Bookmark className="w-10 h-10 mx-auto text-[#0F766E] dark:text-[#5EEAD4] opacity-80" />
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                  Nothing saved yet
                </h2>
                <p className="text-sm text-[#52525B] dark:text-[#B9BFE3] max-w-md mx-auto">
                  Tap the bookmark icon on any internship, scholarship, event, or fellowship to review deadlines and track applications here.
                </p>
              </div>
              <Link
                to="/opportunities"
                className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2"
              >
                <Compass className="w-4 h-4" />
                <span>Explore Opportunities</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {datedSavedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => handleBatchExport(openSavedOpportunities)}
                      className="min-h-[40px] px-3.5 rounded-xl border border-[#0F766E]/35 bg-[#F0FDFA] dark:bg-[#0F766E]/20 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center gap-1.5 hover:bg-[#0F766E] hover:text-[#FFFFFF] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export all open deadlines (.ics)</span>
                    </button>
                  )}
                  {calendarFeedback && (
                    <span className="text-xs font-medium text-[#0F766E] dark:text-[#5EEAD4]">
                      {calendarFeedback}
                    </span>
                  )}
                </div>
                {confirmClear ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        clearSaved();
                        setConfirmClear(false);
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
                    >
                      Confirm clear all
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="min-h-[38px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-medium"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="min-h-[38px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-medium text-[#52525B] hover:text-[#DC2626] inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear saved</span>
                  </button>
                )}
              </div>

              {openSavedOpportunities.length > 0 && (
                <div className="space-y-3">
                  <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                    Open &amp; Active ({openSavedOpportunities.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                    {openSavedOpportunities.map((opp) => (
                      <OpportunityCard
                        key={opp.id}
                        opportunity={opp}
                        isSaved
                        onToggleSave={toggleSavedId}
                      />
                    ))}
                  </div>
                </div>
              )}

              {closedSavedOpportunities.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-[#E2E8F0] dark:border-[#2E325C]">
                  <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-[#52525B] dark:text-[#B9BFE3]">
                    Closed / Expired ({closedSavedOpportunities.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 opacity-90">
                    {closedSavedOpportunities.map((opp) => (
                      <OpportunityCard
                        key={opp.id}
                        opportunity={opp}
                        isSaved
                        onToggleSave={toggleSavedId}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {['All', ...TRACKER_STATUSES].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                      statusFilter === st
                        ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                        : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#52525B] dark:text-[#B9BFE3]'
                    }`}
                  >
                    {st} ({stageCounts[st] ?? 0})
                  </button>
                ))}
              </div>
              {trackedEntries.some((e) => Boolean(e.opp.start_at || e.opp.deadline_at)) && (
                <button
                  type="button"
                  onClick={() => handleBatchExport(trackedEntries.map((e) => e.opp))}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[#0F766E]/35 bg-[#F0FDFA] dark:bg-[#0F766E]/20 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center gap-1.5 hover:bg-[#0F766E] hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export deadlines (.ics)</span>
                </button>
              )}
            </div>

            {trackedEntries.length === 0 ? (
              <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] p-10 text-center space-y-3">
                <p className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                  No tracked applications in this stage
                </p>
                <p className="text-sm text-[#52525B] dark:text-[#B9BFE3]">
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
                      className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-4 sm:p-5 space-y-4"
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B] dark:text-[#B9BFE3]">
                            <span className="font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                              {opp.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{opp.organiser}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-mono tabular-nums inline-flex items-center gap-1 ${
                                urgent ? 'text-[#DC2626] dark:text-[#FCA5A5] font-semibold' : ''
                              }`}
                            >
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              {formatDeadlineSummary(opp.deadline_at, opp.status)}
                            </span>
                          </div>

                          <Link
                            to={`/opportunities/${opp.slug}`}
                            className="block font-display text-base sm:text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF] hover:text-[#0F766E] dark:hover:text-[#5EEAD4]"
                          >
                            {opp.title}
                          </Link>
                          <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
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
                            className="min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF]"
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
                            className="min-h-[42px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] hover:border-[#0F766E] inline-flex items-center gap-1.5"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                            <span>Calendar</span>
                          </button>

                          <a
                            href={opp.registration_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[42px] px-3.5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0D5F59]"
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
                          className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3.5 text-xs text-[#18181B] dark:text-[#F4F6FF] placeholder:text-[#71717A]"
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
