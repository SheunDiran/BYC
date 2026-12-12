import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  List,
  MapPin,
} from 'lucide-react';
import techSummitImg from '../assets/images/hero_tech_summit_1795779547798.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { PageHeroBanner } from '../components/PageHeroBanner.tsx';
import { ScrollReveal } from '../components/ScrollReveal.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchOpportunities } from '../lib/api.ts';
import { downloadOpportunityIcs, formatWatDateTime } from '../lib/dates.ts';
import { PARTICIPATION_MODES, type Opportunity } from '../shared/types.ts';

interface CalendarEntry {
  key: string;
  dateKey: string;
  kind: 'Event Start' | 'Deadline';
  iso: string;
  opportunity: Opportunity;
}

type TimeframeWindow = 'all' | 'today' | 'week' | 'month';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const CalendarPage: React.FC = () => {
  const { savedIds, toggleSavedId } = useAppStorage();
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'month' | 'list'>('month');
  const [timeframeFilter, setTimeframeFilter] = useState<TimeframeWindow>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [institutionFilter, setInstitutionFilter] = useState('All');
  const [modeFilter, setModeFilter] = useState('All');
  const [locationQuery, setLocationQuery] = useState('');

  const today = useMemo(() => new Date(), []);
  const [cursorMonth, setCursorMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedDay, setSelectedDay] = useState<string>(() => toYmd(today));

  useEffect(() => {
    let active = true;
    fetchOpportunities({ sort: 'upcoming_start', limit: 200 })
      .then((list) => {
        if (active) setOpportunities(list);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const institutions = useMemo(() => {
    const set = new Set<string>();
    opportunities.forEach((o) => {
      if (o.institution) set.add(o.institution);
    });
    return ['All', ...Array.from(set).sort()];
  }, [opportunities]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    opportunities.forEach((o) => set.add(o.category));
    return ['All', ...Array.from(set).sort()];
  }, [opportunities]);

  const calendarEntries = useMemo(() => {
    const nowMs = Date.now();
    const locTerm = locationQuery.trim().toLowerCase();
    const entries: CalendarEntry[] = [];

    const matchesTimeframe = (iso: string): boolean => {
      if (timeframeFilter === 'all') return true;
      const ms = Date.parse(iso);
      if (Number.isNaN(ms)) return false;
      const diffDays = (ms - nowMs) / (24 * 60 * 60 * 1000);
      if (timeframeFilter === 'today') return diffDays >= -0.35 && diffDays <= 1;
      if (timeframeFilter === 'week') return diffDays >= -0.35 && diffDays <= 7;
      if (timeframeFilter === 'month') return diffDays >= -0.35 && diffDays <= 30;
      return true;
    };

    for (const opp of opportunities) {
      if (categoryFilter !== 'All' && opp.category !== categoryFilter) continue;
      if (institutionFilter !== 'All' && opp.institution !== institutionFilter) continue;
      if (modeFilter !== 'All' && opp.mode !== modeFilter) continue;
      if (locTerm) {
        const matchLoc =
          opp.location.toLowerCase().includes(locTerm) ||
          opp.institution.toLowerCase().includes(locTerm) ||
          Boolean(opp.opportunity_location?.city?.toLowerCase().includes(locTerm)) ||
          Boolean(opp.opportunity_location?.venue?.toLowerCase().includes(locTerm)) ||
          Boolean(opp.opportunity_location?.country?.toLowerCase().includes(locTerm));
        if (!matchLoc) continue;
      }

      if (opp.start_at && matchesTimeframe(opp.start_at)) {
        const d = new Date(opp.start_at);
        if (!Number.isNaN(d.getTime())) {
          entries.push({
            key: `${opp.id}-start`,
            dateKey: toYmd(d),
            kind: 'Event Start',
            iso: opp.start_at,
            opportunity: opp,
          });
        }
      }
      if (opp.deadline_at && matchesTimeframe(opp.deadline_at)) {
        const d = new Date(opp.deadline_at);
        if (!Number.isNaN(d.getTime())) {
          entries.push({
            key: `${opp.id}-deadline`,
            dateKey: toYmd(d),
            kind: 'Deadline',
            iso: opp.deadline_at,
            opportunity: opp,
          });
        }
      }
    }
    return entries.sort((a, b) => Date.parse(a.iso) - Date.parse(b.iso));
  }, [
    opportunities,
    categoryFilter,
    institutionFilter,
    modeFilter,
    locationQuery,
    timeframeFilter,
  ]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>();
    for (const entry of calendarEntries) {
      const list = map.get(entry.dateKey) || [];
      list.push(entry);
      map.set(entry.dateKey, list);
    }
    return map;
  }, [calendarEntries]);

  const monthDays = useMemo(() => {
    const year = cursorMonth.getFullYear();
    const month = cursorMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push({ dateKey: null, dayNum: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({
        dateKey: toYmd(new Date(year, month, day)),
        dayNum: day,
      });
    }
    return cells;
  }, [cursorMonth]);

  const selectedDayEntries = entriesByDate.get(selectedDay) || [];

  const monthLabel = cursorMonth.toLocaleDateString('en-NG', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <AppShell pageTitle="Calendar" savedCount={savedIds.length} transparentHero={true}>
      <PageHeroBanner
        withNavOffset
        scrimVariant="midnight"
        imageSrc={techSummitImg}
        imageAlt="Students participating in a university tech summit and hackathon"
        eyebrow="Schedule & Cut-offs (WAT)"
        title="Events & Deadlines Calendar"
        subtitle="Distinguish live event start dates and campus venues from application deadlines—across Today, This Week, and This Month."
        compact
        rightSlot={
          <div className="inline-flex rounded-xl border border-[#FFFFFF]/25 bg-[#0B221B]/80 backdrop-blur-md p-1">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'month'
                  ? 'bg-[#FFFFFF] text-[#0B221B]'
                  : 'text-[#E2E8F0] hover:text-[#FFFFFF]'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              <span>Month</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#FFFFFF] text-[#0B221B]'
                  : 'text-[#E2E8F0] hover:text-[#FFFFFF]'
              }`}
            >
              <List className="w-4 h-4" />
              <span>Schedule List</span>
            </button>
          </div>
        }
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <ScrollReveal>
          <div className="space-y-4">
            {/* Timeframe Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: 'All Upcoming' },
                    { id: 'today', label: 'Today' },
                    { id: 'week', label: 'This Week' },
                    { id: 'month', label: 'This Month' },
                  ] as const
                ).map((tab) => {
                  const active = timeframeFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setTimeframeFilter(tab.id);
                        if (tab.id !== 'all') setViewMode('list');
                      }}
                      className={`min-h-[40px] px-4 rounded-xl border text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                          : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#52525B] dark:text-[#CBD5E1] hover:border-[#0F766E]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <p className="text-xs font-mono tabular-nums text-[#52525B] dark:text-[#94A3B8]">
                {calendarEntries.length} scheduled item{calendarEntries.length === 1 ? '' : 's'}
              </p>
            </div>

            {/* Category, Institution, Mode & City Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label htmlFor="cal-cat" className="sr-only">
                  Filter by category
                </label>
                <select
                  id="cal-cat"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] px-3 text-sm text-[#18181B] dark:text-[#F4F6FF]"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c === 'All' ? 'All categories' : c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cal-inst" className="sr-only">
                  Filter by institution
                </label>
                <select
                  id="cal-inst"
                  value={institutionFilter}
                  onChange={(e) => setInstitutionFilter(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] px-3 text-sm text-[#18181B] dark:text-[#F4F6FF]"
                >
                  {institutions.map((inst) => (
                    <option key={inst} value={inst}>
                      {inst === 'All' ? 'All institutions' : inst}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cal-mode" className="sr-only">
                  Filter by delivery mode
                </label>
                <select
                  id="cal-mode"
                  value={modeFilter}
                  onChange={(e) => setModeFilter(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] px-3 text-sm text-[#18181B] dark:text-[#F4F6FF]"
                >
                  <option value="All">All formats (Online &amp; Campus)</option>
                  {PARTICIPATION_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cal-loc" className="sr-only">
                  Filter by city or campus venue
                </label>
                <input
                  id="cal-loc"
                  type="text"
                  value={locationQuery}
                  onChange={(e) => setLocationQuery(e.target.value)}
                  placeholder="City or venue (e.g. Lagos, OAU)"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] px-3 text-sm text-[#18181B] dark:text-[#F4F6FF] placeholder:text-[#71717A]"
                />
              </div>
            </div>
          </div>
        </ScrollReveal>

        {loading ? (
          <div className="h-96 rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36]/60 animate-pulse" />
        ) : viewMode === 'month' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-8 rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-4 sm:p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                  {monthLabel}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() =>
                      setCursorMonth(
                        new Date(cursorMonth.getFullYear(), cursorMonth.getMonth() - 1, 1)
                      )
                    }
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] flex items-center justify-center hover:border-[#0F766E]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() =>
                      setCursorMonth(
                        new Date(cursorMonth.getFullYear(), cursorMonth.getMonth() + 1, 1)
                      )
                    }
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] flex items-center justify-center hover:border-[#0F766E]"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8] mb-2">
                {WEEKDAYS.map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {monthDays.map((cell, idx) => {
                  if (!cell.dateKey || !cell.dayNum) {
                    return <div key={`empty-${idx}`} className="min-h-[54px] sm:min-h-[70px]" />;
                  }
                  const dayEvents = entriesByDate.get(cell.dateKey) || [];
                  const isSelected = cell.dateKey === selectedDay;
                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => setSelectedDay(cell.dateKey!)}
                      className={`min-h-[54px] sm:min-h-[70px] rounded-xl border p-1.5 sm:p-2 flex flex-col items-start justify-between text-left transition-colors ${
                        isSelected
                          ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                          : 'border-[#E2E8F0] dark:border-[#2E325C] hover:border-[#0F766E]/60'
                      }`}
                    >
                      <span className="font-mono text-xs font-semibold tabular-nums">
                        {cell.dayNum}
                      </span>
                      {dayEvents.length > 0 && (
                        <span
                          className={`text-[10px] font-mono font-semibold ${
                            isSelected
                              ? 'text-[#CCFBF1]'
                              : 'text-[#0F766E] dark:text-[#5EEAD4]'
                          }`}
                        >
                          {dayEvents.length} item{dayEvents.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Selected Day Agenda */}
            <aside className="lg:col-span-4 rounded-3xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                Agenda · {selectedDay}
              </h2>

              {selectedDayEntries.length === 0 ? (
                <p className="text-xs sm:text-sm text-[#52525B] dark:text-[#B9BFE3] leading-relaxed">
                  No deadlines or events on this date. Select any highlighted day or switch to Schedule List to view all upcoming dates.
                </p>
              ) : (
                <div className="space-y-3">
                  {selectedDayEntries.map((entry) => {
                    const isSaved = savedIds.includes(entry.opportunity.id);
                    const isEventStart = entry.kind === 'Event Start';
                    const venueText =
                      entry.opportunity.opportunity_location?.venue ||
                      entry.opportunity.location;
                    return (
                      <div
                        key={entry.key}
                        className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                          <span
                            className={
                              isEventStart
                                ? 'text-[#3948D8] dark:text-[#A5B4FC]'
                                : 'text-[#0F766E] dark:text-[#5EEAD4]'
                            }
                          >
                            {entry.kind} · {entry.opportunity.category}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleSavedId(entry.opportunity.id)}
                            aria-label="Save opportunity"
                            className="p-1 text-[#0F766E] dark:text-[#5EEAD4]"
                          >
                            <Bookmark
                              className="w-4 h-4"
                              fill={isSaved ? 'currentColor' : 'none'}
                            />
                          </button>
                        </div>
                        <Link
                          to={`/opportunities/${entry.opportunity.slug}`}
                          className="block font-display text-sm font-semibold text-[#18181B] dark:text-[#F4F6FF] hover:underline"
                        >
                          {entry.opportunity.title}
                        </Link>
                        <p className="text-xs text-[#52525B] dark:text-[#B9BFE3]">
                          {venueText} · {formatWatDateTime(entry.iso)}
                        </p>
                        <button
                          type="button"
                          onClick={() => downloadOpportunityIcs(entry.opportunity)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          <span>Add to calendar (.ics)</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>
          </div>
        ) : calendarEntries.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-8 text-center space-y-3">
            <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
              No scheduled items matched this filter
            </h2>
            <p className="text-sm text-[#52525B] dark:text-[#B9BFE3]">
              Try switching to All Upcoming or clearing location/category filters.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {calendarEntries.map((entry) => {
              const isEventStart = entry.kind === 'Event Start';
              const venueText =
                entry.opportunity.opportunity_location?.venue ||
                entry.opportunity.location;
              return (
                <div
                  key={entry.key}
                  className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B] dark:text-[#B9BFE3]">
                      <span
                        className={`font-semibold ${
                          isEventStart
                            ? 'text-[#3948D8] dark:text-[#A5B4FC]'
                            : 'text-[#0F766E] dark:text-[#5EEAD4]'
                        }`}
                      >
                        {entry.kind}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{entry.opportunity.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {formatWatDateTime(entry.iso)}
                      </span>
                    </div>
                    <Link
                      to={`/opportunities/${entry.opportunity.slug}`}
                      className="block font-display text-base font-semibold text-[#18181B] dark:text-[#F4F6FF] hover:underline"
                    >
                      {entry.opportunity.title}
                    </Link>
                    <p className="text-xs text-[#52525B] dark:text-[#B9BFE3] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>
                        {entry.opportunity.institution} · {venueText} ({entry.opportunity.mode})
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadOpportunityIcs(entry.opportunity)}
                      className="min-h-[40px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#0F766E]"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      <span>Export .ics</span>
                    </button>
                    <Link
                      to={`/opportunities/${entry.opportunity.slug}`}
                      className="min-h-[40px] px-4 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-xs font-semibold inline-flex items-center hover:bg-[#0D5F59]"
                    >
                      View
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
};
