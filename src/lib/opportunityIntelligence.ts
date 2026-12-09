import {
  findCategoryPillar,
  getCategoryPillarBySubcategory,
  normalizeOpportunityCategory,
  type ComputedOpportunityLifecycle,
  type Opportunity,
  type OpportunitySortOption,
} from '../shared/types.ts';

export interface OpportunityFilterParams {
  q?: string;
  pillar?: string;
  category?: string;
  mode?: string;
  tag?: string;
  timeframe?: 'all' | 'today' | 'week' | 'month' | string;
  location?: string;
  locationGroup?: string;
  institution?: string;
  institutionType?: string;
  academicLevel?: string;
  eligibilityFilter?: string;
  deadlineWindow?: string;
  fundingType?: string;
  experienceLevel?: string;
  includeClosed?: boolean;
  sort?: OpportunitySortOption | string;
}

export interface OpportunityStatusInfo {
  lifecycle: ComputedOpportunityLifecycle;
  isClosed: boolean;
  isUpcoming: boolean;
  isClosingSoon: boolean;
  daysUntilDeadline: number | null;
  toneClass: string;
}

export interface DerivedFacets {
  locationGroups: string[];
  academicLevels: string[];
  institutionType: 'University-specific' | 'Institution-independent';
  eligibilityGroups: string[];
  fundingType: string;
  experienceLevels: string[];
}

export function getOpportunityStatusInfo(
  opp: Pick<Opportunity, 'status' | 'opening_at' | 'deadline_at' | 'summary' | 'description'>,
  nowMs = Date.now()
): OpportunityStatusInfo {
  if (opp.status === 'cancelled' || opp.status === 'expired' || opp.status === 'archived') {
    return {
      lifecycle: 'Closed',
      isClosed: true,
      isUpcoming: false,
      isClosingSoon: false,
      daysUntilDeadline: null,
      toneClass: 'text-[#DC2626] dark:text-[#FCA5A5]',
    };
  }

  const deadlineMs = opp.deadline_at ? Date.parse(opp.deadline_at) : Number.NaN;
  if (!Number.isNaN(deadlineMs) && deadlineMs < nowMs) {
    return {
      lifecycle: 'Closed',
      isClosed: true,
      isUpcoming: false,
      isClosingSoon: false,
      daysUntilDeadline: Math.ceil((deadlineMs - nowMs) / (1000 * 60 * 60 * 24)),
      toneClass: 'text-[#DC2626] dark:text-[#FCA5A5]',
    };
  }

  const openingMs = opp.opening_at ? Date.parse(opp.opening_at) : Number.NaN;
  if (!Number.isNaN(openingMs) && openingMs > nowMs) {
    return {
      lifecycle: 'Upcoming',
      isClosed: false,
      isUpcoming: true,
      isClosingSoon: false,
      daysUntilDeadline: Number.isNaN(deadlineMs)
        ? null
        : Math.ceil((deadlineMs - nowMs) / (1000 * 60 * 60 * 24)),
      toneClass: 'text-[#7C6AF2] dark:text-[#C4B5FD]',
    };
  }

  if (!Number.isNaN(deadlineMs)) {
    const diffHours = (deadlineMs - nowMs) / (1000 * 60 * 60);
    const days = Math.ceil((deadlineMs - nowMs) / (1000 * 60 * 60 * 24));
    if (diffHours <= 24 || days === 0) {
      return {
        lifecycle: 'Closing today',
        isClosed: false,
        isUpcoming: false,
        isClosingSoon: true,
        daysUntilDeadline: 0,
        toneClass: 'text-[#DC2626] dark:text-[#FCA5A5]',
      };
    }
    if (days <= 7) {
      return {
        lifecycle: 'Closing soon',
        isClosed: false,
        isUpcoming: false,
        isClosingSoon: true,
        daysUntilDeadline: days,
        toneClass: 'text-[#EA580C] dark:text-[#FDBA74]',
      };
    }
    return {
      lifecycle: 'Open',
      isClosed: false,
      isUpcoming: false,
      isClosingSoon: false,
      daysUntilDeadline: days,
      toneClass: 'text-[#0F766E] dark:text-[#5EEAD4]',
    };
  }

  // No deadline specified — check whether source text or opening date signals Ongoing vs unspecified
  const combined = `${opp.summary} ${opp.description}`.toLowerCase();
  const hasOpened = !Number.isNaN(openingMs) && openingMs <= nowMs;
  if (hasOpened || combined.includes('rolling') || combined.includes('ongoing')) {
    return {
      lifecycle: 'Ongoing',
      isClosed: false,
      isUpcoming: false,
      isClosingSoon: false,
      daysUntilDeadline: null,
      toneClass: 'text-[#0F766E] dark:text-[#5EEAD4]',
    };
  }

  return {
    lifecycle: 'Deadline not specified',
    isClosed: false,
    isUpcoming: false,
    isClosingSoon: false,
    daysUntilDeadline: null,
    toneClass: 'text-[#52525B] dark:text-[#CBD5E1]',
  };
}

export function deriveOpportunityFacets(opp: Opportunity): DerivedFacets {
  const locText = `${opp.location} ${opp.institution} ${opp.eligibility}`.toLowerCase();
  const eligText = `${opp.eligibility} ${opp.qualifications.join(' ')}`.toLowerCase();
  const feeText = `${opp.fee} ${opp.benefits.join(' ')}`.toLowerCase();
  const skillText = `${opp.eligibility} ${opp.qualifications.join(' ')} ${opp.required_skills.join(' ')} ${opp.summary}`.toLowerCase();

  // Location groups
  const locationGroups = new Set<string>();
  if (
    locText.includes('nigeria') ||
    locText.includes('lagos') ||
    locText.includes('ibadan') ||
    locText.includes('ile-ife') ||
    locText.includes('nsukka') ||
    locText.includes('abuja') ||
    locText.includes('unilag') ||
    locText.includes('yaba') ||
    locText.includes('akoka')
  ) {
    locationGroups.add('Nigeria');
  }
  if (
    locText.includes('africa') ||
    locText.includes('west africa') ||
    locText.includes('ghana') ||
    locText.includes('kenya') ||
    locText.includes('south africa')
  ) {
    locationGroups.add('Other African countries');
  }
  if (
    locText.includes('international') ||
    locText.includes('global') ||
    locText.includes('worldwide') ||
    locText.includes('europe') ||
    locText.includes('usa') ||
    locText.includes('uk')
  ) {
    locationGroups.add('International');
  }
  if (opp.mode === 'Online' || locText.includes('remote') || locText.includes('virtual')) {
    locationGroups.add('Remote');
  }
  if (opp.mode === 'Hybrid') locationGroups.add('Hybrid');
  if (opp.mode === 'Physical') locationGroups.add('Physical / on-site');

  // Academic levels (only from explicit eligibility/qualifications/summary)
  const academicLevels = new Set<string>();
  if (eligText.includes('secondary')) academicLevels.add('Secondary school');
  if (
    eligText.includes('undergraduate') ||
    eligText.includes('100l') ||
    eligText.includes('200l') ||
    eligText.includes('300l') ||
    eligText.includes('400l') ||
    eligText.includes('500l') ||
    eligText.includes('siwes') ||
    eligText.includes('tertiary') ||
    eligText.includes('university student') ||
    eligText.includes('polytechnic')
  ) {
    academicLevels.add('Undergraduate');
  }
  if (eligText.includes('postgraduate') || eligText.includes('masters') || eligText.includes('phd')) {
    academicLevels.add('Postgraduate');
  }
  if (eligText.includes('final-year') || eligText.includes('graduate') || eligText.includes('nysc')) {
    academicLevels.add('Graduate');
  }
  if (eligText.includes('recent graduate')) {
    academicLevels.add('Recent graduate');
  }
  if (eligText.includes('early-career') || opp.category.toLowerCase().includes('graduate')) {
    academicLevels.add('Early-career professional');
  }
  if (
    eligText.includes('open to all') ||
    eligText.includes('all university') ||
    eligText.includes('any discipline') ||
    academicLevels.size === 0
  ) {
    academicLevels.add('Open to all eligible applicants');
  }

  // Institution type
  const instLower = opp.institution.toLowerCase();
  const institutionType =
    instLower.includes('multi-institution') ||
    instLower.includes('all accredited') ||
    instLower.includes('open')
      ? 'Institution-independent'
      : 'University-specific';

  // Eligibility groups (strictly from stated eligibility & qualifications)
  const eligibilityGroups = new Set<string>();
  if (eligText.includes('open to all')) eligibilityGroups.add('Open to all');
  if (eligText.includes('nigerian') || locText.includes('nigeria')) {
    eligibilityGroups.add('Nigerian applicants');
  }
  if (eligText.includes('african')) eligibilityGroups.add('African applicants');
  if (eligText.includes('international')) eligibilityGroups.add('International applicants');
  if (eligText.includes('women') || eligText.includes('female') || eligText.includes('gender')) {
    eligibilityGroups.add('Gender-specific eligibility');
  }
  if (
    eligText.includes('stem') ||
    eligText.includes('engineering') ||
    eligText.includes('computer') ||
    eligText.includes('cgpa') ||
    eligText.includes('discipline') ||
    eligText.includes('course')
  ) {
    eligibilityGroups.add('Course or discipline requirements');
  }
  if (/\bage\b|\byears old\b|\bunder 2\d\b/.test(eligText)) {
    eligibilityGroups.add('Age requirements');
  }
  if (opp.qualifications.length > 0) {
    eligibilityGroups.add('Documented conditions stated');
  }

  // Funding type
  let fundingType = 'Funding not specified';
  if (feeText.includes('fully funded') || feeText.includes('full tuition')) {
    fundingType = 'Fully funded';
  } else if (feeText.includes('partially funded') || feeText.includes('micro-grant') || feeText.includes('grant')) {
    fundingType = 'Partially funded';
  } else if (feeText.includes('stipend')) {
    fundingType = 'Stipend available';
  } else if (feeText.includes('paid')) {
    fundingType = 'Paid';
  } else if (feeText.includes('free')) {
    fundingType = 'Unfunded';
  }

  // Experience level
  const experienceLevels = new Set<string>();
  if (skillText.includes('beginner') || skillText.includes('no prior experience')) {
    experienceLevels.add('Beginner');
  }
  if (skillText.includes('intermediate')) {
    experienceLevels.add('Intermediate');
  }
  if (skillText.includes('advanced')) {
    experienceLevels.add('Advanced');
  }
  if (
    skillText.includes('no prior') ||
    skillText.includes('no paid software') ||
    skillText.includes('curiosity') ||
    opp.required_skills.length === 0
  ) {
    experienceLevels.add('No prior experience required');
  } else if (
    skillText.includes('prior') ||
    skillText.includes('experience') ||
    opp.required_skills.length >= 2
  ) {
    experienceLevels.add('Experience required');
  }

  return {
    locationGroups: Array.from(locationGroups),
    academicLevels: Array.from(academicLevels),
    institutionType,
    eligibilityGroups: Array.from(eligibilityGroups),
    fundingType,
    experienceLevels: Array.from(experienceLevels),
  };
}

export function opportunityMatchesSearch(opp: Opportunity, rawQuery: string): boolean {
  const cleaned = rawQuery.trim().toLowerCase();
  if (!cleaned) return true;
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const canonicalCat = normalizeOpportunityCategory(opp.category);
  const haystack = [
    opp.title,
    opp.summary,
    opp.description,
    opp.organiser,
    opp.institution,
    opp.location,
    opp.category,
    canonicalCat,
    opp.eligibility,
    opp.fee,
    ...opp.qualifications,
    ...opp.required_skills,
    ...opp.benefits,
    ...opp.interest_tags,
  ]
    .join(' ')
    .toLowerCase();

  return tokens.every((token) => haystack.includes(token));
}

export function computeSearchRelevanceScore(opp: Opportunity, rawQuery: string): number {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return 0;
  const tokens = q.split(/\s+/).filter(Boolean);
  const title = opp.title.toLowerCase();
  const org = opp.organiser.toLowerCase();
  const cat = `${opp.category} ${normalizeOpportunityCategory(opp.category)}`.toLowerCase();
  const elig = opp.eligibility.toLowerCase();
  const body = `${opp.summary} ${opp.description} ${opp.location} ${opp.institution} ${opp.required_skills.join(' ')}`.toLowerCase();

  let score = 0;
  if (title.includes(q)) score += 40;
  if (org.includes(q)) score += 20;
  if (cat.includes(q)) score += 18;
  for (const t of tokens) {
    if (title.includes(t)) score += 12;
    if (org.includes(t)) score += 7;
    if (cat.includes(t)) score += 7;
    if (elig.includes(t)) score += 5;
    if (body.includes(t)) score += 3;
  }
  if (opp.featured) score += 2;
  return score;
}

import {
  CATEGORY_PILLARS,
  DEFAULT_OPPORTUNITY_CATEGORIES,
} from '../shared/types.ts';

function getWindowBoundsDays(
  opp: Opportunity,
  nowMs: number,
  maxDays: number
): boolean {
  const candidates = [opp.start_at, opp.deadline_at]
    .filter((d): d is string => Boolean(d && !Number.isNaN(Date.parse(d))));
  if (candidates.length === 0) return false;
  return candidates.some((iso) => {
    const ms = Date.parse(iso);
    const diffDays = (ms - nowMs) / (24 * 60 * 60 * 1000);
    return diffDays >= -0.35 && diffDays <= maxDays;
  });
}

export function computeCategoryAndPillarCounts(pool: Opportunity[]): {
  categoryCounts: Record<string, number>;
  pillarCounts: Record<string, number>;
} {
  const categoryCounts: Record<string, number> = {};
  for (const cat of DEFAULT_OPPORTUNITY_CATEGORIES) {
    categoryCounts[cat] = 0;
  }
  const pillarCounts: Record<string, number> = {};
  for (const pillar of CATEGORY_PILLARS) {
    pillarCounts[pillar.slug] = 0;
  }

  for (const item of pool) {
    const canonicalCat = normalizeOpportunityCategory(item.category);
    categoryCounts[canonicalCat] = (categoryCounts[canonicalCat] || 0) + 1;
    const pillar = getCategoryPillarBySubcategory(canonicalCat);
    pillarCounts[pillar.slug] = (pillarCounts[pillar.slug] || 0) + 1;
  }
  categoryCounts['Events'] =
    (categoryCounts['Student Events'] || 0) + (categoryCounts['Conferences'] || 0);

  return { categoryCounts, pillarCounts };
}

export function filterOpportunitiesList(
  rawList: Opportunity[],
  params: OpportunityFilterParams,
  nowMs = Date.now()
): Opportunity[] {
  let list = rawList.map((item) => {
    if (
      item.status === 'published' &&
      item.deadline_at &&
      Date.parse(item.deadline_at) < nowMs
    ) {
      return { ...item, status: 'expired' as const };
    }
    return item;
  });

  // Visibility guard: expired/cancelled only appear when explicitly included
  list = list.filter((item) => {
    if (params.includeClosed) {
      return (
        item.status === 'published' ||
        item.status === 'expired' ||
        item.status === 'cancelled'
      );
    }
    return item.status === 'published';
  });

  if (params.pillar && params.pillar !== 'All' && params.pillar !== 'all') {
    const pillar = findCategoryPillar(params.pillar);
    if (pillar) {
      list = list.filter(
        (item) => getCategoryPillarBySubcategory(item.category).slug === pillar.slug
      );
    }
  }

  if (params.category && params.category !== 'All') {
    const targetCanonical = normalizeOpportunityCategory(params.category).toLowerCase();
    const targetRaw = params.category.trim().toLowerCase();
    list = list.filter((item) => {
      const rawCat = item.category.trim().toLowerCase();
      const canonicalCat = normalizeOpportunityCategory(item.category).toLowerCase();
      if (targetRaw === 'events') {
        return (
          rawCat === 'events' ||
          rawCat === 'student events' ||
          rawCat === 'conferences' ||
          canonicalCat === 'student events' ||
          canonicalCat === 'conferences'
        );
      }
      return rawCat === targetRaw || canonicalCat === targetCanonical;
    });
  }

  if (params.mode && params.mode !== 'All') {
    list = list.filter((item) => item.mode === params.mode);
  }

  if (params.tag?.trim()) {
    const targetTag = params.tag.trim().toLowerCase();
    list = list.filter((item) => {
      if (item.interest_tags.some((t) => t.toLowerCase() === targetTag)) {
        return true;
      }
      if (
        (item.interest_keywords || []).some((kw) => {
          const low = kw.toLowerCase();
          return low === targetTag || low.includes(targetTag);
        })
      ) {
        return true;
      }
      const facets = deriveOpportunityFacets(item);
      if (
        facets.academicLevels.some((lvl) => lvl.toLowerCase() === targetTag) ||
        facets.locationGroups.some((loc) => loc.toLowerCase() === targetTag) ||
        facets.experienceLevels.some((exp) => exp.toLowerCase().includes(targetTag)) ||
        facets.fundingType.toLowerCase().includes(targetTag)
      ) {
        return true;
      }
      if (targetTag === 'remote' && (item.mode === 'Online' || item.mode === 'Hybrid')) {
        return true;
      }
      if (targetTag === 'free' && item.fee.toLowerCase().includes('free')) {
        return true;
      }
      if (
        targetTag === 'funded' &&
        (item.fee.toLowerCase().includes('funded') ||
          item.benefits.some((b) => /tuition|stipend|grant|scholarship/i.test(b)))
      ) {
        return true;
      }
      return (
        item.category.toLowerCase().includes(targetTag) ||
        item.title.toLowerCase().includes(targetTag)
      );
    });
  }

  if (params.timeframe && params.timeframe !== 'all') {
    if (params.timeframe === 'today') {
      list = list.filter((item) => getWindowBoundsDays(item, nowMs, 1));
    } else if (params.timeframe === 'week') {
      list = list.filter((item) => getWindowBoundsDays(item, nowMs, 7));
    } else if (params.timeframe === 'month') {
      list = list.filter((item) => getWindowBoundsDays(item, nowMs, 30));
    }
  }

  if (params.location?.trim()) {
    const loc = params.location.trim().toLowerCase();
    list = list.filter(
      (item) =>
        item.location.toLowerCase().includes(loc) ||
        item.institution.toLowerCase().includes(loc) ||
        Boolean(item.opportunity_location?.city?.toLowerCase().includes(loc)) ||
        Boolean(item.opportunity_location?.country?.toLowerCase().includes(loc))
    );
  }

  if (params.institution && params.institution !== 'All') {
    const inst = params.institution.trim().toLowerCase();
    list = list.filter(
      (item) =>
        item.institution.toLowerCase().includes(inst) ||
        item.location.toLowerCase().includes(inst)
    );
  }

  if (params.deadlineWindow && params.deadlineWindow !== 'all') {
    list = list.filter((item) => {
      const info = getOpportunityStatusInfo(item, nowMs);
      if (params.deadlineWindow === 'open') {
        return !info.isClosed && !info.isUpcoming;
      }
      if (params.deadlineWindow === 'today') {
        return !info.isClosed && info.daysUntilDeadline === 0;
      }
      if (params.deadlineWindow === 'week') {
        return (
          !info.isClosed &&
          info.daysUntilDeadline !== null &&
          info.daysUntilDeadline >= 0 &&
          info.daysUntilDeadline <= 7
        );
      }
      if (params.deadlineWindow === 'two_weeks') {
        return (
          !info.isClosed &&
          info.daysUntilDeadline !== null &&
          info.daysUntilDeadline >= 0 &&
          info.daysUntilDeadline <= 14
        );
      }
      if (params.deadlineWindow === 'month') {
        return (
          !info.isClosed &&
          info.daysUntilDeadline !== null &&
          info.daysUntilDeadline >= 0 &&
          info.daysUntilDeadline <= 30
        );
      }
      if (params.deadlineWindow === 'upcoming') {
        return info.isUpcoming;
      }
      if (params.deadlineWindow === 'rolling') {
        return !item.deadline_at;
      }
      return true;
    });
  }

  if (
    (params.locationGroup && params.locationGroup !== 'All') ||
    (params.academicLevel && params.academicLevel !== 'All') ||
    (params.institutionType && params.institutionType !== 'All') ||
    (params.eligibilityFilter && params.eligibilityFilter !== 'All') ||
    (params.fundingType && params.fundingType !== 'All') ||
    (params.experienceLevel && params.experienceLevel !== 'All')
  ) {
    list = list.filter((item) => {
      const facets = deriveOpportunityFacets(item);
      if (
        params.locationGroup &&
        params.locationGroup !== 'All' &&
        !facets.locationGroups.includes(params.locationGroup)
      ) {
        return false;
      }
      if (
        params.academicLevel &&
        params.academicLevel !== 'All' &&
        !facets.academicLevels.includes(params.academicLevel)
      ) {
        return false;
      }
      if (
        params.institutionType &&
        params.institutionType !== 'All' &&
        facets.institutionType !== params.institutionType
      ) {
        return false;
      }
      if (
        params.eligibilityFilter &&
        params.eligibilityFilter !== 'All' &&
        !facets.eligibilityGroups.includes(params.eligibilityFilter)
      ) {
        return false;
      }
      if (
        params.fundingType &&
        params.fundingType !== 'All' &&
        facets.fundingType !== params.fundingType
      ) {
        return false;
      }
      if (
        params.experienceLevel &&
        params.experienceLevel !== 'All' &&
        !facets.experienceLevels.includes(params.experienceLevel)
      ) {
        return false;
      }
      return true;
    });
  }

  if (params.q?.trim()) {
    list = list.filter((item) => opportunityMatchesSearch(item, params.q || ''));
  }

  return list;
}

export function sortOpportunitiesList(
  list: Opportunity[],
  sort: OpportunitySortOption | string = 'closing_soon',
  q = ''
): Opportunity[] {
  const copy = [...list];
  copy.sort((a, b) => {
    if (sort === 'relevance' && q.trim()) {
      const diff = computeSearchRelevanceScore(b, q) - computeSearchRelevanceScore(a, q);
      if (diff !== 0) return diff;
    }

    if (sort === 'recently_added') {
      return Date.parse(b.created_at) - Date.parse(a.created_at);
    }

    if (sort === 'newest') {
      return (
        Date.parse(b.published_at || b.created_at) -
        Date.parse(a.published_at || a.created_at)
      );
    }

    if (sort === 'alphabetical') {
      return a.title.localeCompare(b.title);
    }

    if (sort === 'deadline_furthest') {
      const aOpen = a.status === 'published' ? 0 : 1;
      const bOpen = b.status === 'published' ? 0 : 1;
      if (aOpen !== bOpen) return aOpen - bOpen;
      const aHas = Boolean(a.deadline_at && !Number.isNaN(Date.parse(a.deadline_at)));
      const bHas = Boolean(b.deadline_at && !Number.isNaN(Date.parse(b.deadline_at)));
      if (aHas !== bHas) return aHas ? -1 : 1;
      if (!aHas && !bHas) return 0;
      return Date.parse(b.deadline_at!) - Date.parse(a.deadline_at!);
    }

    if (sort === 'upcoming_start') {
      const aStart = a.start_at ? Date.parse(a.start_at) : Number.MAX_SAFE_INTEGER;
      const bStart = b.start_at ? Date.parse(b.start_at) : Number.MAX_SAFE_INTEGER;
      return aStart - bStart;
    }

    // Default: closing_soon (open first, earliest deadline first, missing deadlines last)
    const aOpen = a.status === 'published' ? 0 : 1;
    const bOpen = b.status === 'published' ? 0 : 1;
    if (aOpen !== bOpen) return aOpen - bOpen;
    const aDead = a.deadline_at ? Date.parse(a.deadline_at) : Number.MAX_SAFE_INTEGER;
    const bDead = b.deadline_at ? Date.parse(b.deadline_at) : Number.MAX_SAFE_INTEGER;
    return aDead - bDead;
  });

  return copy;
}

export function findRelatedOpportunities(
  target: Opportunity,
  catalog: Opportunity[],
  limit = 3,
  nowMs = Date.now()
): Opportunity[] {
  const targetCanonical = normalizeOpportunityCategory(target.category);
  const targetFacets = deriveOpportunityFacets(target);

  const scored = catalog
    .filter((candidate) => {
      if (candidate.id === target.id || candidate.slug === target.slug) return false;
      const info = getOpportunityStatusInfo(candidate, nowMs);
      return !info.isClosed && candidate.status === 'published';
    })
    .map((candidate) => {
      let score = 0;
      if (normalizeOpportunityCategory(candidate.category) === targetCanonical) {
        score += 4;
      }
      const sharedTags = candidate.interest_tags.filter((tag) =>
        target.interest_tags.includes(tag)
      ).length;
      score += sharedTags * 2;

      const candFacets = deriveOpportunityFacets(candidate);
      if (
        candFacets.academicLevels.some((lvl) =>
          targetFacets.academicLevels.includes(lvl)
        )
      ) {
        score += 1;
      }
      if (candFacets.fundingType === targetFacets.fundingType) {
        score += 1;
      }
      if (
        candidate.institution !== 'Multi-institution / Open' &&
        candidate.institution === target.institution
      ) {
        score += 2;
      }
      if (candidate.mode === target.mode) {
        score += 1;
      }
      return { candidate, score };
    })
    .filter((entry) => entry.score >= 3)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((entry) => entry.candidate);
}
