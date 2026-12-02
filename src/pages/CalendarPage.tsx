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
import { AppShell } from '../components/AppShell.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchOpportunities } from '../lib/api.ts';
import { downloadOpportunityIcs, formatWatDateTime } from '../lib/dates.ts';
import type { Opportunity } from '../shared/types.ts';

interface CalendarEntry {
  key: string;
  dateKey: string;
  kind: 'Event Start' | 'Deadline';
  iso: string;
  opportunity: Opportunity;
}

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
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [institutionFilter, setInstitutionFilter] = useState('All');

  const today = useMemo(() => new Date(), []);
  const [cursorMonth, setCursorMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedDay, setSelectedDay] = useState<string>(() => toYmd(today));

  useEffect(() => {
    let active = true;
    fetchOpportunities({ sort: 'upcoming_start' })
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
    const entries: CalendarEntry[] = [];
    for (const opp of opportunities) {
      if (categoryFilter !== 'All' && opp.category !== categoryFilter) continue;
      if (institutionFilter !== 'All' && opp.institution !== institutionFilter) continue;

      if (opp.start_at) {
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
      if (opp.deadline_at) {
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
  }, [opportunities, categoryFilter, institutionFilter]);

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
    <AppShell pageTitle="Calendar" savedCount={savedIds.length}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#242A26] dark:text-[#F4EFE7]">
              Events &amp; Deadlines Calendar
            </h1>
            <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC] mt-1">
              Track conferences, hackathons, workshops, and submission cut-offs across universities.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-1 self-start">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                viewMode === 'month'
                  ? 'bg-[#173D32] text-[#F7EFE6] dark:bg-[#D8C39E] dark:text-[#102C25]'
                  : 'text-[#747C75] dark:text-[#A6B5AC]'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              <span>Month</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                viewMode === 'list'
                  ? 'bg-[#173D32] text-[#F7EFE6] dark:bg-[#D8C39E] dark:text-[#102C25]'
                  : 'text-[#747C75] dark:text-[#A6B5AC]'
              }`}
            >
              <List className="w-4 h-4" />
              <span>Schedule List</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="cal-cat" className="sr-only">
              Filter by category
            </label>
            <select
              id="cal-cat"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-sm text-[#242A26] dark:text-[#F4EFE7]"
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
              className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-sm text-[#242A26] dark:text-[#F4EFE7]"
            >
              {institutions.map((inst) => (
                <option key={inst} value={inst}>
                  {inst === 'All' ? 'All institutions' : inst}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="h-96 rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5]/60 dark:bg-[#11251E]/60 animate-pulse" />
        ) : viewMode === 'month' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-8 rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 sm:p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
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
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] flex items-center justify-center"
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
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] flex items-center justify-center"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[#747C75] dark:text-[#A6B5AC] mb-2">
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
                          ? 'border-[#173D32] bg-[#173D32] text-[#F7EFE6] dark:border-[#D8C39E] dark:bg-[#173128]'
                          : 'border-[#DFD7C8]/70 dark:border-[#214036] hover:border-[#173D32]/50'
                      }`}
                    >
                      <span className="font-mono text-xs font-semibold tabular-nums">
                        {cell.dayNum}
                      </span>
                      {dayEvents.length > 0 && (
                        <span
                          className={`text-[10px] font-mono font-semibold ${
                            isSelected
                              ? 'text-[#D8C39E]'
                              : 'text-[#173D32] dark:text-[#D8C39E]'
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
            <aside className="lg:col-span-4 rounded-3xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                Agenda · {selectedDay}
              </h2>

              {selectedDayEntries.length === 0 ? (
                <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC] leading-relaxed">
                  No deadlines or events on this date. Select any highlighted day or switch to Schedule List to view all upcoming dates.
                </p>
              ) : (
                <div className="space-y-3">
                  {selectedDayEntries.map((entry) => {
                    const isSaved = savedIds.includes(entry.opportunity.id);
                    return (
                      <div
                        key={entry.key}
                        className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                          <span className="text-[#173D32] dark:text-[#D8C39E]">
                            {entry.kind} · {entry.opportunity.category}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleSavedId(entry.opportunity.id)}
                            aria-label="Save opportunity"
                            className="p-1 text-[#173D32] dark:text-[#D8C39E]"
                          >
                            <Bookmark
                              className="w-4 h-4"
                              fill={isSaved ? 'currentColor' : 'none'}
                            />
                          </button>
                        </div>
                        <Link
                          to={`/opportunities/${entry.opportunity.slug}`}
                          className="block font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7] hover:underline"
                        >
                          {entry.opportunity.title}
                        </Link>
                        <p className="text-xs text-[#747C75] dark:text-[#A6B5AC]">
                          {entry.opportunity.institution} · {formatWatDateTime(entry.iso)}
                        </p>
                        <button
                          type="button"
                          onClick={() => downloadOpportunityIcs(entry.opportunity)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] hover:underline"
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
        ) : (
          <div className="space-y-3">
            {calendarEntries.map((entry) => (
              <div
                key={entry.key}
                className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#747C75] dark:text-[#A6B5AC]">
                    <span className="font-semibold text-[#173D32] dark:text-[#D8C39E]">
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
                    className="block font-display text-base font-semibold text-[#242A26] dark:text-[#F4EFE7] hover:underline"
                  >
                    {entry.opportunity.title}
                  </Link>
                  <p className="text-xs text-[#747C75] dark:text-[#A6B5AC] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>
                      {entry.opportunity.institution} · {entry.opportunity.location}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => downloadOpportunityIcs(entry.opportunity)}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>Export .ics</span>
                  </button>
                  <Link
                    to={`/opportunities/${entry.opportunity.slug}`}
                    className="min-h-[40px] px-4 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-xs font-semibold inline-flex items-center"
                  >
                    View
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};
