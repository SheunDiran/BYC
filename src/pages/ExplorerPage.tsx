import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Award,
  Briefcase,
  Calendar,
  HeartHandshake,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trophy,
  Wrench,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchOpportunities } from '../lib/api.ts';
import {
  INTEREST_TAGS,
  OPPORTUNITY_CATEGORIES,
  PARTICIPATION_MODES,
  type Opportunity,
} from '../shared/types.ts';

const EXPLORE_CATEGORY_ICONS: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  All: LayoutGrid,
  Events: Calendar,
  Volunteering: HeartHandshake,
  Internships: Briefcase,
  Scholarships: Award,
  Competitions: Trophy,
  Workshops: Wrench,
};

export const ExplorerPage: React.FC<{ unreadCount?: number }> = ({
  unreadCount = 0,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { savedIds, toggleSavedId } = useAppStorage();

  const qParam = searchParams.get('q') || '';
  const categoryParam = searchParams.get('category') || 'All';
  const modeParam = searchParams.get('mode') || 'All';
  const tagParam = searchParams.get('tag') || '';
  const locationParam = searchParams.get('location') || '';
  const sortParam = searchParams.get('sort') || 'closing_soon';
  const includeClosedParam = searchParams.get('includeClosed') === 'true';

  const [searchInput, setSearchInput] = useState(qParam);
  const [locationInput, setLocationInput] = useState(locationParam);
  const [showFilters, setShowFilters] = useState(
    Boolean(modeParam !== 'All' || tagParam || locationParam || includeClosedParam)
  );
  const [viewMode, setViewMode] = useState<'grid' | 'row'>('grid');

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(qParam);
  }, [qParam]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const results = await fetchOpportunities({
          q: qParam,
          category: categoryParam,
          mode: modeParam,
          tag: tagParam,
          location: locationParam,
          sort: sortParam,
          includeClosed: includeClosedParam,
        });
        if (!cancelled) {
          setOpportunities(results);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load opportunities.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [qParam, categoryParam, modeParam, tagParam, locationParam, sortParam, includeClosedParam]);

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'All' || value === 'false') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const resetAllFilters = () => {
    setSearchInput('');
    setLocationInput('');
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);
    if (searchInput.trim()) {
      next.set('q', searchInput.trim());
    } else {
      next.delete('q');
    }
    if (locationInput.trim()) {
      next.set('location', locationInput.trim());
    } else {
      next.delete('location');
    }
    setSearchParams(next, { replace: true });
  };

  const allTabs = ['All', ...OPPORTUNITY_CATEGORIES];

  return (
    <AppShell
      pageTitle="Explore"
      savedCount={savedIds.length}
      unreadCount={unreadCount}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#0F2F22] dark:text-[#F4F1E6]">
              Explore Opportunities
            </h1>
            <p className="mt-1 text-sm text-[#66746A] dark:text-[#A5B8AC]">
              Filter by category, participation mode, topic, or upcoming deadline (WAT).
            </p>
          </div>
          <p className="text-xs text-[#66746A] dark:text-[#A5B8AC] tabular-nums">
            {loading ? 'Loading...' : `${opportunities.length} listing${opportunities.length === 1 ? '' : 's'}`}
          </p>
        </div>

        {/* Search + Filter Toggle + Layout Switch */}
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 flex items-center">
            <Search
              className="w-4 h-4 text-[#66746A] dark:text-[#A5B8AC] absolute left-4 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Keyword, organiser, skill, or venue..."
              aria-label="Search opportunities"
              className="w-full min-h-[46px] pl-11 pr-20 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] text-sm text-[#17251D] dark:text-[#F4F1E6] placeholder:text-[#66746A] dark:placeholder:text-[#A5B8AC] focus:border-[#0F2F22] dark:focus:border-[#D4A94E] focus:outline-none"
            />
            <button
              type="submit"
              className="absolute right-1.5 min-h-[36px] px-3.5 rounded-lg bg-[#0F2F22] dark:bg-[#D4A94E] text-xs font-semibold text-[#F8F6ED] dark:text-[#0A1711] hover:bg-[#173E2E] dark:hover:bg-[#E1BA66] transition-colors"
            >
              Apply
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 sm:flex-initial min-w-[140px]">
              <label className="sr-only" htmlFor="category-select">
                Category
              </label>
              <select
                id="category-select"
                value={categoryParam}
                onChange={(e) => updateParam('category', e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] text-sm font-medium text-[#17251D] dark:text-[#F4F1E6] focus:border-[#0F2F22] dark:focus:border-[#D4A94E] focus:outline-none"
              >
                {allTabs.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              className={`min-h-[46px] px-4 rounded-xl border text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                showFilters
                  ? 'bg-[#E8EFE3] border-[#0F2F22] text-[#0F2F22] dark:bg-[#162E23] dark:border-[#D4A94E] dark:text-[#F4F1E6]'
                  : 'bg-[#FFFCF7] border-[#E3E7DB] text-[#17251D] hover:bg-[#E8EFE3] dark:bg-[#11241B] dark:border-[#233F32] dark:text-[#F4F1E6] dark:hover:bg-[#162E23]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>Filters</span>
            </button>

            <label className="sr-only" htmlFor="sort-select">
              Sort opportunities
            </label>
            <select
              id="sort-select"
              value={sortParam}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="min-h-[46px] flex-1 sm:flex-initial px-3.5 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] text-sm font-medium text-[#17251D] dark:text-[#F4F1E6] focus:border-[#0F2F22] dark:focus:border-[#D4A94E] focus:outline-none"
            >
              <option value="closing_soon">Closing soon</option>
              <option value="newest">Newest added</option>
              <option value="upcoming_start">Upcoming start date</option>
            </select>

            <div className="inline-flex items-center p-1 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B]">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Card grid view"
                aria-pressed={viewMode === 'grid'}
                className={`min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[#0F2F22] dark:bg-[#D4A94E] text-[#F8F6ED] dark:text-[#0A1711]'
                    : 'text-[#66746A] dark:text-[#A5B8AC]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('row')}
                aria-label="Compact list view"
                aria-pressed={viewMode === 'row'}
                className={`min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center transition-colors ${
                  viewMode === 'row'
                    ? 'bg-[#0F2F22] dark:bg-[#D4A94E] text-[#F8F6ED] dark:text-[#0A1711]'
                    : 'text-[#66746A] dark:text-[#A5B8AC]'
                }`}
              >
                <List className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </form>

        {/* Expandable Advanced Filters */}
        {showFilters && (
          <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label
                htmlFor="filter-mode"
                className="block text-xs font-medium text-[#66746A] dark:text-[#A5B8AC] mb-1.5"
              >
                Participation Mode
              </label>
              <select
                id="filter-mode"
                value={modeParam}
                onChange={(e) => updateParam('mode', e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
              >
                <option value="All">All modes</option>
                {PARTICIPATION_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-tag"
                className="block text-xs font-medium text-[#66746A] dark:text-[#A5B8AC] mb-1.5"
              >
                Topic / Field
              </label>
              <select
                id="filter-tag"
                value={tagParam}
                onChange={(e) => updateParam('tag', e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6]"
              >
                <option value="">All topics</option>
                {INTEREST_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-location"
                className="block text-xs font-medium text-[#66746A] dark:text-[#A5B8AC] mb-1.5"
              >
                Location contains
              </label>
              <input
                id="filter-location"
                type="text"
                value={locationInput}
                onChange={(e) => {
                  setLocationInput(e.target.value);
                  updateParam('location', e.target.value.trim() || null);
                }}
                placeholder="e.g. UNILAG, Lagos, Nigeria"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#F8F6ED] dark:bg-[#0A1711] text-sm text-[#17251D] dark:text-[#F4F1E6] placeholder:text-[#66746A] dark:placeholder:text-[#A5B8AC]"
              />
            </div>

            <div className="flex flex-col justify-between gap-2">
              <label className="flex items-center gap-2.5 min-h-[44px] cursor-pointer text-sm text-[#17251D] dark:text-[#F4F1E6]">
                <input
                  type="checkbox"
                  checked={includeClosedParam}
                  onChange={(e) =>
                    updateParam('includeClosed', e.target.checked ? 'true' : null)
                  }
                  className="w-4 h-4 accent-[#0F2F22] dark:accent-[#D4A94E]"
                />
                <span>Include expired &amp; cancelled</span>
              </label>

              <button
                type="button"
                onClick={resetAllFilters}
                className="text-xs font-medium text-[#0F2F22] dark:text-[#D4A94E] hover:underline inline-flex items-center gap-1 self-start py-1"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset all filters</span>
              </button>
            </div>
          </div>
        )}

        {/* Results */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/10] bg-[#E8EFE3] dark:bg-[#162E23]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 rounded bg-[#E8EFE3] dark:bg-[#162E23]" />
                  <div className="h-5 w-4/5 rounded bg-[#E8EFE3] dark:bg-[#162E23]" />
                  <div className="h-4 w-full rounded bg-[#E8EFE3] dark:bg-[#162E23]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-[#B84C45]/30 dark:border-[#E57D76]/30 bg-[#FFFCF7] dark:bg-[#11241B] p-6 text-center">
            <p className="text-sm text-[#B84C45] dark:text-[#E57D76] font-medium">{error}</p>
          </div>
        )}

        {!loading && !error && opportunities.length === 0 && (
          <div className="rounded-2xl border border-[#E3E7DB] dark:border-[#233F32] bg-[#FFFCF7] dark:bg-[#11241B] p-8 sm:p-10 text-center max-w-lg mx-auto">
            <h2 className="font-display text-xl font-semibold text-[#17251D] dark:text-[#F4F1E6]">
              Nothing matches those filters yet
            </h2>
            <p className="mt-2 text-sm text-[#66746A] dark:text-[#A5B8AC]">
              Try clearing a keyword, switching categories, or resetting your active filters.
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#0F2F22] dark:bg-[#D4A94E] text-sm font-medium text-[#F8F6ED] dark:text-[#0A1711] hover:bg-[#173E2E] dark:hover:bg-[#E1BA66] transition-colors"
            >
              Reset Filters
            </button>
          </div>
        )}

        {!loading && !error && opportunities.length > 0 && (
          <div
            className={
              viewMode === 'row'
                ? 'grid grid-cols-1 lg:grid-cols-2 gap-3.5'
                : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'
            }
          >
            {opportunities.map((opp) => (
              <OpportunityCard
                key={opp.id}
                opportunity={opp}
                isSaved={savedIds.includes(opp.id)}
                onToggleSave={toggleSavedId}
                layout={viewMode}
              />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};
