import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Clock,
  History,
  LayoutGrid,
  List,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import heroCorridorImg from '../assets/images/hero_editorial_corridor_1796260770170.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { PageHeroBanner } from '../components/PageHeroBanner.tsx';
import { ScrollReveal } from '../components/ScrollReveal.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import {
  fetchCategories,
  fetchOpportunities,
  fetchOpportunitiesPaginated,
  type OpportunityFacetCounts,
} from '../lib/api.ts';
import { getCategoryIcon } from '../lib/categoryIcons.ts';
import { deriveInAppUpdates } from '../lib/updates.ts';
import { INITIAL_CATEGORIES } from '../server/seedData.ts';
import {
  DEFAULT_OPPORTUNITY_CATEGORIES,
  PARTICIPATION_MODES,
  normalizeOpportunityCategory,
  type CategoryEntry,
  type Opportunity,
} from '../shared/types.ts';

const PAGE_LIMIT = 9;

const LOCATION_GROUP_OPTIONS = [
  'Nigeria',
  'Other African countries',
  'International',
  'Remote',
  'Hybrid',
  'Physical / on-site',
];

const ACADEMIC_LEVEL_OPTIONS = [
  'Secondary school',
  'Undergraduate',
  'Postgraduate',
  'Graduate',
  'Recent graduate',
  'Early-career professional',
  'Open to all eligible applicants',
];

const INSTITUTION_TYPE_OPTIONS = [
  'University-specific',
  'Institution-independent',
];

const ELIGIBILITY_OPTIONS = [
  'Open to all',
  'Nigerian applicants',
  'African applicants',
  'International applicants',
  'Gender-specific eligibility',
  'Course or discipline requirements',
  'Age requirements',
  'Documented conditions stated',
];

const FUNDING_OPTIONS = [
  'Fully funded',
  'Partially funded',
  'Stipend available',
  'Paid',
  'Unfunded',
  'Funding not specified',
];

const EXPERIENCE_OPTIONS = [
  'Beginner',
  'Intermediate',
  'Advanced',
  'No prior experience required',
  'Experience required',
];

const EMPTY_FACETS: OpportunityFacetCounts = {
  locationGroups: {},
  academicLevels: {},
  institutionTypes: {},
  eligibilityGroups: {},
  fundingTypes: {},
  experienceLevels: {},
};

export const ExplorerPage: React.FC = () => {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    preferences,
    savedIds,
    toggleSavedId,
    readUpdateIds,
    recentlyViewedIds,
    clearRecentlyViewed,
    recentSearches,
    recordRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  } = useAppStorage();

  const initialQ = searchParams.get('q') || '';
  const initialLocation = searchParams.get('location') || '';

  const [q, setQ] = useState(initialQ);
  const [debouncedQ, setDebouncedQ] = useState(initialQ);
  const [searchFocused, setSearchFocused] = useState(false);

  const [category, setCategory] = useState(() => {
    const raw = searchParams.get('category') || 'All';
    return raw === 'All' ? 'All' : normalizeOpportunityCategory(raw);
  });
  const [institution, setInstitution] = useState(
    searchParams.get('institution') || 'All'
  );
  const [institutionType, setInstitutionType] = useState(
    searchParams.get('institutionType') || 'All'
  );
  const [locationFilter, setLocationFilter] = useState(initialLocation);
  const [debouncedLocation, setDebouncedLocation] = useState(initialLocation);
  const [locationGroup, setLocationGroup] = useState(
    searchParams.get('locationGroup') || 'All'
  );
  const [mode, setMode] = useState(searchParams.get('mode') || 'All');
  const [academicLevel, setAcademicLevel] = useState(
    searchParams.get('academicLevel') || 'All'
  );
  const [eligibilityFilter, setEligibilityFilter] = useState(
    searchParams.get('eligibilityFilter') || 'All'
  );
  const [deadlineWindow, setDeadlineWindow] = useState(
    searchParams.get('deadlineWindow') || 'all'
  );
  const [fundingType, setFundingType] = useState(
    searchParams.get('fundingType') || 'All'
  );
  const [experienceLevel, setExperienceLevel] = useState(
    searchParams.get('experienceLevel') || 'All'
  );
  const [includeClosed, setIncludeClosed] = useState(
    searchParams.get('includeClosed') === 'true'
  );
  const [sort, setSort] = useState(
    searchParams.get('sort') || (initialQ ? 'relevance' : 'closing_soon')
  );
  const [viewMode, setViewMode] = useState<'grid' | 'row'>('grid');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [facetCounts, setFacetCounts] = useState<OpportunityFacetCounts>(EMPTY_FACETS);

  const [categories, setCategories] = useState<CategoryEntry[]>(INITIAL_CATEGORIES);
  const [allCatalog, setAllCatalog] = useState<Opportunity[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  // Debounce search text & city filter cleanly (300ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(q);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedLocation(locationFilter);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [locationFilter]);

  // Record meaningful settled searches locally
  useEffect(() => {
    const trimmed = debouncedQ.trim();
    if (trimmed.length >= 2) {
      recordRecentSearch(trimmed);
    }
  }, [debouncedQ, recordRecentSearch]);

  // Close search suggestions on outside click
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  useEffect(() => {
    fetchCategories().then((cats) => {
      if (cats.length > 0) setCategories(cats);
    });
    fetchOpportunities({ includeClosed: true, limit: 250 })
      .then(setAllCatalog)
      .catch(() => {});
  }, []);

  // Sync URL query params cleanly & remember last explore route for Back navigation
  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedQ.trim()) next.set('q', debouncedQ.trim());
    if (category !== 'All') next.set('category', category);
    if (institution !== 'All') next.set('institution', institution);
    if (institutionType !== 'All') next.set('institutionType', institutionType);
    if (debouncedLocation.trim()) next.set('location', debouncedLocation.trim());
    if (locationGroup !== 'All') next.set('locationGroup', locationGroup);
    if (mode !== 'All') next.set('mode', mode);
    if (academicLevel !== 'All') next.set('academicLevel', academicLevel);
    if (eligibilityFilter !== 'All') next.set('eligibilityFilter', eligibilityFilter);
    if (deadlineWindow !== 'all') next.set('deadlineWindow', deadlineWindow);
    if (fundingType !== 'All') next.set('fundingType', fundingType);
    if (experienceLevel !== 'All') next.set('experienceLevel', experienceLevel);
    if (includeClosed) next.set('includeClosed', 'true');
    if (sort !== 'closing_soon') next.set('sort', sort);

    setSearchParams(next, { replace: true });
    try {
      const qs = next.toString();
      window.sessionStorage.setItem(
        'btc_last_explore_url',
        qs ? `/opportunities?${qs}` : '/opportunities'
      );
    } catch {
      // Ignore storage errors cleanly
    }
  }, [
    debouncedQ,
    category,
    institution,
    institutionType,
    debouncedLocation,
    locationGroup,
    mode,
    academicLevel,
    eligibilityFilter,
    deadlineWindow,
    fundingType,
    experienceLevel,
    includeClosed,
    sort,
    setSearchParams,
  ]);

  const currentExploreUrl = `${location.pathname}${location.search}`;

  // Fetch paginated opportunities with AbortController to avoid redundant or stale overwrites
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    if (page === 1) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }
    setFetchError(null);

    fetchOpportunitiesPaginated(
      {
        q: debouncedQ.trim() || undefined,
        category,
        institution,
        institutionType,
        location: debouncedLocation.trim() || undefined,
        locationGroup,
        mode,
        academicLevel,
        eligibilityFilter,
        deadlineWindow,
        fundingType,
        experienceLevel,
        includeClosed,
        sort,
        page,
        limit: PAGE_LIMIT,
      },
      controller.signal
    )
      .then((res) => {
        if (!active) return;
        setTotal(res.total);
        setHasMore(res.hasMore);
        setCategoryCounts(res.categoryCounts);
        setFacetCounts(res.facetCounts);
        setOpportunities((prev) => {
          if (page === 1) return res.opportunities;
          const seen = new Set(prev.map((o) => o.id));
          return [...prev, ...res.opportunities.filter((o) => !seen.has(o.id))];
        });
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setFetchError(
          err instanceof Error
            ? err.message
            : 'Unable to load opportunities right now. Please try again.'
        );
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
        setLoadingMore(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    debouncedQ,
    category,
    institution,
    institutionType,
    debouncedLocation,
    locationGroup,
    mode,
    academicLevel,
    eligibilityFilter,
    deadlineWindow,
    fundingType,
    experienceLevel,
    includeClosed,
    sort,
    page,
    reloadNonce,
  ]);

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

  const allCategoryNames = useMemo(() => {
    const ordered: string[] = [...DEFAULT_OPPORTUNITY_CATEGORIES];
    for (const cat of categories) {
      if (cat.active && !ordered.includes(cat.name)) {
        ordered.push(cat.name);
      }
    }
    return ordered;
  }, [categories]);

  const totalCategoryPoolCount = useMemo(
    () => Object.values(categoryCounts).reduce((sum, n) => sum + n, 0),
    [categoryCounts]
  );

  // Instant suggestions computed purely from real local catalog & category list (no fabricated stats)
  const searchSuggestions = useMemo(() => {
    const term = q.trim().toLowerCase();
    const populatedCategories = allCategoryNames.filter(
      (name) => (categoryCounts[name] || 0) > 0
    );

    if (!term) {
      return {
        matchingCategories: populatedCategories.slice(0, 6),
        matchingOpportunities: [] as Opportunity[],
      };
    }

    const matchingCategories = allCategoryNames
      .filter((name) => name.toLowerCase().includes(term))
      .slice(0, 4);

    const matchingOpportunities = allCatalog
      .filter((opp) => {
        if (!includeClosed && opp.status !== 'published') return false;
        return (
          opp.title.toLowerCase().includes(term) ||
          opp.organiser.toLowerCase().includes(term) ||
          opp.institution.toLowerCase().includes(term)
        );
      })
      .slice(0, 5);

    return { matchingCategories, matchingOpportunities };
  }, [q, allCategoryNames, categoryCounts, allCatalog, includeClosed]);

  // Recently viewed resolved cleanly against allCatalog
  const recentlyViewedOpportunities = useMemo(() => {
    if (recentlyViewedIds.length === 0 || allCatalog.length === 0) return [];
    const byId = new Map(allCatalog.map((item) => [item.id, item]));
    return recentlyViewedIds
      .map((id) => byId.get(id))
      .filter((item): item is Opportunity => Boolean(item))
      .slice(0, 6);
  }, [recentlyViewedIds, allCatalog]);

  const applyFilterChange = <T,>(setter: (val: T) => void, value: T) => {
    setter(value);
    setPage(1);
  };

  const resetFilters = () => {
    setQ('');
    setDebouncedQ('');
    setCategory('All');
    setInstitution('All');
    setInstitutionType('All');
    setLocationFilter('');
    setDebouncedLocation('');
    setLocationGroup('All');
    setMode('All');
    setAcademicLevel('All');
    setEligibilityFilter('All');
    setDeadlineWindow('all');
    setFundingType('All');
    setExperienceLevel('All');
    setIncludeClosed(false);
    setSort('closing_soon');
    setPage(1);
  };

  // Active removable filter chips
  const activeFilterChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    if (debouncedQ.trim()) {
      chips.push({
        key: 'q',
        label: `Search: "${debouncedQ.trim()}"`,
        onRemove: () => {
          setQ('');
          setDebouncedQ('');
          setPage(1);
        },
      });
    }
    if (category !== 'All') {
      chips.push({
        key: 'category',
        label: `Category: ${category}`,
        onRemove: () => applyFilterChange(setCategory, 'All'),
      });
    }
    if (locationGroup !== 'All') {
      chips.push({
        key: 'locationGroup',
        label: `Region/Mode: ${locationGroup}`,
        onRemove: () => applyFilterChange(setLocationGroup, 'All'),
      });
    }
    if (mode !== 'All') {
      chips.push({
        key: 'mode',
        label: `Delivery: ${mode}`,
        onRemove: () => applyFilterChange(setMode, 'All'),
      });
    }
    if (debouncedLocation.trim()) {
      chips.push({
        key: 'location',
        label: `City: ${debouncedLocation.trim()}`,
        onRemove: () => {
          setLocationFilter('');
          setDebouncedLocation('');
          setPage(1);
        },
      });
    }
    if (academicLevel !== 'All') {
      chips.push({
        key: 'academicLevel',
        label: `Level: ${academicLevel}`,
        onRemove: () => applyFilterChange(setAcademicLevel, 'All'),
      });
    }
    if (institutionType !== 'All') {
      chips.push({
        key: 'institutionType',
        label: `Host: ${institutionType}`,
        onRemove: () => applyFilterChange(setInstitutionType, 'All'),
      });
    }
    if (institution !== 'All') {
      chips.push({
        key: 'institution',
        label: `Institution: ${institution}`,
        onRemove: () => applyFilterChange(setInstitution, 'All'),
      });
    }
    if (eligibilityFilter !== 'All') {
      chips.push({
        key: 'eligibility',
        label: `Eligibility: ${eligibilityFilter}`,
        onRemove: () => applyFilterChange(setEligibilityFilter, 'All'),
      });
    }
    if (deadlineWindow !== 'all') {
      chips.push({
        key: 'deadlineWindow',
        label: `Deadline: ${deadlineWindow.replace('_', ' ')}`,
        onRemove: () => applyFilterChange(setDeadlineWindow, 'all'),
      });
    }
    if (fundingType !== 'All') {
      chips.push({
        key: 'fundingType',
        label: `Funding: ${fundingType}`,
        onRemove: () => applyFilterChange(setFundingType, 'All'),
      });
    }
    if (experienceLevel !== 'All') {
      chips.push({
        key: 'experienceLevel',
        label: `Experience: ${experienceLevel}`,
        onRemove: () => applyFilterChange(setExperienceLevel, 'All'),
      });
    }
    if (includeClosed) {
      chips.push({
        key: 'includeClosed',
        label: 'Including closed',
        onRemove: () => applyFilterChange(setIncludeClosed, false),
      });
    }
    return chips;
  }, [
    debouncedQ,
    category,
    locationGroup,
    mode,
    debouncedLocation,
    academicLevel,
    institutionType,
    institution,
    eligibilityFilter,
    deadlineWindow,
    fundingType,
    experienceLevel,
    includeClosed,
  ]);

  // Only show unpopulated filter options cleanly if currently selected
  const populatedLocationGroups = LOCATION_GROUP_OPTIONS.filter(
    (opt) => (facetCounts.locationGroups[opt] || 0) > 0 || locationGroup === opt
  );
  const populatedAcademicLevels = ACADEMIC_LEVEL_OPTIONS.filter(
    (opt) => (facetCounts.academicLevels[opt] || 0) > 0 || academicLevel === opt
  );
  const populatedInstitutionTypes = INSTITUTION_TYPE_OPTIONS.filter(
    (opt) => (facetCounts.institutionTypes[opt] || 0) > 0 || institutionType === opt
  );
  const populatedEligibility = ELIGIBILITY_OPTIONS.filter(
    (opt) => (facetCounts.eligibilityGroups[opt] || 0) > 0 || eligibilityFilter === opt
  );
  const populatedFunding = FUNDING_OPTIONS.filter(
    (opt) => (facetCounts.fundingTypes[opt] || 0) > 0 || fundingType === opt
  );
  const populatedExperience = EXPERIENCE_OPTIONS.filter(
    (opt) => (facetCounts.experienceLevels[opt] || 0) > 0 || experienceLevel === opt
  );

  const FilterControls = () => (
    <div className="space-y-4">
      {/* A. Category */}
      <div>
        <label
          htmlFor="filter-category"
          className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] mb-1.5"
        >
          Category
        </label>
        <select
          id="filter-category"
          value={category}
          onChange={(e) => applyFilterChange(setCategory, e.target.value)}
          className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#18181B] dark:text-[#F4F6FF]"
        >
          <option value="All">All categories ({totalCategoryPoolCount})</option>
          {allCategoryNames.map((catName) => {
            const count = categoryCounts[catName] || 0;
            return (
              <option key={catName} value={catName}>
                {catName} ({count})
              </option>
            );
          })}
        </select>
      </div>

      {/* B. Location & Delivery */}
      <div className="grid grid-cols-1 gap-3">
        {populatedLocationGroups.length > 0 && (
          <div>
            <label
              htmlFor="filter-location-group"
              className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] mb-1.5"
            >
              Region / Format
            </label>
            <select
              id="filter-location-group"
              value={locationGroup}
              onChange={(e) => applyFilterChange(setLocationGroup, e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#18181B] dark:text-[#F4F6FF]"
            >
              <option value="All">All regions &amp; formats</option>
              {populatedLocationGroups.map((opt) => (
                <option key={opt} value={opt}>
                  {opt} ({facetCounts.locationGroups[opt] || 0})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label
            htmlFor="filter-mode"
            className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] mb-1.5"
          >
            Delivery mode
          </label>
          <select
            id="filter-mode"
            value={mode}
            onChange={(e) => applyFilterChange(setMode, e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#18181B] dark:text-[#F4F6FF]"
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
            htmlFor="filter-location"
            className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] mb-1.5"
          >
            Specific city or location
          </label>
          <input
            id="filter-location"
            type="text"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            placeholder="e.g. Lagos, Ibadan, Remote"
            className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#18181B] dark:text-[#F4F6FF] placeholder:text-[#71717A]"
          />
        </div>
      </div>

      {/* C. Academic Level */}
      {populatedAcademicLevels.length > 0 && (
        <div>
          <label
            htmlFor="filter-academic-level"
            className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] mb-1.5"
          >
            Academic level
          </label>
          <select
            id="filter-academic-level"
            value={academicLevel}
            onChange={(e) => applyFilterChange(setAcademicLevel, e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#18181B] dark:text-[#F4F6FF]"
          >
            <option value="All">Any academic level</option>
            {populatedAcademicLevels.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl} ({facetCounts.academicLevels[lvl] || 0})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* D. Institution Scope & Host */}
      {populatedInstitutionTypes.length > 0 && (
        <div>
          <label
            htmlFor="filter-institution-type"
            className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] mb-1.5"
          >
            Institution scope
          </label>
          <select
            id="filter-institution-type"
            value={institutionType}
            onChange={(e) => applyFilterChange(setInstitutionType, e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#18181B] dark:text-[#F4F6FF]"
          >
            <option value="All">All institution scopes</option>
            {populatedInstitutionTypes.map((it) => (
              <option key={it} value={it}>
                {it} ({facetCounts.institutionTypes[it] || 0})
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label
          htmlFor="filter-institution"
          className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] mb-1.5"
        >
          Specific university / host
        </label>
        <select
          id="filter-institution"
          value={institution}
          onChange={(e) => applyFilterChange(setInstitution, e.target.value)}
          className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#18181B] dark:text-[#F4F6FF]"
        >
          {uniqueInstitutions.map((inst) => (
            <option key={inst} value={inst}>
              {inst === 'All' ? 'All institutions' : inst}
            </option>
          ))}
        </select>
      </div>

      {/* E. Eligibility */}
      {populatedEligibility.length > 0 && (
        <div>
          <label
            htmlFor="filter-eligibility"
            className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] mb-1.5"
          >
            Stated eligibility
          </label>
          <select
            id="filter-eligibility"
            value={eligibilityFilter}
            onChange={(e) => applyFilterChange(setEligibilityFilter, e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#18181B] dark:text-[#F4F6FF]"
          >
            <option value="All">All stated conditions</option>
            {populatedEligibility.map((eg) => (
              <option key={eg} value={eg}>
                {eg} ({facetCounts.eligibilityGroups[eg] || 0})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* F. Deadline */}
      <div>
        <label
          htmlFor="filter-deadline"
          className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] mb-1.5"
        >
          Deadline timeline
        </label>
        <select
          id="filter-deadline"
          value={deadlineWindow}
          onChange={(e) => applyFilterChange(setDeadlineWindow, e.target.value)}
          className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#18181B] dark:text-[#F4F6FF]"
        >
          <option value="all">Any timeline</option>
          <option value="open">Currently open</option>
          <option value="today">Closing today</option>
          <option value="week">Closing this week (7 days)</option>
          <option value="two_weeks">Closing within 14 days</option>
          <option value="month">Closing this month (30 days)</option>
          <option value="upcoming">Upcoming (opening soon)</option>
          <option value="rolling">Rolling / no fixed deadline</option>
        </select>
      </div>

      {/* G. Funding & Experience */}
      {populatedFunding.length > 0 && (
        <div>
          <label
            htmlFor="filter-funding"
            className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] mb-1.5"
          >
            Funding &amp; compensation
          </label>
          <select
            id="filter-funding"
            value={fundingType}
            onChange={(e) => applyFilterChange(setFundingType, e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#18181B] dark:text-[#F4F6FF]"
          >
            <option value="All">Any funding status</option>
            {populatedFunding.map((fn) => (
              <option key={fn} value={fn}>
                {fn} ({facetCounts.fundingTypes[fn] || 0})
              </option>
            ))}
          </select>
        </div>
      )}

      {populatedExperience.length > 0 && (
        <div>
          <label
            htmlFor="filter-experience"
            className="block text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] mb-1.5"
          >
            Experience level
          </label>
          <select
            id="filter-experience"
            value={experienceLevel}
            onChange={(e) => applyFilterChange(setExperienceLevel, e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#18181B] dark:text-[#F4F6FF]"
          >
            <option value="All">Any experience level</option>
            {populatedExperience.map((ex) => (
              <option key={ex} value={ex}>
                {ex} ({facetCounts.experienceLevels[ex] || 0})
              </option>
            ))}
          </select>
        </div>
      )}

      <label className="flex items-center gap-2.5 text-xs sm:text-sm text-[#18181B] dark:text-[#F4F6FF] cursor-pointer py-1">
        <input
          type="checkbox"
          checked={includeClosed}
          onChange={(e) => applyFilterChange(setIncludeClosed, e.target.checked)}
          className="w-4 h-4 rounded accent-[#0F766E]"
        />
        <span>Include closed &amp; expired listings</span>
      </label>

      {activeFilterChips.length > 0 && (
        <button
          type="button"
          onClick={resetFilters}
          className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:bg-[#F0FDFA] dark:hover:bg-[#1A1E36] inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Clear all filters</span>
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
      <PageHeroBanner
        imageSrc={heroCorridorImg}
        imageAlt="University academic corridor"
        eyebrow="Opportunity Directory"
        title="Discover opportunities tailored to your path"
        subtitle="Explore verified scholarships, internships, fellowships, hackathons, grants, and programmes—filtered clearly by stated eligibility, location, funding, and timeline."
        compact
        rightSlot={
          <div className="rounded-2xl border border-[#FFFFFF]/20 bg-[#0B221B]/75 backdrop-blur-md px-5 py-3.5 text-left sm:text-right">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5EEAD4]">
              Active Catalog
            </p>
            <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-[#FFFFFF]">
              {loading ? '...' : `${total} matching`}
            </p>
            <p className="text-xs text-[#CBD5E1]">
              {allCategoryNames.length} structured categories
            </p>
          </div>
        }
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Search Bar with Instant Suggestions + Sort + View Controls */}
        <ScrollReveal>
          <div className="flex flex-wrap items-center gap-2.5">
            <div ref={searchContainerRef} className="relative flex-1 min-w-[240px]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setDebouncedQ(q);
                  setPage(1);
                  if (q.trim().length >= 2) recordRecentSearch(q);
                  setSearchFocused(false);
                }}
              >
                <Search
                  className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="explore-search" className="sr-only">
                  Search opportunities
                </label>
                <input
                  id="explore-search"
                  type="text"
                  value={q}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setQ(nextVal);
                    if (nextVal.trim() && sort === 'closing_soon') {
                      setSort('relevance');
                    }
                  }}
                  placeholder="Search title, organiser, skills, eligibility, category..."
                  className="w-full min-h-[46px] pl-10 pr-10 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-sm text-[#18181B] dark:text-[#F4F6FF] placeholder:text-[#71717A] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40"
                />
                {q && (
                  <button
                    type="button"
                    onClick={() => {
                      setQ('');
                      setDebouncedQ('');
                      setPage(1);
                    }}
                    aria-label="Clear search query"
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#71717A] hover:text-[#18181B] dark:hover:text-[#FFFFFF]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </form>

              {/* Live Search Suggestions Dropdown */}
              <AnimatePresence>
                {searchFocused &&
                  (recentSearches.length > 0 ||
                    searchSuggestions.matchingCategories.length > 0 ||
                    searchSuggestions.matchingOpportunities.length > 0) && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.16 }}
                      className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] shadow-xl p-3 space-y-3"
                    >
                      {!q.trim() && recentSearches.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between px-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8] flex items-center gap-1.5">
                              <History className="w-3 h-3" />
                              Recent searches
                            </span>
                            <button
                              type="button"
                              onClick={clearRecentSearches}
                              className="text-[11px] font-medium text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                            >
                              Clear
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5 px-1">
                            {recentSearches.map((term) => (
                              <span
                                key={term}
                                className="inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#111424] text-xs text-[#18181B] dark:text-[#E2E8F0]"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setQ(term);
                                    setDebouncedQ(term);
                                    setSort('relevance');
                                    setPage(1);
                                    setSearchFocused(false);
                                  }}
                                  className="px-2.5 py-1 hover:text-[#0F766E] dark:hover:text-[#5EEAD4]"
                                >
                                  {term}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeRecentSearch(term)}
                                  aria-label={`Remove ${term}`}
                                  className="pr-2 py-1 text-[#71717A] hover:text-[#DC2626]"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {searchSuggestions.matchingCategories.length > 0 && (
                        <div className="space-y-1">
                          <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8] flex items-center gap-1.5">
                            <Tag className="w-3 h-3" />
                            {q.trim() ? 'Matching categories' : 'Active categories'}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                            {searchSuggestions.matchingCategories.map((catName) => (
                              <button
                                key={catName}
                                type="button"
                                onClick={() => {
                                  applyFilterChange(setCategory, catName);
                                  setSearchFocused(false);
                                }}
                                className="flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-left text-[#18181B] dark:text-[#F4F6FF] hover:bg-[#F0FDFA] dark:hover:bg-[#111424]"
                              >
                                <span className="truncate">{catName}</span>
                                <span className="font-mono text-[11px] text-[#0F766E] dark:text-[#5EEAD4] ml-2">
                                  {categoryCounts[catName] || 0}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {searchSuggestions.matchingOpportunities.length > 0 && (
                        <div className="space-y-1 pt-1 border-t border-[#E2E8F0] dark:border-[#2E325C]">
                          <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#94A3B8]">
                            Matching opportunities
                          </p>
                          {searchSuggestions.matchingOpportunities.map((item) => (
                            <Link
                              key={item.id}
                              to={`/opportunities/${item.slug}`}
                              state={{ from: currentExploreUrl }}
                              onClick={() => setSearchFocused(false)}
                              className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl hover:bg-[#F0FDFA] dark:hover:bg-[#111424]"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F6FF] truncate">
                                  {item.title}
                                </p>
                                <p className="text-[11px] text-[#52525B] dark:text-[#94A3B8] truncate">
                                  {item.organiser} · {item.category}
                                </p>
                              </div>
                              <span className="text-[11px] font-semibold text-[#0F766E] dark:text-[#5EEAD4] shrink-0">
                                View
                              </span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="lg:hidden min-h-[46px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-xs sm:text-sm font-semibold text-[#18181B] dark:text-[#F4F6FF] inline-flex items-center gap-2"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
              <span>
                Filters
                {activeFilterChips.length > 0 ? ` (${activeFilterChips.length})` : ''}
              </span>
            </button>

            <div className="flex items-center gap-2">
              <label htmlFor="explore-sort" className="sr-only">
                Sort opportunities
              </label>
              <select
                id="explore-sort"
                value={sort}
                onChange={(e) => applyFilterChange(setSort, e.target.value)}
                className="min-h-[46px] rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] px-3 text-xs sm:text-sm font-medium text-[#18181B] dark:text-[#F4F6FF]"
              >
                <option value="closing_soon">Sort: Deadline approaching</option>
                <option value="relevance">Sort: Most relevant</option>
                <option value="recently_added">Sort: Recently added</option>
                <option value="newest">Sort: Newest published</option>
                <option value="deadline_furthest">Sort: Deadline furthest away</option>
                <option value="alphabetical">Sort: Alphabetical (A–Z)</option>
              </select>

              <div className="hidden sm:inline-flex rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                  className={`min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[#0F766E] text-[#FFFFFF]'
                      : 'text-[#52525B] dark:text-[#B9BFE3]'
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
                      ? 'bg-[#0F766E] text-[#FFFFFF]'
                      : 'text-[#52525B] dark:text-[#B9BFE3]'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </ScrollReveal>

        {/* Horizontal 20-Category Explorer Strip */}
        <div
          role="region"
          aria-label="Opportunity categories"
          className="flex items-center gap-2 overflow-x-auto pb-2 -mx-1 px-1"
        >
          <button
            type="button"
            onClick={() => applyFilterChange(setCategory, 'All')}
            className={`shrink-0 min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
              category === 'All'
                ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#18181B] dark:text-[#E2E8F0] hover:border-[#0F766E]/60'
            }`}
          >
            All ({totalCategoryPoolCount})
          </button>

          {allCategoryNames.map((catName) => {
            const Icon = getCategoryIcon(catName);
            const active = category === catName;
            const count = categoryCounts[catName] || 0;
            return (
              <button
                key={catName}
                type="button"
                onClick={() => applyFilterChange(setCategory, catName)}
                className={`shrink-0 min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'border-[#0F766E] bg-[#0F766E] text-[#FFFFFF]'
                    : 'border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] text-[#18181B] dark:text-[#E2E8F0] hover:border-[#0F766E]/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{catName}</span>
                <span
                  className={`font-mono text-[11px] ${
                    active ? 'text-[#CCFBF1]' : 'text-[#71717A] dark:text-[#94A3B8]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Filter Chips Bar */}
        {activeFilterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36]/70 px-4 py-3">
            <span className="text-xs font-semibold text-[#52525B] dark:text-[#B9BFE3] mr-1">
              Active filters:
            </span>
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onRemove}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFFFFF] dark:bg-[#111424] border border-[#E2E8F0] dark:border-[#2E325C] text-xs font-medium text-[#18181B] dark:text-[#E2E8F0] hover:border-[#DC2626]/60 hover:text-[#DC2626] transition-colors"
              >
                <span>{chip.label}</span>
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
            >
              Reset all
            </button>
          </div>
        )}

        {/* Main 12-Col Layout: Sidebar + Results */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="hidden lg:block lg:col-span-3 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-5 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E2E8F0] dark:border-[#2E325C]">
              <h2 className="font-display text-sm font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                Filter directory
              </h2>
              {activeFilterChips.length > 0 && (
                <span className="text-xs font-mono text-[#0F766E] dark:text-[#5EEAD4]">
                  {activeFilterChips.length} active
                </span>
              )}
            </div>
            <FilterControls />
          </aside>

          <div className="lg:col-span-9 space-y-6">
            <div className="flex items-center justify-between text-xs text-[#52525B] dark:text-[#94A3B8]">
              <p className="font-mono tabular-nums">
                {loading
                  ? 'Searching opportunities...'
                  : `Showing ${opportunities.length} of ${total} matching opportunities`}
              </p>
              {category !== 'All' && (
                <button
                  type="button"
                  onClick={() => applyFilterChange(setCategory, 'All')}
                  className="font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                >
                  Show all categories
                </button>
              )}
            </div>

            {fetchError ? (
              <div
                role="alert"
                className="rounded-2xl border border-[#DC2626]/30 bg-[#FEF2F2] dark:bg-[#2A151B] p-8 text-center space-y-3"
              >
                <AlertCircle className="w-8 h-8 text-[#DC2626] mx-auto" />
                <h3 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#FFFFFF]">
                  Could not load opportunities
                </h3>
                <p className="text-sm text-[#52525B] dark:text-[#CBD5E1] max-w-md mx-auto">
                  {fetchError}
                </p>
                <button
                  type="button"
                  onClick={() => setReloadNonce((n) => n + 1)}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Try again</span>
                </button>
              </div>
            ) : loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((idx) => (
                  <div
                    key={idx}
                    className="h-80 rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36]/60 animate-pulse"
                  />
                ))}
              </div>
            ) : opportunities.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#F8FAFC] dark:bg-[#1A1E36] p-10 text-center space-y-4">
                <h3 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                  No opportunities matched your search
                </h3>
                <p className="text-sm text-[#52525B] dark:text-[#B9BFE3] max-w-md mx-auto">
                  Try another keyword, explore a different category, adjust your filters, or include closed listings to inspect past editions.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Clear filters &amp; search</span>
                  </button>
                  {!includeClosed && (
                    <button
                      type="button"
                      onClick={() => applyFilterChange(setIncludeClosed, true)}
                      className="min-h-[44px] px-5 rounded-xl border border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-sm font-semibold text-[#18181B] dark:text-[#FFFFFF]"
                    >
                      Include closed listings
                    </button>
                  )}
                </div>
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
                    fromUrl={currentExploreUrl}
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
                    fromUrl={currentExploreUrl}
                  />
                ))}
              </div>
            )}

            {/* Pagination Load More */}
            {hasMore && !loading && !fetchError && (
              <div className="flex flex-col items-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => setPage((p) => p + 1)}
                  className="min-h-[46px] px-6 rounded-xl border border-[#0F766E] text-[#0F766E] dark:border-[#5EEAD4] dark:text-[#5EEAD4] hover:bg-[#0F766E] hover:text-[#FFFFFF] dark:hover:bg-[#5EEAD4] dark:hover:text-[#111424] text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
                >
                  {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {loadingMore
                      ? 'Loading more opportunities...'
                      : `Load more opportunities (${total - opportunities.length} remaining)`}
                  </span>
                </button>
              </div>
            )}

            {/* Recently Viewed Opportunities Section */}
            {recentlyViewedOpportunities.length > 0 && (
              <ScrollReveal className="pt-6 border-t border-[#E2E8F0] dark:border-[#2E325C] space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                    <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                      Recently viewed
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={clearRecentlyViewed}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52525B] dark:text-[#94A3B8] hover:text-[#DC2626] transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear history</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {recentlyViewedOpportunities.slice(0, 3).map((opp) => (
                    <OpportunityCard
                      key={`recent-${opp.id}`}
                      opportunity={opp}
                      isSaved={savedIds.includes(opp.id)}
                      onToggleSave={toggleSavedId}
                      compact
                      fromUrl={currentExploreUrl}
                    />
                  ))}
                </div>
              </ScrollReveal>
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
              className="absolute inset-0 bg-[#111424]/70 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              role="dialog"
              aria-modal="true"
              aria-label="Filter opportunities"
              className="absolute bottom-0 left-0 right-0 max-h-[85vh] overflow-y-auto rounded-t-3xl border-t border-[#E2E8F0] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#1A1E36] p-6 pb-8 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#E2E8F0] dark:border-[#2E325C]">
                <h2 className="font-display text-lg font-semibold text-[#18181B] dark:text-[#F4F6FF]">
                  Filter opportunities
                </h2>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  aria-label="Close filters"
                  className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#52525B] dark:text-[#B9BFE3]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <FilterControls />
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="mt-6 w-full min-h-[46px] rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold"
              >
                Show {total} opportunities
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AppShell>
  );
};
