import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AppShell } from '../components/AppShell.tsx';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import { fetchCategories, fetchOpportunities } from '../lib/api.ts';
import { deriveInAppUpdates } from '../lib/updates.ts';
import { INITIAL_CATEGORIES } from '../server/seedData.ts';
import {
  PARTICIPATION_MODES,
  type CategoryEntry,
  type Opportunity,
} from '../shared/types.ts';

export const ExplorerPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { preferences, savedIds, toggleSavedId, readUpdateIds } = useAppStorage();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [institution, setInstitution] = useState(
    searchParams.get('institution') || 'All'
  );
  const [locationFilter, setLocationFilter] = useState(
    searchParams.get('location') || ''
  );
  const [mode, setMode] = useState(searchParams.get('mode') || 'All');
  const [deadlineWindow, setDeadlineWindow] = useState(
    searchParams.get('deadlineWindow') || 'all'
  );
  const [includeClosed, setIncludeClosed] = useState(
    searchParams.get('includeClosed') === 'true'
  );
  const [sort, setSort] = useState(searchParams.get('sort') || 'closing_soon');
  const [viewMode, setViewMode] = useState<'grid' | 'row'>('grid');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const [categories, setCategories] = useState<CategoryEntry[]>(INITIAL_CATEGORIES);
  const [allCatalog, setAllCatalog] = useState<Opportunity[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCategories().then((cats) => {
      if (cats.length > 0) setCategories(cats);
    });
    fetchOpportunities({ includeClosed: true }).then(setAllCatalog).catch(() => {});
  }, []);

  // Sync URL query params cleanly
  useEffect(() => {
    const next = new URLSearchParams();
    if (q.trim()) next.set('q', q.trim());
    if (category !== 'All') next.set('category', category);
    if (institution !== 'All') next.set('institution', institution);
    if (locationFilter.trim()) next.set('location', locationFilter.trim());
    if (mode !== 'All') next.set('mode', mode);
    if (deadlineWindow !== 'all') next.set('deadlineWindow', deadlineWindow);
    if (includeClosed) next.set('includeClosed', 'true');
    if (sort !== 'closing_soon') next.set('sort', sort);
    setSearchParams(next, { replace: true });
  }, [
    q,
    category,
    institution,
    locationFilter,
    mode,
    deadlineWindow,
    includeClosed,
    sort,
    setSearchParams,
  ]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchOpportunities({
      q: q.trim() || undefined,
      category,
      institution,
      location: locationFilter.trim() || undefined,
      mode,
      deadlineWindow,
      includeClosed,
      sort,
    })
      .then((list) => {
        if (active) setOpportunities(list);
      })
      .catch(() => {
        if (active) setOpportunities([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [q, category, institution, locationFilter, mode, deadlineWindow, includeClosed, sort]);

  const uniqueInstitutions = useMemo(() => {
    const set = new Set<string>();
    for (const o of allCatalog) {
      if (o.institution) set.add(o.institution);
    }
    return ['All', ...Array.from(set).sort()];
  }, [allCatalog]);

  const unreadCount = useMemo(() => {
    const items = deriveInAppUpdates(allCatalog, savedIds, preferences);
    return items.filter((item) => !readUpdateIds.includes(item.id)).length;
  }, [allCatalog, savedIds, preferences, readUpdateIds]);

  const activeFilterCount = [
    category !== 'All',
    institution !== 'All',
    Boolean(locationFilter.trim()),
    mode !== 'All',
    deadlineWindow !== 'all',
    includeClosed,
  ].filter(Boolean).length;

  const resetFilters = () => {
    setQ('');
    setCategory('All');
    setInstitution('All');
    setLocationFilter('');
    setMode('All');
    setDeadlineWindow('all');
    setIncludeClosed(false);
    setSort('closing_soon');
  };

  const FilterControls = () => (
    <div className="space-y-4">
      <div>
        <label
          htmlFor="filter-category"
          className="block text-xs font-semibold text-[#242A26] dark:text-[#F4EFE7] mb-1.5"
        >
          Category
        </label>
        <select
          id="filter-category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#0B1A15] px-3 text-sm text-[#242A26] dark:text-[#F4EFE7]"
        >
          <option value="All">All categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.name}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="filter-institution"
          className="block text-xs font-semibold text-[#242A26] dark:text-[#F4EFE7] mb-1.5"
        >
          Institution / Host
        </label>
        <select
          id="filter-institution"
          value={institution}
          onChange={(e) => setInstitution(e.target.value)}
          className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#0B1A15] px-3 text-sm text-[#242A26] dark:text-[#F4EFE7]"
        >
          {uniqueInstitutions.map((inst) => (
            <option key={inst} value={inst}>
              {inst === 'All' ? 'All institutions' : inst}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="filter-location"
          className="block text-xs font-semibold text-[#242A26] dark:text-[#F4EFE7] mb-1.5"
        >
          City or Location
        </label>
        <input
          id="filter-location"
          type="text"
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          placeholder="e.g. Lagos, Ibadan, Remote"
          className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#0B1A15] px-3 text-sm text-[#242A26] dark:text-[#F4EFE7] placeholder:text-[#747C75]"
        />
      </div>

      <div>
        <label
          htmlFor="filter-mode"
          className="block text-xs font-semibold text-[#242A26] dark:text-[#F4EFE7] mb-1.5"
        >
          Remote / Physical / Hybrid
        </label>
        <select
          id="filter-mode"
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#0B1A15] px-3 text-sm text-[#242A26] dark:text-[#F4EFE7]"
        >
          <option value="All">All delivery modes</option>
          {PARTICIPATION_MODES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="filter-deadline"
          className="block text-xs font-semibold text-[#242A26] dark:text-[#F4EFE7] mb-1.5"
        >
          Deadline window
        </label>
        <select
          id="filter-deadline"
          value={deadlineWindow}
          onChange={(e) => setDeadlineWindow(e.target.value)}
          className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#0B1A15] px-3 text-sm text-[#242A26] dark:text-[#F4EFE7]"
        >
          <option value="all">Any deadline</option>
          <option value="week">Closing within 7 days</option>
          <option value="two_weeks">Closing within 14 days</option>
          <option value="month">Closing within 30 days</option>
          <option value="rolling">Open / Rolling deadline</option>
        </select>
      </div>

      <label className="flex items-center gap-2.5 text-xs sm:text-sm text-[#242A26] dark:text-[#F4EFE7] cursor-pointer py-1">
        <input
          type="checkbox"
          checked={includeClosed}
          onChange={(e) => setIncludeClosed(e.target.checked)}
          className="w-4 h-4 rounded accent-[#173D32]"
        />
        <span>Include closed &amp; expired listings</span>
      </label>

      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={resetFilters}
          className="w-full min-h-[44px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] text-xs font-semibold text-[#173D32] dark:text-[#D8C39E] hover:bg-[#DCE6DA]/50 dark:hover:bg-[#173128] inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset all filters</span>
        </button>
      )}
    </div>
  );

  return (
    <AppShell
      pageTitle="Explore"
      unreadCount={unreadCount}
      savedCount={savedIds.length}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Header & Search */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#242A26] dark:text-[#F4EFE7]">
                Explore Opportunities
              </h1>
              <p className="text-xs sm:text-sm text-[#747C75] dark:text-[#A6B5AC] mt-1">
                Filter across categories, universities, locations, delivery modes, and closing timelines.
              </p>
            </div>
            <p className="text-xs font-mono tabular-nums text-[#747C75] dark:text-[#A6B5AC]">
              {loading ? 'Loading...' : `${opportunities.length} listings shown`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search
                className="w-4 h-4 text-[#747C75] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="explore-search" className="sr-only">
                Search opportunities
              </label>
              <input
                id="explore-search"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search title, skills, organiser, university..."
                className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-sm text-[#242A26] dark:text-[#F4EFE7] placeholder:text-[#747C75]"
              />
            </div>

            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="lg:hidden min-h-[46px] px-4 rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] text-xs sm:text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7] inline-flex items-center gap-2"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#173D32] dark:text-[#D8C39E]" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>

            <div className="flex items-center gap-2">
              <label htmlFor="explore-sort" className="sr-only">
                Sort opportunities
              </label>
              <select
                id="explore-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="min-h-[46px] rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] px-3 text-xs sm:text-sm font-medium text-[#242A26] dark:text-[#F4EFE7]"
              >
                <option value="closing_soon">Sort: Closing soon</option>
                <option value="newest">Sort: Recently added</option>
                <option value="upcoming_start">Sort: Upcoming start</option>
              </select>

              <div className="hidden sm:inline-flex rounded-xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                  className={`min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[#173D32] text-[#F7EFE6] dark:bg-[#D8C39E] dark:text-[#102C25]'
                      : 'text-[#747C75] dark:text-[#A6B5AC]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('row')}
                  aria-label="List view"
                  className={`min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center transition-colors ${
                    viewMode === 'row'
                      ? 'bg-[#173D32] text-[#F7EFE6] dark:bg-[#D8C39E] dark:text-[#102C25]'
                      : 'text-[#747C75] dark:text-[#A6B5AC]'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Desktop Sidebar + Results Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="hidden lg:block lg:col-span-3 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-5 sticky top-20">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#DFD7C8] dark:border-[#214036]">
              <h2 className="font-display text-sm font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                Filter directory
              </h2>
              {activeFilterCount > 0 && (
                <span className="text-xs font-mono text-[#173D32] dark:text-[#D8C39E]">
                  {activeFilterCount} active
                </span>
              )}
            </div>
            <FilterControls />
          </aside>

          <div className="lg:col-span-9">
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((idx) => (
                  <div
                    key={idx}
                    className="h-80 rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5]/60 dark:bg-[#11251E]/60 animate-pulse"
                  />
                ))}
              </div>
            ) : opportunities.length === 0 ? (
              <div className="rounded-2xl border border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-10 text-center space-y-3">
                <h3 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                  No opportunities match those filters
                </h3>
                <p className="text-sm text-[#747C75] dark:text-[#A6B5AC] max-w-md mx-auto">
                  Try widening your deadline window, clearing the institution filter, or including recently closed listings.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="min-h-[44px] px-5 rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-sm font-semibold inline-flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset filters</span>
                </button>
              </div>
            ) : viewMode === 'row' ? (
              <div className="space-y-3">
                {opportunities.map((opp, idx) => (
                  <OpportunityCard
                    key={opp.id}
                    opportunity={opp}
                    isSaved={savedIds.includes(opp.id)}
                    onToggleSave={toggleSavedId}
                    layout="row"
                    priority={idx < 2}
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                {opportunities.map((opp, idx) => (
                  <OpportunityCard
                    key={opp.id}
                    opportunity={opp}
                    isSaved={savedIds.includes(opp.id)}
                    onToggleSave={toggleSavedId}
                    priority={idx < 3}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Bottom-Sheet Filter Drawer */}
      <AnimatePresence>
        {mobileFilterOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileFilterOpen(false)}
              className="absolute inset-0 bg-[#0B1A15]/70 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              role="dialog"
              aria-modal="true"
              aria-label="Filter opportunities"
              className="absolute bottom-0 left-0 right-0 max-h-[85vh] overflow-y-auto rounded-t-3xl border-t border-[#DFD7C8] dark:border-[#214036] bg-[#FFFBF5] dark:bg-[#11251E] p-6 pb-8 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#DFD7C8] dark:border-[#214036]">
                <h2 className="font-display text-lg font-semibold text-[#242A26] dark:text-[#F4EFE7]">
                  Filter opportunities
                </h2>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  aria-label="Close filters"
                  className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#747C75] dark:text-[#A6B5AC]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <FilterControls />
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="mt-6 w-full min-h-[46px] rounded-xl bg-[#173D32] dark:bg-[#D8C39E] text-[#F7EFE6] dark:text-[#102C25] text-sm font-semibold"
              >
                Show {opportunities.length} opportunities
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AppShell>
  );
};
