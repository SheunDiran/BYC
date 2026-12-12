import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  ExternalLink,
  Flame,
  Globe,
  History,
  Loader2,
  MapPin,
  MessageCircle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import eventsPartiesHero from '../assets/images/events_parties_festive_hero_1797077925077.jpg';
import internshipsHero from '../assets/images/hero_career_internship_1795779548836.jpg';
import hackathonsHero from '../assets/images/hero_tech_summit_1795779547798.jpg';
import opportunitiesHero from '../assets/images/opportunities_global_hero_1797077925542.jpg';
import { AppShell } from '../components/AppShell.tsx';
import { LocationTriggerModal } from '../components/LocationTriggerModal.tsx';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { useSeasonal } from '../context/SeasonalContext.tsx';
import { useAppStorage } from '../hooks/useAppStorage.ts';
import {
  fetchCategories,
  fetchOpportunities,
  fetchOpportunitiesPaginated,
  fetchPublicConfig,
  liveScoutOpportunities,
  type LiveScoutResponse,
  type OpportunityFacetCounts,
} from '../lib/api.ts';
import { buildWhatsappDirectUrl } from '../lib/socialChannels.ts';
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
  type PublicConfigResponse,
} from '../shared/types.ts';

const PAGE_LIMIT = 10;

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

function resolveCategoryParam(raw: string | null): string {
  const cleaned = (raw || 'All').trim();
  if (!cleaned || cleaned === 'All') return 'All';
  if (cleaned.toLowerCase() === 'events') return 'Events';
  return normalizeOpportunityCategory(cleaned);
}

export const ExplorerPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { pillarSlug } = useParams<{ pillarSlug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const shouldReduceMotion = useReducedMotion();
  const { config: seasonalConfig } = useSeasonal();
  const isDecember = seasonalConfig.december_mode_enabled;

  const {
    profile,
    preferences,
    savedIds,
    toggleSavedId,
    readUpdateIds,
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
  const [category, setCategory] = useState(() => resolveCategoryParam(searchParams.get('category')));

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
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);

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

  // Google-like Live Web Discovery state
  const [liveScoutBusy, setLiveScoutBusy] = useState(false);
  const [liveScoutError, setLiveScoutError] = useState<string | null>(null);
  const [liveScoutResult, setLiveScoutResult] = useState<LiveScoutResponse | null>(null);
  const [publicConfig, setPublicConfig] = useState<PublicConfigResponse | null>(null);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
  const lastWrittenSearchRef = useRef<string | null>(null);
  const lastAutoScoutKeyRef = useRef<string>('');

  // Sync external URL navigation (e.g. clicking top-nav Events / Hackathons / Internships / Opportunities)
  useEffect(() => {
    const incomingSearch = location.search.replace(/^\?/, '');
    if (lastWrittenSearchRef.current !== null && incomingSearch === lastWrittenSearchRef.current) {
      return;
    }

    const params = new URLSearchParams(location.search);
    const nextQ = params.get('q') || '';
    const nextCategory = resolveCategoryParam(params.get('category'));
    const nextLocation = params.get('location') || '';
    const nextTag = params.get('tag') || '';
    const nextMode = params.get('mode') || 'All';
    const nextTimeframe = params.get('timeframe') || 'all';
    const nextPillarRaw = pillarSlug || params.get('pillar') || 'all';
    const resolvedPillar = findCategoryPillar(nextPillarRaw);
    const nextPillar = resolvedPillar ? resolvedPillar.slug : 'all';

    setQ(nextQ);
    setDebouncedQ(nextQ);
    setCategory(nextCategory);
    setLocationFilter(nextLocation);
    setDebouncedLocation(nextLocation);
    setTagFilter(nextTag);
    setMode(nextMode);
    setTimeframe(nextTimeframe);
    setPillar(nextPillar);
    if (nextQ) setSort('relevance');
    setPage(1);
  }, [location.search, pillarSlug]);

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
    fetchPublicConfig()
      .then(setPublicConfig)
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

    const qs = next.toString();
    lastWrittenSearchRef.current = qs;
    if (qs !== location.search.replace(/^\?/, '')) {
      setSearchParams(next, { replace: true });
    }
    try {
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
    location.search,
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

  // Run Google-like Live Web Discovery (UNILAG + everywhere)
  const triggerLiveScout = useCallback(
    async (overrideQuery?: string, overrideLocation?: string) => {
      const effectiveQuery =
        (overrideQuery !== undefined ? overrideQuery : q || debouncedQ).trim() ||
        (category !== 'All' ? category : '') ||
        profile.institution ||
        'UNILAG student opportunities';
      const effectiveLocation =
        (overrideLocation !== undefined
          ? overrideLocation
          : debouncedLocation || profile.city || profile.institution || 'Lagos, Nigeria'
        ).trim();

      setLiveScoutBusy(true);
      setLiveScoutError(null);
      try {
        const res = await liveScoutOpportunities({
          query: effectiveQuery,
          location: effectiveLocation,
          category: category !== 'All' ? category : undefined,
        });
        setLiveScoutResult(res);
        if (res.autoPublishedCount > 0) {
          setReloadNonce((n) => n + 1);
          fetchOpportunities({ includeClosed: true, limit: 250 })
            .then(setAllCatalog)
            .catch(() => {});
        }
      } catch (err) {
        setLiveScoutError(
          err instanceof Error ? err.message : 'Live web search is unavailable right now.'
        );
      } finally {
        setLiveScoutBusy(false);
      }
    },
    [q, debouncedQ, debouncedLocation, category, profile.city, profile.institution]
  );

  // Auto-trigger live web scout when ?live=1 is requested or when a multi-char search returns <= 2 local matches
  useEffect(() => {
    if (loading || liveScoutBusy) return;
    const cleanQ = debouncedQ.trim();
    const wantsLive = searchParams.get('live') === '1';
    const sparseLocal = cleanQ.length >= 3 && opportunities.length <= 2;

    if (!wantsLive && !sparseLocal) return;

    const key = `${cleanQ}|${debouncedLocation}|${category}|${wantsLive ? '1' : '0'}`;
    if (lastAutoScoutKeyRef.current === key) return;
    lastAutoScoutKeyRef.current = key;

    void triggerLiveScout(cleanQ || profile.institution || 'UNILAG', debouncedLocation);
  }, [
    loading,
    liveScoutBusy,
    debouncedQ,
    debouncedLocation,
    category,
    opportunities.length,
    searchParams,
    profile.institution,
    triggerLiveScout,
  ]);

  // Infinite scroll IntersectionObserver for smooth social-media feed scrolling
  useEffect(() => {
    const el = loadMoreSentinelRef.current;
    if (!el || !hasMore || loading || loadingMore) {
      return undefined;
    }
    if (typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setPage((prev) => prev + 1);
        }
      },
      { rootMargin: '360px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, opportunities.length]);

  const mergedOpportunities = useMemo(() => {
    const extras = liveScoutResult?.matchedOpportunities || [];
    if (extras.length === 0) return opportunities;
    const seen = new Set(opportunities.map((o) => o.id));
    const uniqueExtras = extras.filter((o) => !seen.has(o.id));
    if (uniqueExtras.length === 0) return opportunities;
    return [...uniqueExtras, ...opportunities];
  }, [opportunities, liveScoutResult]);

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
    setLiveScoutResult(null);
    setLiveScoutError(null);
    setPage(1);
    if (pillarSlug) {
      navigate('/opportunities');
    }
  };

  const refineDrawerFilterCount = useMemo(() => {
    let count = 0;
    if (pillar !== 'all') count += 1;
    if (locationGroup !== 'All') count += 1;
    if (mode !== 'All') count += 1;
    if (debouncedLocation.trim()) count += 1;
    if (academicLevel !== 'All') count += 1;
    if (institutionType !== 'All') count += 1;
    if (institution !== 'All') count += 1;
    if (eligibilityFilter !== 'All') count += 1;
    if (deadlineWindow !== 'all') count += 1;
    if (fundingType !== 'All') count += 1;
    if (experienceLevel !== 'All') count += 1;
    if (includeClosed) count += 1;
    return count;
  }, [
    pillar,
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

  const btcWhatsappUrl =
    publicConfig?.whatsappChannelUrl ||
    (publicConfig?.whatsappDigits
      ? buildWhatsappDirectUrl(
          publicConfig.whatsappDigits,
          `Hi BTC! Send me updates for ${profile.institution || debouncedLocation || 'student'} opportunities.`
        )
      : '');

  // Domain-matched visual backdrop & editorial mood per active stream
  const heroTheme = useMemo(() => {
    if (
      category === 'Student Events' ||
      category === 'Events' ||
      pillar === 'events-experiences'
    ) {
      return {
        imageSrc: eventsPartiesHero,
        imageAlt: 'University festival lights and glowing student celebration stage',
        eyebrow: isDecember ? 'Decembizzy · Events & Parties' : 'Campus Culture & Mixers',
        title: isDecember ? 'Events, Parties & Decembizzy Drops' : 'Student Events & Parties',
        subtitle:
          'Concerts, campus festivals, founders nights, sports mixers, and verified hangouts across UNILAG, Lagos, and beyond.',
        bgClass: 'bg-[#071D15]',
        primaryScrim: 'bg-gradient-to-r from-[#061A13]/92 via-[#0A261D]/74 to-[#1D0B12]/54',
        secondaryScrim: 'bg-gradient-to-t from-[#061A13]/92 via-transparent to-[#071D15]/40',
        eyebrowClass: 'text-[#FDE68A]',
        pageTitle: isDecember ? 'Events & Parties' : 'Events',
      };
    }

    if (
      category === 'Hackathons' ||
      category === 'Competitions' ||
      pillar === 'technology-competitions'
    ) {
      return {
        imageSrc: hackathonsHero,
        imageAlt: 'University students building software together at a hackathon',
        eyebrow: 'Build Sprints & Tech Challenges',
        title: 'Hackathons & Competitions',
        subtitle:
          'Verified coding marathons, AI build sprints, engineering case challenges, and prize-backed campus competitions.',
        bgClass: 'bg-[#090F24]',
        primaryScrim: 'bg-gradient-to-r from-[#090F24]/92 via-[#101836]/76 to-[#0B1228]/52',
        secondaryScrim: 'bg-gradient-to-t from-[#090F24]/90 via-transparent to-[#090F24]/45',
        eyebrowClass: 'text-[#93C5FD]',
        pageTitle: 'Hackathons',
      };
    }

    if (category === 'Internships' || category === 'Graduate Trainee Programmes') {
      return {
        imageSrc: internshipsHero,
        imageAlt: 'Young professionals collaborating inside a sunlit modern office',
        eyebrow: 'SIWES & Work Placements',
        title: 'Internships & Career Launches',
        subtitle:
          'Verified SIWES openings, analyst internships, engineering apprenticeships, and early-career graduate tracks.',
        bgClass: 'bg-[#0C171B]',
        primaryScrim: 'bg-gradient-to-r from-[#0B161A]/92 via-[#112228]/75 to-[#16202A]/54',
        secondaryScrim: 'bg-gradient-to-t from-[#0B161A]/90 via-transparent to-[#0B161A]/42',
        eyebrowClass: 'text-[#5EEAD4]',
        pageTitle: 'Internships',
      };
    }

    return {
      imageSrc: opportunitiesHero,
      imageAlt: 'Golden-hour sunlit campus atrium with students moving across architectural steps',
      eyebrow: activePillar
        ? activePillar.shortTitle
        : category !== 'All'
          ? category
          : 'UNILAG & Global Directory',
      title: activePillar
        ? activePillar.title
        : category === 'Scholarships'
          ? 'Scholarships, Grants & Funding'
          : debouncedLocation
            ? `Opportunities Around ${debouncedLocation}`
            : 'Opportunities, Scholarships & News',
      subtitle: activePillar
        ? activePillar.description
        : 'Scroll continuously through verified drops or search UNILAG and the live web even before departments post updates.',
      bgClass: 'bg-[#141712]',
      primaryScrim: 'bg-gradient-to-r from-[#141712]/92 via-[#1D2016]/74 to-[#241B0D]/52',
      secondaryScrim: 'bg-gradient-to-t from-[#121510]/90 via-transparent to-[#141712]/40',
      eyebrowClass: 'text-[#FDE68A]',
      pageTitle: 'Opportunities',
    };
  }, [category, pillar, isDecember, activePillar, debouncedLocation]);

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
        <label htmlFor="filter-category" className="block text-xs font-semibold text-[#1C1917] dark:text-[#F4F6FF] mb-1.5">
          Category track
        </label>
        <select
          id="filter-category"
          value={category}
          onChange={(e) => applyFilterChange(setCategory, e.target.value)}
          className="w-full min-h-[42px] rounded-xl border border-[#E5E0D5] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] px-3 text-xs sm:text-sm text-[#1C1917] dark:text-[#F4F6FF]"
        >
          <option value="All">All tracks</option>
          {allCategoryNames.map((name) => (
            <option key={name} value={name}>
              {name}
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
          City, campus or country
        </label>
        <input
          id="filter-location"
          type="text"
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          placeholder="e.g. Lagos, UNILAG, Abuja, Remote"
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
      pageTitle={heroTheme.pageTitle}
      unreadCount={unreadCount}
      savedCount={savedIds.length}
      transparentHero={true}
    >
      {/* Dynamic Context-Matched Photographic Hero + Clean Google-Style Search Bar */}
      <section
        className={`relative overflow-hidden ${heroTheme.bgClass} text-[#FFFFFF] pt-24 sm:pt-28 pb-10 sm:pb-12 border-b border-[#FFFFFF]/10`}
      >
        <motion.div
          key={heroTheme.imageSrc}
          aria-hidden="true"
          initial={shouldReduceMotion ? false : { scale: 1.06, opacity: 0.78 }}
          animate={shouldReduceMotion ? undefined : { scale: 1, opacity: 1 }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 pointer-events-none"
        >
          <img
            src={heroTheme.imageSrc}
            alt={heroTheme.imageAlt}
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover object-center"
          />
        </motion.div>

        <div aria-hidden="true" className={`absolute inset-0 ${heroTheme.primaryScrim}`} />
        <div aria-hidden="true" className={`absolute inset-0 ${heroTheme.secondaryScrim}`} />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-3xl">
              <div className={`flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] ${heroTheme.eyebrowClass}`}>
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{heroTheme.eyebrow}</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.08] text-[#FFFFFF] text-balance">
                {heroTheme.title}
              </h1>
              <p className="text-xs sm:text-base text-[#E2E8F0] leading-relaxed max-w-2xl">
                {heroTheme.subtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="self-start md:self-auto min-h-[42px] px-4 rounded-xl border border-[#FFFFFF]/25 bg-[#0B1020]/55 backdrop-blur-md text-xs font-bold text-[#FFFFFF] inline-flex items-center gap-1.5 hover:border-[#5EEAD4] transition-colors whitespace-nowrap shrink-0"
            >
              <MapPin className="w-3.5 h-3.5 text-[#5EEAD4]" />
              <span>
                {debouncedLocation || profile.institution || profile.city || 'My Location'}
              </span>
            </button>
          </div>

          {/* Sleek Single-Row Search Bar + Live Web Discovery + Optional Refine Drawer */}
          <div className="space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
              <div ref={searchContainerRef} className="relative flex-1 min-w-0">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setDebouncedQ(q);
                    setPage(1);
                    if (q.trim().length >= 2) recordRecentSearch(q);
                    setSearchFocused(false);
                    if (q.trim().length >= 2) {
                      void triggerLiveScout(q, debouncedLocation);
                    }
                  }}
                  className="flex flex-col sm:flex-row gap-2"
                >
                  <div className="relative flex-1">
                    <Search
                      className="w-4 h-4 text-[#52525B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <label htmlFor="explore-search" className="sr-only">
                      Search UNILAG and global opportunities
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
                      placeholder="Search UNILAG events, SIWES, scholarships, parties, remote grants..."
                      className="w-full min-h-[48px] pl-10 pr-10 rounded-xl border border-transparent bg-[#FFFFFF] text-sm text-[#18181B] placeholder:text-[#52525B] shadow-md focus:outline-none focus:ring-2 focus:ring-[#5EEAD4]"
                    />
                    {q && (
                      <button
                        type="button"
                        onClick={() => {
                          setQ('');
                          setDebouncedQ('');
                          setLiveScoutResult(null);
                          setPage(1);
                        }}
                        aria-label="Clear search query"
                        className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#52525B] hover:text-[#18181B]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={liveScoutBusy}
                    onClick={() => void triggerLiveScout(q, debouncedLocation)}
                    className="min-h-[48px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#0D9488] text-[#FFFFFF] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-65 shadow-md"
                  >
                    {liveScoutBusy ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Searching Web...</span>
                      </>
                    ) : (
                      <>
                        <Globe className="w-4 h-4" aria-hidden="true" />
                        <span>Search Live Web</span>
                      </>
                    )}
                  </button>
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
                        className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded-2xl border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] text-[#18181B] dark:text-[#FFFFFF] shadow-xl p-3 space-y-3"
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
                  className={`min-h-[48px] px-4 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 backdrop-blur-md ${
                    filtersOpen || refineDrawerFilterCount > 0
                      ? 'border-[#5EEAD4] bg-[#0F766E]/80 text-[#FFFFFF]'
                      : 'border-[#FFFFFF]/25 bg-[#0B1020]/50 text-[#FFFFFF] hover:border-[#5EEAD4]'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4 shrink-0" />
                  <span>
                    Filters{refineDrawerFilterCount > 0 ? ` (${refineDrawerFilterCount})` : ''}
                  </span>
                </button>

                <label htmlFor="explore-sort" className="sr-only">
                  Sort opportunities
                </label>
                <select
                  id="explore-sort"
                  value={sort}
                  onChange={(e) => applyFilterChange(setSort, e.target.value)}
                  className="min-h-[48px] rounded-xl border border-[#FFFFFF]/25 bg-[#0B1020]/55 backdrop-blur-md px-3.5 text-xs sm:text-sm font-medium text-[#FFFFFF] shrink-0 focus:outline-none focus:border-[#5EEAD4]"
                >
                  <option value="closing_soon" className="text-[#18181B]">Sort: Closing soonest</option>
                  <option value="relevance" className="text-[#18181B]">Sort: Most relevant</option>
                  <option value="recently_added" className="text-[#18181B]">Sort: Recently added</option>
                  <option value="newest" className="text-[#18181B]">Sort: Newest verified</option>
                  <option value="deadline_furthest" className="text-[#18181B]">Sort: Deadline furthest</option>
                  <option value="alphabetical" className="text-[#18181B]">Sort: Alphabetical (A–Z)</option>
                </select>
              </div>
            </div>

            {/* Collapsible Multi-Facet Filter Drawer (clean, hidden until toggled) */}
            <AnimatePresence>
              {filtersOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="rounded-2xl border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#171A30] text-[#18181B] dark:text-[#FFFFFF] p-5 sm:p-6 space-y-5 shadow-xl"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D5] dark:border-[#24294A]">
                    <div>
                      <h2 className="font-display text-sm font-bold text-[#1C1917] dark:text-[#FFFFFF]">
                        Refine Filters
                      </h2>
                      <p className="text-xs text-[#57534E] dark:text-[#94A3B8]">
                        Narrow by track, delivery mode, eligibility, funding, or timeline.
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] hover:underline"
                      >
                        Reset all
                      </button>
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
          </div>
        </div>
      </section>

      {/* Clean Social Infinite-Scroll Opportunity Feed */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        {/* Google-Like Live Web Scout Banner */}
        {(liveScoutBusy || liveScoutError || liveScoutResult) && (
          <div className="rounded-2xl border border-[#0F766E]/35 bg-[#F0FDFA] dark:bg-[#0D2724] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#5EEAD4]">
                {liveScoutBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Globe className="w-4 h-4" />
                )}
                <span>
                  {liveScoutBusy
                    ? 'Searching UNILAG & Open Web...'
                    : liveScoutResult?.configured
                      ? `Live Web Scout · ${liveScoutResult.scoutedCount} external leads scanned (${liveScoutResult.matchedOpportunities.length} matched)`
                      : 'Verified BTC Index Search'}
                </span>
              </div>

              {liveScoutResult && (
                <button
                  type="button"
                  onClick={() => setLiveScoutResult(null)}
                  className="text-xs text-[#52525B] dark:text-[#94A3B8] hover:text-[#18181B] dark:hover:text-[#FFFFFF]"
                >
                  Dismiss
                </button>
              )}
            </div>

            {liveScoutError && (
              <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">{liveScoutError}</p>
            )}

            {liveScoutResult?.message && (
              <p className="text-xs sm:text-sm text-[#18181B] dark:text-[#E2E8F0]">
                {liveScoutResult.message}
              </p>
            )}

            {liveScoutResult && liveScoutResult.groundSources.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-[#0F766E]/15">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52525B] dark:text-[#94A3B8]">
                  Grounded Official Web Sources Found
                </p>
                <div className="flex flex-wrap gap-2">
                  {liveScoutResult.groundSources.slice(0, 6).map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0F766E]/25 bg-[#FFFFFF] dark:bg-[#111424] text-xs font-medium text-[#0F766E] dark:text-[#5EEAD4] hover:border-[#0F766E] transition-colors max-w-[260px]"
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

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
        ) : mergedOpportunities.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E0D5] dark:border-[#24294A] bg-[#FBF9F5] dark:bg-[#171A30] p-10 text-center space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1C1917] dark:text-[#FFFFFF]">
              No local listings matched your search yet
            </h2>
            <p className="text-sm text-[#57534E] dark:text-[#B9BFE3] max-w-md mx-auto">
              Search the live web for UNILAG &amp; global openings or clear your query to browse all verified streams.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={liveScoutBusy}
                onClick={() => void triggerLiveScout(q || 'UNILAG student opportunities', debouncedLocation)}
                className="min-h-[44px] px-5 rounded-xl bg-[#0F766E] text-[#FFFFFF] text-sm font-bold inline-flex items-center gap-2"
              >
                <Globe className="w-4 h-4" />
                <span>Search Live Web</span>
              </button>
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[44px] px-5 rounded-xl border border-[#D6CEBE] dark:border-[#2E325C] bg-[#FFFFFF] dark:bg-[#111424] text-sm font-semibold text-[#1C1917] dark:text-[#FFFFFF] inline-flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Clear search</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {mergedOpportunities.slice(0, 4).map((opp, idx) => (
                <motion.div
                  key={opp.id}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.06 }}
                  transition={{
                    duration: 0.32,
                    delay: Math.min(idx * 0.04, 0.18),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  <OpportunityCard
                    opportunity={opp}
                    isSaved={savedIds.includes(opp.id)}
                    onToggleSave={toggleSavedId}
                    priority={idx < 2}
                    fromUrl={currentExploreUrl}
                  />
                </motion.div>
              ))}
            </div>

            {/* Inline Social-Feed Card: WhatsApp Campus Connect */}
            {mergedOpportunities.length >= 3 && (
              <div className="rounded-2xl border border-[#15803D]/30 bg-[#F0FDF4] dark:bg-[#0D2318] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#15803D] dark:text-[#86EFAC] inline-flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Campus WhatsApp &amp; Live Alerts</span>
                  </p>
                  <p className="text-sm font-semibold text-[#18181B] dark:text-[#FFFFFF]">
                    Link your WhatsApp to receive fresh UNILAG, hackathon &amp; scholarship drops as soon as they go live.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {btcWhatsappUrl && (
                    <a
                      href={btcWhatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-4 rounded-xl bg-[#15803D] text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <span>Open WhatsApp</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <Link
                    to="/settings"
                    className="min-h-[40px] px-4 rounded-xl border border-[#15803D]/35 bg-[#FFFFFF] dark:bg-[#111424] text-xs font-bold text-[#15803D] dark:text-[#86EFAC] inline-flex items-center gap-1.5"
                  >
                    <span>Link Number in Settings</span>
                  </Link>
                </div>
              </div>
            )}

            {mergedOpportunities.length > 4 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {mergedOpportunities.slice(4).map((opp, idx) => (
                  <motion.div
                    key={opp.id}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.06 }}
                    transition={{
                      duration: 0.32,
                      delay: Math.min((idx % 4) * 0.04, 0.16),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  >
                    <OpportunityCard
                      opportunity={opp}
                      isSaved={savedIds.includes(opp.id)}
                      onToggleSave={toggleSavedId}
                      fromUrl={currentExploreUrl}
                    />
                  </motion.div>
                ))}
              </div>
            )}

            {/* Infinite Scroll Sentinel + Accessible Load More Fallback */}
            {hasMore && !loading && (
              <div
                ref={loadMoreSentinelRef}
                className="flex flex-col items-center gap-2 pt-4"
              >
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => setPage((p) => p + 1)}
                  className="min-h-[46px] px-6 rounded-xl border border-[#0F766E] text-[#0F766E] dark:border-[#5EEAD4] dark:text-[#5EEAD4] hover:bg-[#0F766E] hover:text-[#FFFFFF] dark:hover:bg-[#5EEAD4] dark:hover:text-[#111424] text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
                >
                  {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {loadingMore
                      ? 'Loading next drop...'
                      : `Scroll or tap for more (${Math.max(total - opportunities.length, 0)} remaining)`}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <LocationTriggerModal
        isOpen={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
      />
    </AppShell>
  );
};
