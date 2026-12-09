import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ChevronDown,
  Clock,
  History,
  LayoutGrid,
  List,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AppShell } from '../components/AppShell.tsx';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import {
  fetchCategories,
  fetchOpportunities,
  fetchOpportunitiesPaginated,
  type OpportunityFacetCounts,
} from '../lib/api.ts';
import { deriveInAppUpdates } from '../lib/updates.ts';
import { INITIAL_CATEGORIES } from '../server/seedData.ts';
import {
  CATEGORY_PILLARS,
  DEFAULT_OPPORTUNITY_CATEGORIES,
  PARTICIPATION_MODES,
  findCategoryPillar,
  normalizeOpportunityCategory,
  type CategoryEntry,
  type Opportunity,
} from '../shared/types.ts';

const PAGE_LIMIT = 10;

const FEATURED_TRACKS = [
  'Scholarships',
  'Hackathons',
  'Events',
];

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

const SCHOLARSHIP_CATEGORIES = new Set(['Scholarships', 'Grants', 'Study Abroad Opportunities', 'Exchange Programmes']);
const CAREER_CATEGORIES = new Set([
  'Fellowships',
  'Internships',
  'Graduate Trainee Programmes',
  'Research Opportunities',
  'Mentorship Programmes',
]);
const EVENT_CHALLENGE_CATEGORIES = new Set([
  'Hackathons',
  'Competitions',
  'Bootcamps',
  'Training Programmes',
  'Workshops',
  'Conferences',
  'Student Events',
  'Entrepreneurship Programmes',
  'Accelerator Programmes',
  'Volunteering',
  'Leadership Programmes',
  'Awards',
]);

export const ExplorerPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { pillarSlug } = useParams<{ pillarSlug?: string }>();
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
  const initialPillar = pillarSlug || searchParams.get('pillar') || 'all';
  const initialTag = searchParams.get('tag') || '';
  const initialTimeframe = searchParams.get('timeframe') || 'all';

  const [q, setQ] = useState(initialQ);
  const [debouncedQ, setDebouncedQ] = useState(initialQ);
  const [searchFocused, setSearchFocused] = useState(false);

  const [pillar, setPillar] = useState(() => {
    const resolved = findCategoryPillar(initialPillar);
    return resolved ? resolved.slug : 'all';
  });
  const [tagFilter, setTagFilter] = useState(initialTag);
  const [timeframe, setTimeframe] = useState(initialTimeframe);

  const [category, setCategory] = useState(() => {
    const raw = (searchParams.get('category') || 'All').trim();
    if (raw === 'All') return 'All';
    if (raw.toLowerCase() === 'events') return 'Events';
    return normalizeOpportunityCategory(raw);
  });
  const [institution, setInstitution] = useState(searchParams.get('institution') || 'All');
  const [institutionType, setInstitutionType] = useState(searchParams.get('institutionType') || 'All');
  const [locationFilter, setLocationFilter] = useState(initialLocation);
  const [debouncedLocation, setDebouncedLocation] = useState(initialLocation);
  const [locationGroup, setLocationGroup] = useState(searchParams.get('locationGroup') || 'All');
  const [mode, setMode] = useState(searchParams.get('mode') || 'All');
  const [academicLevel, setAcademicLevel] = useState(searchParams.get('academicLevel') || 'All');
  const [eligibilityFilter, setEligibilityFilter] = useState(
    searchParams.get('eligibilityFilter') || 'All'
  );
  const [deadlineWindow, setDeadlineWindow] = useState(searchParams.get('deadlineWindow') || 'all');
  const [fundingType, setFundingType] = useState(searchParams.get('fundingType') || 'All');
  const [experienceLevel, setExperienceLevel] = useState(searchParams.get('experienceLevel') || 'All');
  const [includeClosed, setIncludeClosed] = useState(searchParams.get('includeClosed') === 'true');
  const [sort, setSort] = useState(
    searchParams.get('sort') || (initialQ ? 'relevance' : 'closing_soon')
  );
  const [viewMode, setViewMode] = useState<'curated' | 'grid' | 'row'>('curated');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [allCategoriesMenuOpen, setAllCategoriesMenuOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [pillarCounts, setPillarCounts] = useState<Record<string, number>>({});
  const [facetCounts, setFacetCounts] = useState<OpportunityFacetCounts>(EMPTY_FACETS);

  const [categories, setCategories] = useState<CategoryEntry[]>(INITIAL_CATEGORIES);
  const [allCatalog, setAllCatalog] = useState<Opportunity[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const categoryMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const resolved = findCategoryPillar(pillarSlug || searchParams.get('pillar'));
    const nextSlug = resolved ? resolved.slug : 'all';
    if (pillarSlug && resolved && pillar !== resolved.slug) {
      setPillar(resolved.slug);
      setCategory('All');
      setPage(1);
    } else if (!pillarSlug && !searchParams.get('pillar') && pillar !== 'all' && nextSlug === 'all') {
      setPillar('all');
    }
  }, [pillarSlug]);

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

  useEffect(() => {
    const trimmed = debouncedQ.trim();
    if (trimmed.length >= 2) {
      recordRecentSearch(trimmed);
    }
  }, [debouncedQ, recordRecentSearch]);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (categoryMenuRef.current && !categoryMenuRef.current.contains(e.target as Node)) {
        setAllCategoriesMenuOpen(false);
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

  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedQ.trim()) next.set('q', debouncedQ.trim());
    if (!pillarSlug && pillar !== 'all') next.set('pillar', pillar);
    if (tagFilter.trim()) next.set('tag', tagFilter.trim());
    if (timeframe !== 'all') next.set('timeframe', timeframe);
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
        qs ? `${location.pathname}?${qs}` : location.pathname
      );
    } catch {
      // Ignore storage errors cleanly
    }
  }, [
    debouncedQ,
    pillar,
    pillarSlug,
    tagFilter,
    timeframe,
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
    location.pathname,
    setSearchParams,
  ]);

  const currentExploreUrl = `${location.pathname}${location.search}`;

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
        pillar: pillar !== 'all' ? pillar : undefined,
        tag: tagFilter.trim() || undefined,
        timeframe: timeframe !== 'all' ? timeframe : undefined,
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
        if (res.pillarCounts) setPillarCounts(res.pillarCounts);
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
    pillar,
    tagFilter,
    timeframe,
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

  const searchSuggestions = useMemo(() => {
    const term = q.trim().toLowerCase();
    const populatedCategories = allCategoryNames.filter((name) => (categoryCounts[name] || 0) > 0);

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

  const recentlyViewedOpportunities = useMemo(() => {
    if (recentlyViewedIds.length === 0 || allCatalog.length === 0) return [];
    const byId = new Map(allCatalog.map((item) => [item.id, item]));
    return recentlyViewedIds
      .map((id) => byId.get(id))
      .filter((item): item is Opportunity => Boolean(item))
      .slice(0, 4);
  }, [recentlyViewedIds, allCatalog]);

  const applyFilterChange = <T,>(setter: (val: T) => void, value: T) => {
    setter(value);
    setPage(1);
  };

  const activePillar = useMemo(
    () => (pillar !== 'all' ? findCategoryPillar(pillar) : null),
    [pillar]
  );

  const selectPillar = (nextSlug: string) => {
    setPillar(nextSlug);
    setCategory('All');
    setPage(1);
    if (pillarSlug) {
      navigate(nextSlug === 'all' ? '/opportunities' : `/opportunities/category/${nextSlug}`);
    }
  };

  const resetFilters = () => {
    setQ('');
    setDebouncedQ('');
    setPillar('all');
    setTagFilter('');
    setTimeframe('all');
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
    if (pillarSlug) {
      navigate('/opportunities');
    }
  };

  const activeFilterChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    if (activePillar) {
      chips.push({
        key: 'pillar',
        label: `${activePillar.code} · ${activePillar.shortTitle}`,
        onRemove: () => selectPillar('all'),
      });
    }
    if (tagFilter.trim()) {
      chips.push({
        key: 'tag',
        label: `#${tagFilter.trim()}`,
        onRemove: () => applyFilterChange(setTagFilter, ''),
      });
    }
    if (timeframe !== 'all') {
      chips.push({
        key: 'timeframe',
        label: `Window: ${timeframe}`,
        onRemove: () => applyFilterChange(setTimeframe, 'all'),
      });
    }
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
        label: category,
        onRemove: () => applyFilterChange(setCategory, 'All'),
      });
    }
    if (locationGroup !== 'All') {
      chips.push({
        key: 'locationGroup',
        label: locationGroup,
        onRemove: () => applyFilterChange(setLocationGroup, 'All'),
      });
    }
    if (mode !== 'All') {
      chips.push({
        key: 'mode',
        label: mode,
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
        label: academicLevel,
        onRemove: () => applyFilterChange(setAcademicLevel, 'All'),
      });
    }
    if (institutionType !== 'All') {
      chips.push({
        key: 'institutionType',
        label: institutionType,
        onRemove: () => applyFilterChange(setInstitutionType, 'All'),
      });
    }
    if (institution !== 'All') {
      chips.push({
        key: 'institution',
        label: institution,
        onRemove: () => applyFilterChange(setInstitution, 'All'),
      });
    }
    if (eligibilityFilter !== 'All') {
      chips.push({
        key: 'eligibility',
        label: eligibilityFilter,
        onRemove: () => applyFilterChange(setEligibilityFilter, 'All'),
      });
    }
    if (deadlineWindow !== 'all') {
      chips.push({
        key: 'deadlineWindow',
        label: `Timeline: ${deadlineWindow.replace('_', ' ')}`,
        onRemove: () => applyFilterChange(setDeadlineWindow, 'all'),
      });
    }
    if (fundingType !== 'All') {
      chips.push({
        key: 'fundingType',
        label: fundingType,
        onRemove: () => applyFilterChange(setFundingType, 'All'),
      });
    }
    if (experienceLevel !== 'All') {
      chips.push({
        key: 'experienceLevel',
        label: experienceLevel,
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
    activePillar,
    tagFilter,
    timeframe,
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

  // Curated Sections built cleanly from open catalog when no filters/search narrow the list
  const showCuratedSections =
    viewMode === 'curated' && activeFilterChips.length === 0 && sort === 'closing_soon';

  const curatedEdition = useMemo(() => {
    const open = allCatalog.filter((o) => o.status === 'published');
    const now = Date.now();
    const sortedByDeadline = [...open].sort((a, b) => {
      const aT = a.deadline_at ? Date.parse(a.deadline_at) : Number.MAX_SAFE_INTEGER;
      const bT = b.deadline_at ? Date.parse(b.deadline_at) : Number.MAX_SAFE_INTEGER;
      return aT - bT;
    });

    const spotlight =
      sortedByDeadline.find((o) => o.featured && (!o.deadline_at || Date.parse(o.deadline_at) > now)) ||
      sortedByDeadline[0] ||
      opportunities[0] ||
      null;

    const remainingAfterSpotlight = spotlight
      ? sortedByDeadline.filter((o) => o.id !== spotlight.id)
      : sortedByDeadline;

    const fortnightMs = now + 14 * 24 * 60 * 60 * 1000;
    const urgentDeadlines = remainingAfterSpotlight
      .filter((o) => o.deadline_at && Date.parse(o.deadline_at) <= fortnightMs && Date.parse(o.deadline_at) > now)
      .slice(0, 4);

    const urgentIds = new Set(urgentDeadlines.map((o) => o.id));
    const afterUrgent = remainingAfterSpotlight.filter((o) => !urgentIds.has(o.id));

    const scholarshipsAndGrants = afterUrgent
      .filter((o) => SCHOLARSHIP_CATEGORIES.has(normalizeOpportunityCategory(o.category)))
      .slice(0, 4);

    const careerAndFellowships = afterUrgent
      .filter((o) => CAREER_CATEGORIES.has(normalizeOpportunityCategory(o.category)))
      .slice(0, 4);

    const usedIds = new Set([
      ...(spotlight ? [spotlight.id] : []),
      ...urgentDeadlines.map((o) => o.id),
      ...scholarshipsAndGrants.map((o) => o.id),
      ...careerAndFellowships.map((o) => o.id),
    ]);

    const challengesAndCommunity = afterUrgent
      .filter(
        (o) =>
          !usedIds.has(o.id) &&
          (EVENT_CHALLENGE_CATEGORIES.has(normalizeOpportunityCategory(o.category)) || true)
      );

    return {
      spotlight,
      urgentDeadlines,
      scholarshipsAndGrants,
      careerAndFellowships,
      challengesAndCommunity,
    };
  }, [allCatalog, opportunities]);

  const FilterControlsGrid = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
      <div>
        <label htmlFor="filter-pillar" className="block text-xs font-semibold text-[#1C1917] dark:text-[#F4F6FF] mb-1.5">
          Category pillar
        </label>
        <select
          id="filter-pillar"
          value={pillar}
          onChange={(e) => selectPillar(e.target.value)}
          className="w-full min-h-[42px] rounded-xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F6FF]"
        >
          <option value="all">All {CATEGORY_PILLARS.length} pillars</option>
          {CATEGORY_PILLARS.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.shortTitle}
              {pillarCounts[p.slug] !== undefined ? ` (${pillarCounts[p.slug]})` : ''}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-mode" className="block text-xs font-semibold text-[#1C1917] dark:text-[#F4F6FF] mb-1.5">
          Delivery mode
        </label>
        <select
          id="filter-mode"
          value={mode}
          onChange={(e) => applyFilterChange(setMode, e.target.value)}
          className="w-full min-h-[42px] rounded-xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F6FF]"
        >
          <option value="All">All delivery modes</option>
          {PARTICIPATION_MODES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {populatedLocationGroups.length > 0 && (
        <div>
          <label htmlFor="filter-location-group" className="block text-xs font-semibold text-[#1C1917] dark:text-[#F4F6FF] mb-1.5">
            Region / Format
          </label>
          <select
            id="filter-location-group"
            value={locationGroup}
            onChange={(e) => applyFilterChange(setLocationGroup, e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F6FF]"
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
        <label htmlFor="filter-location" className="block text-xs font-semibold text-[#1C1917] dark:text-[#F4F6FF] mb-1.5">
          City or country
        </label>
        <input
          id="filter-location"
          type="text"
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          placeholder="e.g. Lagos, Abuja, Remote"
          className="w-full min-h-[42px] rounded-xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F6FF] placeholder:text-[#78716C]"
        />
      </div>

      {populatedAcademicLevels.length > 0 && (
        <div>
          <label htmlFor="filter-academic-level" className="block text-xs font-semibold text-[#1C1917] dark:text-[#F4F6FF] mb-1.5">
            Academic level
          </label>
          <select
            id="filter-academic-level"
            value={academicLevel}
            onChange={(e) => applyFilterChange(setAcademicLevel, e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F6FF]"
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

      {populatedFunding.length > 0 && (
        <div>
          <label htmlFor="filter-funding" className="block text-xs font-semibold text-[#1C1917] dark:text-[#F4F6FF] mb-1.5">
            Funding &amp; benefits
          </label>
          <select
            id="filter-funding"
            value={fundingType}
            onChange={(e) => applyFilterChange(setFundingType, e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F6FF]"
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

      <div>
        <label htmlFor="filter-deadline" className="block text-xs font-semibold text-[#1C1917] dark:text-[#F4F6FF] mb-1.5">
          Deadline timeline
        </label>
        <select
          id="filter-deadline"
          value={deadlineWindow}
          onChange={(e) => applyFilterChange(setDeadlineWindow, e.target.value)}
          className="w-full min-h-[42px] rounded-xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F6FF]"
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

      {populatedEligibility.length > 0 && (
        <div>
          <label htmlFor="filter-eligibility" className="block text-xs font-semibold text-[#1C1917] dark:text-[#F4F6FF] mb-1.5">
            Stated eligibility
          </label>
          <select
            id="filter-eligibility"
            value={eligibilityFilter}
            onChange={(e) => applyFilterChange(setEligibilityFilter, e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F6FF]"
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

      {populatedInstitutionTypes.length > 0 && (
        <div>
          <label htmlFor="filter-institution-type" className="block text-xs font-semibold text-[#1C1917] dark:text-[#F4F6FF] mb-1.5">
            Institution scope
          </label>
          <select
            id="filter-institution-type"
            value={institutionType}
            onChange={(e) => applyFilterChange(setInstitutionType, e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F6FF]"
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
        <label htmlFor="filter-institution" className="block text-xs font-semibold text-[#1C1917] dark:text-[#F4F6FF] mb-1.5">
          Specific institution / host
        </label>
        <select
          id="filter-institution"
          value={institution}
          onChange={(e) => applyFilterChange(setInstitution, e.target.value)}
          className="w-full min-h-[42px] rounded-xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F6FF]"
        >
          {uniqueInstitutions.map((inst) => (
            <option key={inst} value={inst}>
              {inst === 'All' ? 'All institutions' : inst}
            </option>
          ))}
        </select>
      </div>

      {populatedExperience.length > 0 && (
        <div>
          <label htmlFor="filter-experience" className="block text-xs font-semibold text-[#1C1917] dark:text-[#F4F6FF] mb-1.5">
            Experience level
          </label>
          <select
            id="filter-experience"
            value={experienceLevel}
            onChange={(e) => applyFilterChange(setExperienceLevel, e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F6FF]"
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

      <div className="flex items-end pb-1">
        <label className="flex items-center gap-2.5 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F6FF] cursor-pointer">
          <input
            type="checkbox"
            checked={includeClosed}
            onChange={(e) => applyFilterChange(setIncludeClosed, e.target.checked)}
            className="w-4 h-4 rounded accent-[#0F766E]"
          />
          <span>Include closed &amp; archived editions</span>
        </label>
      </div>
    </div>
  );

  return (
    <AppShell
      pageTitle="Explore"
      unreadCount={unreadCount}
      savedCount={savedIds.length}
    >
      {/* Clean Editorial Directory Masthead / Category Landing Header */}
      <section className="bg-[#FBF9F5] dark:bg-[#0E1220] border-b border-[#E5E0D5] dark:border-[#24294A] transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="space-y-3 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E] dark:text-[#5EEAD4]">
              {activePillar ? (
                <>
                  <Link to="/opportunities" onClick={() => selectPillar('all')} className="hover:underline">
                    Opportunity Index
                  </Link>
                  <span aria-hidden="true">·</span>
                  <span>
                    Pillar {activePillar.code} · {activePillar.shortTitle}
                  </span>
                </>
              ) : (
                <span>Verified Opportunity Index</span>
              )}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.08] text-[#1C1917] dark:text-[#FFFFFF] text-balance">
              {activePillar
                ? activePillar.title
                : 'Opportunities organised by path, deadline, and merit.'}
            </h1>
            <p className="text-sm sm:text-base text-[#57534E] dark:text-[#B9BFE3] leading-relaxed max-w-2xl">
              {activePillar
                ? activePillar.description
                : 'Every listing is source-verified against official portals with stated eligibility, transparent funding terms, and West Africa Time deadlines.'}
            </p>
          </div>

          {/* Unified Command Search + Track Selector + Layout Tabs */}
          <div className="mt-7 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
              <div ref={searchContainerRef} className="relative flex-1 min-w-0">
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
                    className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                    placeholder="Search scholarships, fellowships, internships, universities, or cities..."
                    className="w-full min-h-[46px] pl-10 pr-10 rounded-xl border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] text-sm text-[#1C1917] dark:text-[#FFFFFF] placeholder:text-[#78716C] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40"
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
                      className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#78716C] hover:text-[#1C1917] dark:hover:text-[#FFFFFF]"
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
                        className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded-2xl border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] shadow-xl p-3 space-y-3"
                      >
                        {!q.trim() && recentSearches.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between px-2">
                              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#94A3B8] flex items-center gap-1.5">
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
                                  className="inline-flex items-center rounded-lg border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FBF9F5] dark:bg-[#111424] text-xs text-[#1C1917] dark:text-[#E2E8F0]"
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
                                    className="pr-2 py-1 text-[#78716C] hover:text-[#DC2626]"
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
                            <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#94A3B8] flex items-center gap-1.5">
                              <Tag className="w-3 h-3" />
                              {q.trim() ? 'Matching tracks' : 'Popular tracks'}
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
                                  className="flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-left text-[#1C1917] dark:text-[#FFFFFF] hover:bg-[#F0FDFA] dark:hover:bg-[#111424]"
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
                          <div className="space-y-1 pt-1 border-t border-[#E5E0D5] dark:border-[#2E325C]">
                            <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#94A3B8]">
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
                                  <p className="text-xs font-semibold text-[#1C1917] dark:text-[#FFFFFF] truncate">
                                    {item.title}
                                  </p>
                                  <p className="text-[11px] text-[#57534E] dark:text-[#94A3B8] truncate">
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

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setFiltersOpen((v) => !v)}
                  aria-expanded={filtersOpen}
                  className={`min-h-[46px] px-3.5 sm:px-4 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                    filtersOpen || activeFilterChips.length > 0
                      ? 'border-[#0F766E] bg-[#ECFDF5] dark:bg-[#0D382B] text-[#0F766E] dark:text-[#5EEAD4]'
                      : 'border-[#D6CEBE] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] text-[#1C1917] dark:text-[#FFFFFF] hover:border-[#0F766E]'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4 shrink-0" />
                  <span>
                    Refine{activeFilterChips.length > 0 ? ` (${activeFilterChips.length})` : ''}
                  </span>
                </button>

                <label htmlFor="explore-sort" className="sr-only">
                  Sort opportunities
                </label>
                <select
                  id="explore-sort"
                  value={sort}
                  onChange={(e) => applyFilterChange(setSort, e.target.value)}
                  className="min-h-[46px] rounded-xl border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] px-3 text-xs sm:text-sm font-medium text-[#1C1917] dark:text-[#FFFFFF] shrink-0"
                >
                  <option value="closing_soon">Sort: Closing soonest</option>
                  <option value="relevance">Sort: Most relevant</option>
                  <option value="recently_added">Sort: Recently added</option>
                  <option value="newest">Sort: Newest verified</option>
                  <option value="deadline_furthest">Sort: Deadline furthest</option>
                  <option value="alphabetical">Sort: Alphabetical (A–Z)</option>
                </select>

                {/* Clean Segmented Layout Switch */}
                <div
                  role="tablist"
                  aria-label="Opportunity layout"
                  className="inline-flex items-center p-1 rounded-xl border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] shrink-0"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'curated'}
                    onClick={() => setViewMode('curated')}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      viewMode === 'curated'
                        ? 'bg-[#0F766E] text-[#FFFFFF]'
                        : 'text-[#57534E] dark:text-[#B9BFE3] hover:text-[#1C1917]'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Curated</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'grid'}
                    onClick={() => setViewMode('grid')}
                    className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      viewMode === 'grid'
                        ? 'bg-[#0F766E] text-[#FFFFFF]'
                        : 'text-[#57534E] dark:text-[#B9BFE3] hover:text-[#1C1917]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Grid</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'row'}
                    onClick={() => setViewMode('row')}
                    className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      viewMode === 'row'
                        ? 'bg-[#0F766E] text-[#FFFFFF]'
                        : 'text-[#57534E] dark:text-[#B9BFE3] hover:text-[#1C1917]'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Index</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Clean Track Tabs + Overflow "All 22 Tracks" Popover (replaces messy 23-button wall) */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => applyFilterChange(setCategory, 'All')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  category === 'All'
                    ? 'bg-[#1C1917] dark:bg-[#0F766E] text-[#FFFFFF]'
                    : 'text-[#57534E] dark:text-[#B9BFE3] hover:text-[#1C1917] dark:hover:text-[#FFFFFF] hover:bg-[#EBE6DF]/60 dark:hover:bg-[#1A1E36]'
                }`}
              >
                All Open ({totalCategoryPoolCount})
              </button>

              {FEATURED_TRACKS.map((track) => {
                const count = categoryCounts[track] || 0;
                const active = category === track;
                return (
                  <button
                    key={track}
                    type="button"
                    onClick={() => applyFilterChange(setCategory, track)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#1C1917] dark:bg-[#0F766E] text-[#FFFFFF] font-semibold'
                        : 'text-[#57534E] dark:text-[#B9BFE3] hover:text-[#1C1917] dark:hover:text-[#FFFFFF] hover:bg-[#EBE6DF]/60 dark:hover:bg-[#1A1E36]'
                    }`}
                  >
                    {track}
                    {count > 0 && (
                      <span className="ml-1.5 font-mono text-[11px] opacity-75 tabular-nums">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}

              <div ref={categoryMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAllCategoriesMenuOpen((o) => !o)}
                  aria-expanded={allCategoriesMenuOpen}
                  className={`min-h-[36px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    category !== 'All' && !FEATURED_TRACKS.includes(category)
                      ? 'border-[#0F766E] bg-[#ECFDF5] dark:bg-[#0D382B] text-[#0F766E] dark:text-[#5EEAD4] font-semibold'
                      : 'border-[#D6CEBE] dark:border-[#2E325C] text-[#57534E] dark:text-[#B9BFE3] hover:border-[#0F766E]'
                  }`}
                >
                  <span>
                    {category !== 'All' && !FEATURED_TRACKS.includes(category)
                      ? category
                      : 'All'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <AnimatePresence>
                  {allCategoriesMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.14 }}
                      className="absolute left-0 sm:right-0 sm:left-auto top-[calc(100%+6px)] z-30 w-72 sm:w-96 max-h-80 overflow-y-auto rounded-2xl border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] shadow-xl p-2 space-y-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          applyFilterChange(setCategory, 'All');
                          setAllCategoriesMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-xs text-left flex items-center justify-between gap-2 transition-colors ${
                          category === 'All'
                            ? 'bg-[#0F766E] text-[#FFFFFF] font-semibold'
                            : 'text-[#1C1917] dark:text-[#FFFFFF] hover:bg-[#F5F2EA] dark:hover:bg-[#1E2340]'
                        }`}
                      >
                        <span>All Open Opportunities</span>
                        <span className="font-mono text-[11px] opacity-75 tabular-nums">
                          {totalCategoryPoolCount}
                        </span>
                      </button>

                      <div className="border-t border-[#E5E0D5] dark:border-[#24294A] pt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1">
                        {allCategoryNames
                          .filter((catName) => !FEATURED_TRACKS.includes(catName))
                          .map((catName) => {
                            const count = categoryCounts[catName] || 0;
                            const active = category === catName;
                            return (
                              <button
                                key={catName}
                                type="button"
                                onClick={() => {
                                  applyFilterChange(setCategory, catName);
                                  setAllCategoriesMenuOpen(false);
                                }}
                                className={`px-3 py-2 rounded-xl text-xs text-left flex items-center justify-between gap-2 transition-colors ${
                                  active
                                    ? 'bg-[#0F766E] text-[#FFFFFF] font-semibold'
                                    : 'text-[#1C1917] dark:text-[#FFFFFF] hover:bg-[#F5F2EA] dark:hover:bg-[#1E2340]'
                                }`}
                              >
                                <span className="truncate">{catName}</span>
                                <span className="font-mono text-[11px] opacity-75 tabular-nums">
                                  {count}
                                </span>
                              </button>
                            );
                          })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Collapsible Multi-Facet Filter Drawer (Desktop inline tray; keeps full width for results) */}
            <AnimatePresence>
              {filtersOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="rounded-2xl border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] p-5 sm:p-6 space-y-5 shadow-xs"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D5] dark:border-[#24294A]">
                    <div>
                      <h2 className="font-display text-sm font-bold text-[#1C1917] dark:text-[#FFFFFF]">
                        Refine Directory Filters
                      </h2>
                      <p className="text-xs text-[#57534E] dark:text-[#94A3B8]">
                        Filter cleanly by delivery mode, eligibility, funding, academic level, and deadline window.
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {activeFilterChips.length > 0 && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                        >
                          Clear all
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setFiltersOpen(false)}
                        aria-label="Close refine filters"
                        className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#57534E] dark:text-[#B9BFE3] hover:bg-[#F5F2EA] dark:hover:bg-[#1E2340]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <FilterControlsGrid />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Active Removable Filter Chips */}
            {activeFilterChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-medium text-[#57534E] dark:text-[#94A3B8]">
                  Active filters:
                </span>
                {activeFilterChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.onRemove}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFFFFF] dark:bg-[#171A30] border border-[#D6CEBE] dark:border-[#2E325C] text-xs font-medium text-[#1C1917] dark:text-[#E2E8F0] hover:border-[#DC2626]/60 hover:text-[#DC2626] transition-colors"
                  >
                    <span>{chip.label}</span>
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline ml-1"
                >
                  Reset
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Main Content Canvas (Full Width, Calm Curated Sections or Filtered Grid / Archival Index) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-14">
        {fetchError ? (
          <div
            role="alert"
            className="rounded-2xl border border-[#DC2626]/30 bg-[#FEF2F2] dark:bg-[#2A151B] p-8 text-center space-y-3"
          >
            <AlertCircle className="w-8 h-8 text-[#DC2626] mx-auto" />
            <h2 className="font-display text-lg font-semibold text-[#1C1917] dark:text-[#FFFFFF]">
              Could not load opportunities
            </h2>
            <p className="text-sm text-[#57534E] dark:text-[#CBD5E1] max-w-md mx-auto">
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-80 rounded-2xl border border-[#E5E0D5] dark:border-[#24294A] bg-[#FBF9F5] dark:bg-[#171A30] animate-pulse"
              />
            ))}
          </div>
        ) : showCuratedSections && allCatalog.length > 0 ? (
          <>
            {/* 01. Priority Spotlight */}
            {curatedEdition.spotlight && (
              <section aria-labelledby="section-spotlight" className="space-y-4">
                <div className="flex items-baseline justify-between border-b border-[#E5E0D5] dark:border-[#24294A] pb-3">
                  <div>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#0F766E] dark:text-[#5EEAD4]">
                      01 · Priority Spotlight
                    </p>
                    <h2 id="section-spotlight" className="font-display text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-[#FFFFFF]">
                      Featured deadline this week
                    </h2>
                  </div>
                </div>
                <OpportunityCard
                  opportunity={curatedEdition.spotlight}
                  isSaved={savedIds.includes(curatedEdition.spotlight.id)}
                  onToggleSave={toggleSavedId}
                  layout="spotlight"
                  priority
                  fromUrl={currentExploreUrl}
                />
              </section>
            )}

            {/* 02. Closing Soonest Ledger (Clean Hairline Archive List) */}
            {curatedEdition.urgentDeadlines.length > 0 && (
              <section aria-labelledby="section-closing-soon" className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E0D5] dark:border-[#24294A] pb-3">
                  <div>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#B45309] dark:text-[#FBBF24]">
                      02 · Closing Soon
                    </p>
                    <h2 id="section-closing-soon" className="font-display text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-[#FFFFFF]">
                      Deadlines approaching within 14 days
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => applyFilterChange(setDeadlineWindow, 'two_weeks')}
                    className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                  >
                    Filter upcoming deadlines →
                  </button>
                </div>
                <div className="rounded-2xl border border-[#E5E0D5] dark:border-[#24294A] bg-[#FFFFFF] dark:bg-[#171A30] px-5 sm:px-7 divide-y divide-[#E5E0D5] dark:divide-[#24294A]">
                  {curatedEdition.urgentDeadlines.map((opp) => (
                    <OpportunityCard
                      key={opp.id}
                      opportunity={opp}
                      isSaved={savedIds.includes(opp.id)}
                      onToggleSave={toggleSavedId}
                      layout="row"
                      fromUrl={currentExploreUrl}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* 03. Scholarships, Grants & Funded Programmes */}
            {curatedEdition.scholarshipsAndGrants.length > 0 && (
              <section aria-labelledby="section-scholarships" className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E0D5] dark:border-[#24294A] pb-3">
                  <div>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#0F766E] dark:text-[#5EEAD4]">
                      03 · Academic &amp; Financial Support
                    </p>
                    <h2 id="section-scholarships" className="font-display text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-[#FFFFFF]">
                      Scholarships, grants &amp; funded study
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => applyFilterChange(setCategory, 'Scholarships')}
                    className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                  >
                    All scholarships →
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {curatedEdition.scholarshipsAndGrants.map((opp, idx) => (
                    <OpportunityCard
                      key={opp.id}
                      opportunity={opp}
                      isSaved={savedIds.includes(opp.id)}
                      onToggleSave={toggleSavedId}
                      priority={idx < 2}
                      fromUrl={currentExploreUrl}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* 04. Fellowships, Internships & Graduate Roles */}
            {curatedEdition.careerAndFellowships.length > 0 && (
              <section aria-labelledby="section-fellowships" className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E0D5] dark:border-[#24294A] pb-3">
                  <div>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#0F766E] dark:text-[#5EEAD4]">
                      04 · Career, Fellowships &amp; Research
                    </p>
                    <h2 id="section-fellowships" className="font-display text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-[#FFFFFF]">
                      Internships, fellowships &amp; graduate programmes
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => applyFilterChange(setCategory, 'Fellowships')}
                    className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                  >
                    Browse fellowships →
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {curatedEdition.careerAndFellowships.map((opp) => (
                    <OpportunityCard
                      key={opp.id}
                      opportunity={opp}
                      isSaved={savedIds.includes(opp.id)}
                      onToggleSave={toggleSavedId}
                      fromUrl={currentExploreUrl}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* 05. Remaining Programmes, Challenges, Volunteering & Events Index */}
            {curatedEdition.challengesAndCommunity.length > 0 && (
              <section aria-labelledby="section-community" className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E0D5] dark:border-[#24294A] pb-3">
                  <div>
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#0F766E] dark:text-[#5EEAD4]">
                      05 · Competitions, Skill Tracks &amp; Civic Impact
                    </p>
                    <h2 id="section-community" className="font-display text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-[#FFFFFF]">
                      Hackathons, bootcamps, competitions &amp; volunteering
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewMode('row')}
                    className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                  >
                    Switch to full index view →
                  </button>
                </div>
                <div className="rounded-2xl border border-[#E5E0D5] dark:border-[#24294A] bg-[#FFFFFF] dark:bg-[#171A30] px-5 sm:px-7 divide-y divide-[#E5E0D5] dark:divide-[#24294A]">
                  {curatedEdition.challengesAndCommunity.map((opp) => (
                    <OpportunityCard
                      key={opp.id}
                      opportunity={opp}
                      isSaved={savedIds.includes(opp.id)}
                      onToggleSave={toggleSavedId}
                      layout="row"
                      fromUrl={currentExploreUrl}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        ) : opportunities.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E0D5] dark:border-[#24294A] bg-[#FBF9F5] dark:bg-[#171A30] p-10 text-center space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1C1917] dark:text-[#FFFFFF]">
              No opportunities matched your criteria
            </h2>
            <p className="text-sm text-[#57534E] dark:text-[#B9BFE3] max-w-md mx-auto">
              Try a broader keyword, choose another track, or include closed and archived cycles to inspect past editions.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset filters</span>
              </button>
              {!includeClosed && (
                <button
                  type="button"
                  onClick={() => applyFilterChange(setIncludeClosed, true)}
                  className="min-h-[44px] px-5 rounded-xl border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-sm font-semibold text-[#1C1917] dark:text-[#FFFFFF]"
                >
                  Include closed listings
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between text-xs text-[#57534E] dark:text-[#94A3B8] border-b border-[#E5E0D5] dark:border-[#24294A] pb-3">
              <p className="font-mono tabular-nums">
                Showing {opportunities.length} of {total} verified opportunities
              </p>
              {category !== 'All' && (
                <button
                  type="button"
                  onClick={() => applyFilterChange(setCategory, 'All')}
                  className="font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                >
                  Show all tracks
                </button>
              )}
            </div>

            {viewMode === 'row' ? (
              <div className="rounded-2xl border border-[#E5E0D5] dark:border-[#24294A] bg-[#FFFFFF] dark:bg-[#171A30] px-5 sm:px-7 divide-y divide-[#E5E0D5] dark:divide-[#24294A]">
                {opportunities.map((opp) => (
                  <OpportunityCard
                    key={opp.id}
                    opportunity={opp}
                    isSaved={savedIds.includes(opp.id)}
                    onToggleSave={toggleSavedId}
                    layout="row"
                    fromUrl={currentExploreUrl}
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {opportunities.map((opp, idx) => (
                  <OpportunityCard
                    key={opp.id}
                    opportunity={opp}
                    isSaved={savedIds.includes(opp.id)}
                    onToggleSave={toggleSavedId}
                    priority={idx < 2}
                    fromUrl={currentExploreUrl}
                  />
                ))}
              </div>
            )}

            {hasMore && !loading && (
              <div className="flex flex-col items-center gap-2 pt-4">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => setPage((p) => p + 1)}
                  className="min-h-[46px] px-6 rounded-xl border border-[#0F766E] text-[#0F766E] dark:border-[#5EEAD4] dark:text-[#5EEAD4] hover:bg-[#0F766E] hover:text-[#FFFFFF] dark:hover:bg-[#5EEAD4] dark:hover:text-[#111424] text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
                >
                  {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {loadingMore
                      ? 'Loading more...'
                      : `Show more (${total - opportunities.length} remaining)`}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Recently Viewed */}
        {recentlyViewedOpportunities.length > 0 && (
          <section className="pt-8 border-t border-[#E5E0D5] dark:border-[#24294A] space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#0F766E] dark:text-[#5EEAD4]" />
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917] dark:text-[#FFFFFF]">
                  Recently viewed
                </h2>
              </div>
              <button
                type="button"
                onClick={clearRecentlyViewed}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] dark:text-[#94A3B8] hover:text-[#DC2626] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {recentlyViewedOpportunities.slice(0, 2).map((opp) => (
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
          </section>
        )}
      </div>
    </AppShell>
  );
};
