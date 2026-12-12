import {
  DEFAULT_OPPORTUNITY_CATEGORIES,
  normalizeOpportunityCategory,
  type AdminAuditEntry,
  type BeyondAIAssessment,
  type CategoryEntry,
  type ChannelConfig,
  type CuratedContentRecord,
  type DiscoveryRunRecord,
  type EmailFrequency,
  type InstitutionEntry,
  type Opportunity,
  type PersonalizedDiscoveryBuckets,
  type PlatformAnnouncement,
  type PublicConfigResponse,
  type PublicContributor,
  type PublicStudentUser,
  type RawDiscoveryRecord,
  type ReportRecord,
  type SeasonalConfig,
  type SourceRegistryEntry,
  type StudentAccountProfile,
  type StudentProfile,
  type SubmissionProposedFields,
  type SubmissionRecord,
  type WaitlistStatus,
  type WaitlistSubscriber,
} from '../shared/types.ts';
import {
  INITIAL_ANNOUNCEMENTS,
  INITIAL_CATEGORIES,
  INITIAL_SAMPLE_OPPORTUNITIES,
  INITIAL_SEASONAL_CONFIG,
} from '../server/seedData.ts';
import {
  fetchChannelConfigFromFirestore,
  fetchCloudOpportunitiesFromFirestore,
  fetchCuratedContentFromFirestore,
  fetchSeasonalConfigFromFirestore,
} from './firebase.ts';
import {
  computeCategoryAndPillarCounts,
  deriveOpportunityFacets,
  filterOpportunitiesList,
  sortOpportunitiesList,
} from './opportunityIntelligence.ts';
import {
  buildPersonalizedDashboard,
  searchInstitutions as searchLocalInstitutions,
} from './personalisation.ts';

export interface OpportunityQuery {
  q?: string;
  pillar?: string;
  category?: string;
  mode?: string;
  tag?: string;
  timeframe?: string;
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
  sort?: string;
  page?: number;
  limit?: number;
}

export interface OpportunityFacetCounts {
  locationGroups: Record<string, number>;
  academicLevels: Record<string, number>;
  institutionTypes: Record<string, number>;
  eligibilityGroups: Record<string, number>;
  fundingTypes: Record<string, number>;
  experienceLevels: Record<string, number>;
}

export interface PaginatedOpportunitiesResponse {
  opportunities: Opportunity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasMore: boolean;
  categoryCounts: Record<string, number>;
  pillarCounts?: Record<string, number>;
  facetCounts: OpportunityFacetCounts;
}

function queryStaticSamplesPaginated(params?: OpportunityQuery): PaginatedOpportunitiesResponse {
  const filtered = filterOpportunitiesList(INITIAL_SAMPLE_OPPORTUNITIES, params || {});
  const sorted = sortOpportunitiesList(
    filtered,
    params?.sort || (params?.q ? 'relevance' : 'closing_soon'),
    params?.q || ''
  );

  const page = Math.max(1, params?.page || 1);
  const limit = params?.limit && params.limit > 0 ? params.limit : Math.max(50, sorted.length);
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * limit;
  const opportunities = sorted.slice(startIdx, startIdx + limit);

  const pool = filterOpportunitiesList(INITIAL_SAMPLE_OPPORTUNITIES, {
    includeClosed: params?.includeClosed,
  });
  const { categoryCounts, pillarCounts } = computeCategoryAndPillarCounts(pool);

  const facetCounts: OpportunityFacetCounts = {
    locationGroups: {},
    academicLevels: {},
    institutionTypes: {},
    eligibilityGroups: {},
    fundingTypes: {},
    experienceLevels: {},
  };

  for (const item of pool) {
    const f = deriveOpportunityFacets(item);
    for (const lg of f.locationGroups) {
      facetCounts.locationGroups[lg] = (facetCounts.locationGroups[lg] || 0) + 1;
    }
    for (const al of f.academicLevels) {
      facetCounts.academicLevels[al] = (facetCounts.academicLevels[al] || 0) + 1;
    }
    facetCounts.institutionTypes[f.institutionType] =
      (facetCounts.institutionTypes[f.institutionType] || 0) + 1;
    for (const eg of f.eligibilityGroups) {
      facetCounts.eligibilityGroups[eg] = (facetCounts.eligibilityGroups[eg] || 0) + 1;
    }
    facetCounts.fundingTypes[f.fundingType] =
      (facetCounts.fundingTypes[f.fundingType] || 0) + 1;
    for (const ex of f.experienceLevels) {
      facetCounts.experienceLevels[ex] = (facetCounts.experienceLevels[ex] || 0) + 1;
    }
  }

  return {
    opportunities,
    total,
    page: safePage,
    limit,
    totalPages,
    hasMore: safePage < totalPages,
    categoryCounts,
    pillarCounts,
    facetCounts,
  };
}

function queryStaticSamples(params?: OpportunityQuery): Opportunity[] {
  return queryStaticSamplesPaginated(params).opportunities;
}

export class BackendUnavailableError extends Error {
  constructor(message = 'Beyond the Classroom Express backend is unavailable on this host.') {
    super(message);
    this.name = 'BackendUnavailableError';
  }
}

async function parseJsonOrThrow(res: Response, fallbackMsg: string) {
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    throw new BackendUnavailableError();
  }
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || fallbackMsg) as Error & {
      fieldErrors?: Record<string, string[]>;
    };
    err.fieldErrors = data.fieldErrors;
    throw err;
  }
  return data;
}

export async function fetchCategories(): Promise<CategoryEntry[]> {
  try {
    const res = await fetch('/api/categories');
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return INITIAL_CATEGORIES;
    }
    const data = (await res.json()) as { categories: CategoryEntry[] };
    return data.categories;
  } catch {
    return INITIAL_CATEGORIES;
  }
}

export async function fetchAnnouncements(): Promise<PlatformAnnouncement[]> {
  try {
    const res = await fetch('/api/announcements');
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return INITIAL_ANNOUNCEMENTS;
    }
    const data = (await res.json()) as { announcements: PlatformAnnouncement[] };
    return data.announcements;
  } catch {
    return INITIAL_ANNOUNCEMENTS;
  }
}

export async function fetchPublicConfig(): Promise<PublicConfigResponse> {
  const defaultCfg: PublicConfigResponse = {
    whatsappConfigured: false,
    whatsappDigits: null,
    whatsappChannelUrl: null,
    xConfigured: false,
    xHandle: null,
    xUrl: null,
    communityTagline: null,
    emailServiceConfigured: false,
    emailSandboxMode: false,
    aiConfigured: false,
    firebaseProjectId: null,
    firebaseDatabaseId: null,
  };

  let backendCfg: PublicConfigResponse | null = null;
  try {
    const res = await fetch('/api/config/public');
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      backendCfg = (await res.json()) as PublicConfigResponse;
    }
  } catch {
    backendCfg = null;
  }

  const cloudCfg = await fetchChannelConfigFromFirestore().catch(() => null);
  if (!backendCfg && !cloudCfg) {
    return defaultCfg;
  }

  const waDigits =
    backendCfg?.whatsappDigits || cloudCfg?.whatsapp_digits || null;
  const waChannelUrl =
    backendCfg?.whatsappChannelUrl || cloudCfg?.whatsapp_channel_url || null;
  const xHandle = backendCfg?.xHandle || cloudCfg?.x_handle || null;
  const xUrl =
    backendCfg?.xUrl ||
    cloudCfg?.x_url ||
    (xHandle ? `https://x.com/${xHandle.replace(/^@+/, '')}` : null);
  const tagline =
    backendCfg?.communityTagline || cloudCfg?.community_tagline || null;

  return {
    ...defaultCfg,
    ...(backendCfg || {}),
    whatsappConfigured: Boolean(waDigits || waChannelUrl),
    whatsappDigits: waDigits,
    whatsappChannelUrl: waChannelUrl,
    xConfigured: Boolean(xHandle || xUrl),
    xHandle,
    xUrl,
    communityTagline: tagline,
  };
}

function buildOpportunitiesQueryString(params?: OpportunityQuery): string {
  const qs = new URLSearchParams();
  if (params?.q) qs.set('q', params.q);
  if (params?.pillar && params.pillar !== 'All' && params.pillar !== 'all') {
    qs.set('pillar', params.pillar);
  }
  if (params?.category && params.category !== 'All') qs.set('category', params.category);
  if (params?.mode && params.mode !== 'All') qs.set('mode', params.mode);
  if (params?.tag) qs.set('tag', params.tag);
  if (params?.timeframe && params.timeframe !== 'all') qs.set('timeframe', params.timeframe);
  if (params?.location) qs.set('location', params.location);
  if (params?.locationGroup && params.locationGroup !== 'All') {
    qs.set('locationGroup', params.locationGroup);
  }
  if (params?.institution && params.institution !== 'All') qs.set('institution', params.institution);
  if (params?.institutionType && params.institutionType !== 'All') {
    qs.set('institutionType', params.institutionType);
  }
  if (params?.academicLevel && params.academicLevel !== 'All') {
    qs.set('academicLevel', params.academicLevel);
  }
  if (params?.eligibilityFilter && params.eligibilityFilter !== 'All') {
    qs.set('eligibilityFilter', params.eligibilityFilter);
  }
  if (params?.deadlineWindow && params.deadlineWindow !== 'all') {
    qs.set('deadlineWindow', params.deadlineWindow);
  }
  if (params?.fundingType && params.fundingType !== 'All') {
    qs.set('fundingType', params.fundingType);
  }
  if (params?.experienceLevel && params.experienceLevel !== 'All') {
    qs.set('experienceLevel', params.experienceLevel);
  }
  if (params?.includeClosed) qs.set('includeClosed', 'true');
  if (params?.sort) qs.set('sort', params.sort);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  return qs.toString();
}

export async function fetchOpportunitiesPaginated(
  params?: OpportunityQuery,
  signal?: AbortSignal
): Promise<PaginatedOpportunitiesResponse> {
  const query = buildOpportunitiesQueryString(params);
  try {
    const res = await fetch(`/api/opportunities${query ? `?${query}` : ''}`, { signal });
    const ct = res.headers.get('content-type') || '';
    if (res.status === 404 || (res.ok && !ct.includes('application/json'))) {
      return queryStaticSamplesPaginated(params);
    }
    if (!res.ok) {
      throw new Error('Unable to load opportunities right now. Please try again.');
    }
    const data = (await res.json()) as Partial<PaginatedOpportunitiesResponse>;
    const opportunities = Array.isArray(data.opportunities) ? data.opportunities : [];
    return {
      opportunities,
      total: typeof data.total === 'number' ? data.total : opportunities.length,
      page: typeof data.page === 'number' ? data.page : 1,
      limit: typeof data.limit === 'number' ? data.limit : Math.max(12, opportunities.length),
      totalPages: typeof data.totalPages === 'number' ? data.totalPages : 1,
      hasMore: Boolean(data.hasMore),
      categoryCounts: data.categoryCounts || {},
      facetCounts: data.facetCounts || {
        locationGroups: {},
        academicLevels: {},
        institutionTypes: {},
        eligibilityGroups: {},
        fundingTypes: {},
        experienceLevels: {},
      },
    };
  } catch (err) {
    if (err instanceof TypeError) {
      return queryStaticSamplesPaginated(params);
    }
    throw err;
  }
}

export async function fetchOpportunities(params?: OpportunityQuery): Promise<Opportunity[]> {
  const res = await fetchOpportunitiesPaginated(params);
  return res.opportunities;
}

export async function fetchOpportunityBySlug(slug: string): Promise<Opportunity> {
  try {
    const res = await fetch(`/api/opportunities/${encodeURIComponent(slug)}`);
    const ct = res.headers.get('content-type') || '';
    if (res.ok && !ct.includes('application/json')) {
      const found = INITIAL_SAMPLE_OPPORTUNITIES.find((o) => o.slug === slug);
      if (!found) throw new Error('NOT_FOUND');
      return found;
    }
    if (res.status === 404) {
      if (!ct.includes('application/json')) {
        const found = INITIAL_SAMPLE_OPPORTUNITIES.find((o) => o.slug === slug);
        if (found) return found;
      }
      throw new Error('NOT_FOUND');
    }
    if (!res.ok) {
      throw new Error('Unable to load opportunity details.');
    }
    const data = (await res.json()) as { opportunity: Opportunity };
    return data.opportunity;
  } catch (err) {
    if (err instanceof TypeError) {
      const found = INITIAL_SAMPLE_OPPORTUNITIES.find((o) => o.slug === slug);
      if (found) return found;
      throw new Error('NOT_FOUND');
    }
    throw err;
  }
}

export interface BeyondAIRequest {
  opportunityId: string;
  mode?: 'assess' | 'chat';
  question?: string;
  studentProfile?: StudentProfile | null;
  extraContext?: string;
  clarificationAnswers?: { question: string; answer: string }[];
}

export async function runBeyondAIAssessment(
  payload: BeyondAIRequest
): Promise<{ assessment: BeyondAIAssessment; answer: string; disclaimer: string }> {
  const p = payload.studentProfile;
  const student_profile =
    p && p.aiConsentGranted
      ? {
          institution: p.institution,
          course: p.course,
          academicLevel: p.academicLevel,
          location: p.location,
          skills: p.skills,
          experienceAreas: p.experienceAreas,
          workExperience: p.workExperience,
          volunteeringExperience: p.volunteeringExperience,
          leadershipExperience: p.leadershipExperience,
          projectsCompleted: p.projectsCompleted,
          certifications: p.certifications,
          achievements: p.achievements,
          portfolioLinks: p.portfolioLinks,
          careerInterests: p.careerInterests,
          extraContext: payload.extraContext || '',
        }
      : payload.extraContext?.trim()
        ? { extraContext: payload.extraContext.trim() }
        : null;

  const res = await fetch('/api/ai/explain', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      opportunity_id: payload.opportunityId,
      mode: payload.mode || 'assess',
      question: payload.question || '',
      student_profile,
      clarification_answers: payload.clarificationAnswers || [],
    }),
  });
  return parseJsonOrThrow(res, 'Could not get a response from Beyond AI.');
}

export async function askOpportunityAssistant(
  opportunityId: string,
  question: string
): Promise<{ answer: string; disclaimer: string }> {
  return runBeyondAIAssessment({ opportunityId, mode: 'chat', question });
}

export interface ExtractedCvProfile {
  institution?: string;
  course?: string;
  academicLevel?: string;
  location?: string;
  skills?: string[];
  workExperience?: string;
  volunteeringExperience?: string;
  leadershipExperience?: string;
  projectsCompleted?: string;
  certifications?: string;
  achievements?: string;
  portfolioLinks?: string;
  careerInterests?: string;
  extractionNotes?: string;
}

export async function parseCvWithConsent(
  cvText: string,
  consent: boolean
): Promise<ExtractedCvProfile> {
  const res = await fetch('/api/ai/parse-cv', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cv_text: cvText, consent }),
  });
  const data = await parseJsonOrThrow(res, 'Could not extract CV fields.');
  return (data.extracted || {}) as ExtractedCvProfile;
}

export interface NewsletterStatusResponse {
  subscribed: boolean;
  subscription: {
    first_name: string;
    email: string;
    categories: string[];
    interests?: string[];
    location?: string;
    frequency: EmailFrequency;
    notify_matching_opportunities?: boolean;
    notify_deadlines?: boolean;
    notify_events?: boolean;
    notify_saved_updates?: boolean;
    notify_weekly_digest?: boolean;
    verified: boolean;
    subscribed_at: string;
    updated_at: string;
  } | null;
}

export async function fetchNewsletterStatus(email: string): Promise<NewsletterStatusResponse> {
  const res = await fetch(`/api/newsletter/status?email=${encodeURIComponent(email)}`);
  return parseJsonOrThrow(res, 'Could not load subscription status.');
}

export async function subscribeNewsletter(payload: {
  first_name: string;
  email: string;
  consent: boolean;
  categories?: string[];
  interests?: string[];
  location?: string;
  frequency?: EmailFrequency;
  notify_matching_opportunities?: boolean;
  notify_deadlines?: boolean;
  notify_events?: boolean;
  notify_saved_updates?: boolean;
  notify_weekly_digest?: boolean;
}) {
  const res = await fetch('/api/newsletter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return (await parseJsonOrThrow(res, 'Could not subscribe right now.')) as {
    ok: true;
    email: string;
    categories: string[];
    interests?: string[];
    location?: string;
    frequency: EmailFrequency;
    verified: boolean;
    subscription?: NonNullable<NewsletterStatusResponse['subscription']>;
    emailServiceConfigured: boolean;
    emailDispatched: boolean;
    message: string;
  };
}

export async function updateNewsletterPreferences(payload: {
  email: string;
  first_name?: string;
  categories?: string[];
  interests?: string[];
  location?: string;
  frequency?: EmailFrequency;
  notify_matching_opportunities?: boolean;
  notify_deadlines?: boolean;
  notify_events?: boolean;
  notify_saved_updates?: boolean;
  notify_weekly_digest?: boolean;
}) {
  const res = await fetch('/api/newsletter', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return (await parseJsonOrThrow(res, 'Could not update preferences right now.')) as {
    ok: true;
    subscription: NonNullable<NewsletterStatusResponse['subscription']>;
    message: string;
  };
}

export async function unsubscribeNewsletter(email: string) {
  const res = await fetch('/api/newsletter', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  return (await parseJsonOrThrow(res, 'Could not unsubscribe right now.')) as {
    ok: true;
    message: string;
  };
}

export async function submitIssueReport(payload: {
  opportunity_id: string;
  reason: string;
  details: string;
}) {
  const res = await fetch('/api/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return (await parseJsonOrThrow(res, 'Could not submit report.')) as {
    ok: true;
    message: string;
  };
}

// Contributor Portal APIs
export async function contributorRegister(payload: {
  name: string;
  email: string;
  organisation: string;
  institution: string;
  password: string;
}): Promise<{ token: string; contributor: PublicContributor }> {
  const res = await fetch('/api/contributor/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Could not create contributor account.');
}

export async function contributorLogin(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; contributor: PublicContributor }> {
  const res = await fetch('/api/contributor/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Sign-in failed.');
}

export async function fetchContributorSubmissions(
  token: string
): Promise<SubmissionRecord[]> {
  const res = await fetch('/api/contributor/submissions', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  const data = await parseJsonOrThrow(res, 'Could not load submissions.');
  return data.submissions as SubmissionRecord[];
}

export async function contributorCreateSubmission(
  token: string,
  payload: Record<string, unknown>
): Promise<{ ok: true; submission: SubmissionRecord; message: string }> {
  const res = await fetch('/api/contributor/submissions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Could not submit opportunity.');
}

export interface DuplicateMatch {
  id: string;
  kind: 'opportunity' | 'submission';
  title: string;
  organiser: string;
  status: string;
  slug?: string;
}

export async function checkContributorDuplicate(
  token: string,
  payload: { title?: string; source_url?: string; registration_url?: string }
): Promise<DuplicateMatch[]> {
  const res = await fetch('/api/contributor/check-duplicate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Could not check duplicates.');
  return (data.matches || []) as DuplicateMatch[];
}

export async function contributorUpdateSubmission(
  token: string,
  id: string,
  payload: Record<string, unknown>
): Promise<{ ok: true; submission: SubmissionRecord; message: string }> {
  const res = await fetch(`/api/contributor/submissions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Could not update submission.');
}

// Admin Moderation APIs
export async function getAdminAuthStatus(): Promise<{
  envConfigured: boolean;
  needsClaim: boolean;
  backendAvailable: boolean;
}> {
  try {
    const res = await fetch('/api/admin/auth-status');
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return { envConfigured: false, needsClaim: false, backendAvailable: false };
    }
    const data = (await res.json()) as { envConfigured: boolean; needsClaim: boolean };
    return { ...data, backendAvailable: true };
  } catch {
    return { envConfigured: false, needsClaim: false, backendAvailable: false };
  }
}

export async function claimAdminPasscode(passcode: string): Promise<string> {
  const res = await fetch('/api/admin/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = await parseJsonOrThrow(res, 'Could not claim passcode.');
  return data.token as string;
}

export async function loginAdmin(passcode: string): Promise<string> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = await parseJsonOrThrow(res, 'Sign-in failed.');
  return data.token as string;
}

export interface AdminOverviewData {
  counts: {
    pendingSubmissions: number;
    updatesRequestedSubmissions: number;
    published: number;
    expired: number;
    cancelled: number;
    rejected: number;
    archived: number;
    openReports: number;
    contributors: number;
    newsletterCount: number;
    waitlistCount?: number;
  };
  opportunities: Opportunity[];
  submissions: SubmissionRecord[];
  reports: ReportRecord[];
  categories: CategoryEntry[];
  contributors: PublicContributor[];
  announcements: PlatformAnnouncement[];
  source_registry: SourceRegistryEntry[];
  duplicateFlags: Record<string, string[]>;
  audit_logs: AdminAuditEntry[];
}

export async function fetchAdminOverview(token: string): Promise<AdminOverviewData> {
  const res = await fetch('/api/admin/overview', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  return parseJsonOrThrow(res, 'Failed to load moderation queue.');
}

export async function adminReviewSubmission(
  token: string,
  id: string,
  payload: {
    action: 'approve' | 'reject' | 'request_updates';
    review_note?: string;
    featured?: boolean;
    proposed_fields?: Partial<SubmissionProposedFields>;
  }
): Promise<{ submission: SubmissionRecord; opportunity?: Opportunity }> {
  const res = await fetch(`/api/admin/submissions/${encodeURIComponent(id)}/review`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Moderation decision failed.');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('btc:opportunities-updated'));
  }
  return data;
}

export async function adminCreateOpportunity(
  token: string,
  payload: Record<string, unknown>
): Promise<Opportunity> {
  const res = await fetch('/api/admin/opportunities', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Failed to create listing.');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('btc:opportunities-updated'));
  }
  return data.opportunity as Opportunity;
}

export async function adminPatchOpportunity(
  token: string,
  id: string,
  payload: Record<string, unknown>
): Promise<Opportunity> {
  const res = await fetch(`/api/admin/opportunities/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Failed to update listing.');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('btc:opportunities-updated'));
  }
  return data.opportunity as Opportunity;
}

export async function adminCreateCategory(
  token: string,
  payload: { name: string; description: string }
): Promise<CategoryEntry> {
  const res = await fetch('/api/admin/categories', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Failed to create category.');
  return data.category as CategoryEntry;
}

export async function adminUpdateCategory(
  token: string,
  id: string,
  payload: { name?: string; description?: string; active?: boolean }
): Promise<CategoryEntry> {
  const res = await fetch(`/api/admin/categories/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Failed to update category.');
  return data.category as CategoryEntry;
}

export async function adminUpdateContributor(
  token: string,
  id: string,
  status: 'approved' | 'pending' | 'suspended'
): Promise<PublicContributor> {
  const res = await fetch(`/api/admin/contributors/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });
  const data = await parseJsonOrThrow(res, 'Failed to update contributor status.');
  return data.contributor as PublicContributor;
}

export async function adminCreateAnnouncement(
  token: string,
  payload: { title: string; body: string }
): Promise<PlatformAnnouncement> {
  const res = await fetch('/api/admin/announcements', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Failed to post announcement.');
  return data.announcement as PlatformAnnouncement;
}

export async function adminUpdateAnnouncement(
  token: string,
  id: string,
  active: boolean
): Promise<PlatformAnnouncement> {
  const res = await fetch(`/api/admin/announcements/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ active }),
  });
  const data = await parseJsonOrThrow(res, 'Failed to update announcement.');
  return data.announcement as PlatformAnnouncement;
}

export async function adminUpdateReport(
  token: string,
  id: string,
  status: 'open' | 'resolved' | 'dismissed'
): Promise<ReportRecord> {
  const res = await fetch(`/api/admin/reports/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });
  const data = await parseJsonOrThrow(res, 'Failed to update report.');
  return data.report as ReportRecord;
}

export interface IngestionPreviewResult {
  extractorMode: 'gemini-structured' | 'heuristic-fallback';
  sourceChannel: string;
  preview: {
    title: string;
    category: string;
    organiser: string;
    institution: string;
    location: string;
    mode: 'Physical' | 'Online' | 'Hybrid';
    eligibility: string;
    deadline_note: string;
    fee: string;
    source_url: string;
    registration_url: string;
    summary: string;
    description: string;
    missingOrAmbiguousFields: string[];
  };
}

export async function adminPreviewIngestion(
  token: string,
  payload: { raw_text: string; source_channel?: string }
): Promise<IngestionPreviewResult> {
  const res = await fetch('/api/admin/ingestion-preview', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Failed to extract announcement preview.');
}

export async function adminQueueIngestionDraft(
  token: string,
  payload: Record<string, unknown>
): Promise<SubmissionRecord> {
  const res = await fetch('/api/admin/ingestion-queue', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Failed to queue extracted draft for review.');
  return data.submission as SubmissionRecord;
}

// ============================================================
// PHASE 1: WAITLIST, ADMIN SUBSCRIBERS, STUDENT AUTH & PERSONALISATION
// ============================================================

export interface WaitlistSignupResponse {
  ok: true;
  subscriber: {
    id: string;
    full_name: string;
    email: string;
    institution: string;
    categories?: string[];
    interests?: string[];
    marketing_consent: boolean;
    status: WaitlistStatus;
    created_at: string;
  };
  matchedOpportunitiesCount?: number;
  emailServiceConfigured?: boolean;
  emailDispatched?: boolean;
  message: string;
}

export async function submitWaitlistSignup(payload: {
  full_name: string;
  email: string;
  institution?: string;
  country?: string;
  state?: string;
  city?: string;
  categories?: string[];
  interests?: string[];
  marketing_consent?: boolean;
  source?: string;
}): Promise<WaitlistSignupResponse> {
  const res = await fetch('/api/waitlist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Unable to join the waitlist right now. Please try again.');
}

export interface AdminSubscribersResponse {
  counts: {
    waitlistTotal: number;
    activeWaitlist: number;
    marketingOptInWaitlist: number;
    newsletterTotal: number;
  };
  waitlist: WaitlistSubscriber[];
  newsletter: {
    id: string;
    first_name: string;
    email: string;
    consent: boolean;
    categories: string[];
    frequency: EmailFrequency;
    verified: boolean;
    source: string;
    subscribed_at: string;
  }[];
  duplicateEmails: string[];
  invalidIds: string[];
}

export async function fetchAdminSubscribers(
  token: string,
  params?: { q?: string; status?: string; fromDate?: string; toDate?: string }
): Promise<AdminSubscribersResponse> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set('q', params.q);
  if (params?.status && params.status !== 'all') qs.set('status', params.status);
  if (params?.fromDate) qs.set('fromDate', params.fromDate);
  if (params?.toDate) qs.set('toDate', params.toDate);
  const res = await fetch(`/api/admin/subscribers${qs.toString() ? `?${qs.toString()}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  return parseJsonOrThrow(res, 'Failed to load subscribers.');
}

export async function adminUpdateWaitlistStatus(
  token: string,
  id: string,
  status: WaitlistStatus
): Promise<WaitlistSubscriber> {
  const res = await fetch(`/api/admin/subscribers/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });
  const data = await parseJsonOrThrow(res, 'Failed to update subscriber status.');
  return data.subscriber as WaitlistSubscriber;
}

export async function downloadAdminSubscribersCsv(
  token: string,
  type: 'waitlist' | 'newsletter' = 'waitlist'
): Promise<string> {
  const res = await fetch(`/api/admin/subscribers/export?type=${encodeURIComponent(type)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  if (!res.ok) throw new Error('Failed to export subscribers CSV.');
  return res.text();
}

export interface AdminDigestDispatchSummary {
  dryRun: boolean;
  emailServiceConfigured: boolean;
  totalSubscribers: number;
  eligibleCount: number;
  sentCount: number;
  skippedCooldown: number;
  skippedEmpty: number;
  skippedConsent: number;
  failedCount: number;
  details: {
    email: string;
    first_name: string;
    frequency: string;
    matchedCount: number;
    status: string;
    reason: string;
  }[];
}

export async function fetchAdminDigestPreview(
  token: string,
  ignoreCooldown = false
): Promise<AdminDigestDispatchSummary> {
  const res = await fetch(
    `/api/admin/digest/preview${ignoreCooldown ? '?ignoreCooldown=true' : ''}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  return parseJsonOrThrow(res, 'Failed to preview digest dispatch.');
}

export async function adminSendDigest(
  token: string,
  ignoreCooldown = false
): Promise<AdminDigestDispatchSummary> {
  const res = await fetch('/api/admin/digest/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ignoreCooldown }),
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  return parseJsonOrThrow(res, 'Failed to trigger digest dispatch.');
}

export type { AdminAnalyticsData } from './adminAnalytics.ts';
import type { AdminAnalyticsData } from './adminAnalytics.ts';

export async function fetchAdminAnalytics(token: string): Promise<AdminAnalyticsData> {
  const res = await fetch('/api/admin/analytics', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  return parseJsonOrThrow(res, 'Failed to load backend analytics.');
}

export async function registerStudentAccount(payload: {
  full_name: string;
  email: string;
  password: string;
  institution?: string;
  institution_id?: string;
  institution_country?: string;
  institution_state?: string;
  institution_city?: string;
  location_country?: string;
  location_state?: string;
  location_city?: string;
  interests?: string[];
  custom_interests?: string[];
  marketing_consent?: boolean;
  onboarding_completed?: boolean;
  onboarding_step?: number;
}): Promise<{ token: string; user: PublicStudentUser }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Could not create your BTC student account.');
}

export async function loginStudentAccount(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: PublicStudentUser }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Sign-in failed.');
}

export async function fetchCurrentStudentAccount(
  token: string
): Promise<PublicStudentUser> {
  const res = await fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  const data = await parseJsonOrThrow(res, 'Could not verify student session.');
  return data.user as PublicStudentUser;
}

export async function saveStudentOnboardingOrProfile(
  token: string,
  payload: Partial<StudentAccountProfile> & { full_name?: string }
): Promise<PublicStudentUser> {
  const res = await fetch('/api/users/me/onboarding', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  const data = await parseJsonOrThrow(res, 'Could not save your profile preferences.');
  return data.user as PublicStudentUser;
}

export async function fetchInstitutionsCatalog(
  q = '',
  country = ''
): Promise<InstitutionEntry[]> {
  try {
    const qs = new URLSearchParams();
    if (q.trim()) qs.set('q', q.trim());
    if (country.trim()) qs.set('country', country.trim());
    const res = await fetch(`/api/institutions${qs.toString() ? `?${qs.toString()}` : ''}`);
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return searchLocalInstitutions(q, country);
    }
    const data = (await res.json()) as { institutions?: InstitutionEntry[] };
    return Array.isArray(data.institutions)
      ? data.institutions
      : searchLocalInstitutions(q, country);
  } catch {
    return searchLocalInstitutions(q, country);
  }
}

export interface PersonalizedFeedResponse {
  buckets: PersonalizedDiscoveryBuckets;
  activeContext: {
    interestsCount: number;
    institution: string;
    country: string;
    state: string;
    city: string;
    usedDeviceLocation: boolean;
  };
}

export async function fetchPersonalizedDiscovery(params: {
  token?: string | null;
  interests?: string[];
  customInterests?: string[];
  institution?: string;
  country?: string;
  state?: string;
  city?: string;
  lat?: number | null;
  lng?: number | null;
  radiusKm?: number;
}): Promise<PersonalizedFeedResponse> {
  const qs = new URLSearchParams();
  if (params.interests?.length) qs.set('interests', params.interests.join(','));
  if (params.customInterests?.length) {
    qs.set('customInterests', params.customInterests.join(','));
  }
  if (params.institution) qs.set('institution', params.institution);
  if (params.country) qs.set('country', params.country);
  if (params.state) qs.set('state', params.state);
  if (params.city) qs.set('city', params.city);
  if (typeof params.lat === 'number' && typeof params.lng === 'number') {
    qs.set('lat', String(params.lat));
    qs.set('lng', String(params.lng));
  }
  if (params.radiusKm) qs.set('radiusKm', String(params.radiusKm));

  const fallbackResult = (): PersonalizedFeedResponse => ({
    buckets: buildPersonalizedDashboard(
      INITIAL_SAMPLE_OPPORTUNITIES.filter((o) => o.status === 'published'),
      {
        interests: params.interests || [],
        customInterests: params.customInterests || [],
        institution: params.institution || '',
        country: params.country || '',
        state: params.state || '',
        city: params.city || '',
        userLat: params.lat ?? null,
        userLng: params.lng ?? null,
        radiusKm: params.radiusKm,
      }
    ),
    activeContext: {
      interestsCount:
        (params.interests?.length || 0) + (params.customInterests?.length || 0),
      institution: params.institution || '',
      country: params.country || '',
      state: params.state || '',
      city: params.city || '',
      usedDeviceLocation:
        typeof params.lat === 'number' && typeof params.lng === 'number',
    },
  });

  try {
    const res = await fetch(
      `/api/opportunities/personalized${qs.toString() ? `?${qs.toString()}` : ''}`,
      {
        headers: params.token
          ? { Authorization: `Bearer ${params.token}` }
          : undefined,
      }
    );
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return fallbackResult();
    }
    return (await res.json()) as PersonalizedFeedResponse;
  } catch {
    return fallbackResult();
  }
}

export interface SeasonalShowcaseResponse {
  config: SeasonalConfig;
  santasPicks: Opportunity[];
  decemberEvents: Opportunity[];
}

function buildFallbackSeasonalShowcase(
  configOverride?: SeasonalConfig | null,
  cloudOpps?: Partial<Opportunity>[]
): SeasonalShowcaseResponse {
  const cloudById = new Map((cloudOpps || []).map((o) => [o.id, o]));
  const merged = INITIAL_SAMPLE_OPPORTUNITIES.map((sample) => {
    const cloud = cloudById.get(sample.id);
    return cloud ? ({ ...sample, ...cloud } as Opportunity) : sample;
  }).filter((o) => o.status === 'published');

  const santasPicks = merged
    .filter((o) => Boolean(o.is_santas_pick || o.featured))
    .slice(0, 6);

  const decemberEvents = merged
    .filter((o) => {
      const checkDate = (iso: string | null) => {
        if (!iso) return false;
        const d = new Date(iso);
        return !Number.isNaN(d.getTime()) && d.getUTCMonth() === 11;
      };
      return checkDate(o.start_at) || checkDate(o.deadline_at);
    })
    .slice(0, 6);

  return {
    config: configOverride || INITIAL_SEASONAL_CONFIG,
    santasPicks,
    decemberEvents,
  };
}

export async function fetchSeasonalShowcase(): Promise<SeasonalShowcaseResponse> {
  try {
    const res = await fetch('/api/seasonal');
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      return (await res.json()) as SeasonalShowcaseResponse;
    }
  } catch {
    // Fall back to Firestore + curated local index on static hosting
  }
  const [cloudCfg, cloudOpps] = await Promise.all([
    fetchSeasonalConfigFromFirestore(),
    fetchCloudOpportunitiesFromFirestore(),
  ]);
  return buildFallbackSeasonalShowcase(cloudCfg, cloudOpps);
}

export interface CuratedContentFeedResponse {
  announcements: PlatformAnnouncement[];
  articles: CuratedContentRecord[];
  events: CuratedContentRecord[];
  resources: CuratedContentRecord[];
  editorialAnnouncements: CuratedContentRecord[];
}

export async function fetchCuratedContentFeed(): Promise<CuratedContentFeedResponse> {
  try {
    const res = await fetch('/api/content');
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      return (await res.json()) as CuratedContentFeedResponse;
    }
  } catch {
    // Fallback to Firestore
  }
  const cloudItems = await fetchCuratedContentFromFirestore(false);
  return {
    announcements: INITIAL_ANNOUNCEMENTS,
    articles: cloudItems.filter((c) => c.kind === 'article'),
    events: cloudItems.filter((c) => c.kind === 'event'),
    resources: cloudItems.filter((c) => c.kind === 'resource'),
    editorialAnnouncements: cloudItems.filter((c) => c.kind === 'announcement'),
  };
}

export interface AdminDiscoveryOverview {
  sources: SourceRegistryEntry[];
  discoveries: RawDiscoveryRecord[];
  runs: DiscoveryRunRecord[];
  seasonal_config: SeasonalConfig;
  curated_content: CuratedContentRecord[];
}

export async function fetchAdminDiscoveryOverview(
  token: string
): Promise<AdminDiscoveryOverview> {
  const res = await fetch('/api/admin/discovery', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  return parseJsonOrThrow(res, 'Failed to load discovery engine status.');
}

export async function adminCreateSource(
  token: string,
  payload: Record<string, unknown>
): Promise<SourceRegistryEntry> {
  const res = await fetch('/api/admin/sources', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Failed to add discovery source.');
  return data.source as SourceRegistryEntry;
}

export async function adminPatchSource(
  token: string,
  id: string,
  payload: Record<string, unknown>
): Promise<SourceRegistryEntry> {
  const res = await fetch(`/api/admin/sources/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Failed to update discovery source.');
  return data.source as SourceRegistryEntry;
}

export async function adminDeleteSource(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/admin/sources/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseJsonOrThrow(res, 'Failed to remove source.');
}

export async function adminCheckSource(
  token: string,
  id: string
): Promise<{
  source: SourceRegistryEntry;
  result: { newDiscoveries: number; duplicatesSkipped: number; autoPublished?: number; error?: string };
}> {
  const res = await fetch(`/api/admin/sources/${encodeURIComponent(id)}/check`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonOrThrow(res, 'Source check failed.');
}

export async function adminRunDiscoveryCycle(token: string): Promise<DiscoveryRunRecord> {
  const res = await fetch('/api/admin/discovery/run', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonOrThrow(res, 'Could not start discovery cycle.');
  return data.run as DiscoveryRunRecord;
}

export interface ScoutOpportunitiesResponse {
  ok: true;
  configured: boolean;
  query: string;
  scoutedCount: number;
  autoPublishedCount: number;
  duplicatesSkipped: number;
  discoveries: RawDiscoveryRecord[];
  groundSources: { title: string; url: string }[];
  errors: string[];
}

export async function adminScoutOpportunities(
  token: string,
  payload: { query: string; categoryHint?: string; autoPublish?: boolean }
): Promise<ScoutOpportunitiesResponse> {
  const res = await fetch('/api/admin/discovery/scout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = (await parseJsonOrThrow(
    res,
    'Could not complete live AI web scout.'
  )) as ScoutOpportunitiesResponse;
  if (typeof window !== 'undefined' && data.autoPublishedCount > 0) {
    window.dispatchEvent(new Event('btc:opportunities-updated'));
  }
  return data;
}

export interface DiscoveryTransparencyData {
  activeFeedsCount: number;
  totalSourcesCount: number;
  verifiedPublishedCount: number;
  activeCategoriesCount: number;
  aiScoutEnabled: boolean;
  lastDiscoveryRunAt: string | null;
  feedSources: {
    name: string;
    organisation: string;
    source_category: string;
    access_method: string;
  }[];
  verificationPipeline: { step: string; detail: string }[];
}

export async function fetchDiscoveryTransparency(): Promise<DiscoveryTransparencyData> {
  try {
    const res = await fetch('/api/discovery/transparency');
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      return (await res.json()) as DiscoveryTransparencyData;
    }
  } catch {
    // Fallback summary when API route is unavailable
  }
  return {
    activeFeedsCount: 7,
    totalSourcesCount: 8,
    verifiedPublishedCount: INITIAL_SAMPLE_OPPORTUNITIES.filter((o) => o.status === 'published').length,
    activeCategoriesCount: 12,
    aiScoutEnabled: true,
    lastDiscoveryRunAt: null,
    feedSources: [
      { name: 'Opportunity Desk Global RSS', organisation: 'Opportunity Desk', source_category: 'opportunity_platform', access_method: 'rss' },
      { name: 'Opportunities For Africans Feed', organisation: 'Opportunities For Africans', source_category: 'opportunity_platform', access_method: 'rss' },
      { name: 'Devpost Public Hackathons RSS', organisation: 'Devpost', source_category: 'events_community', access_method: 'rss' },
      { name: 'Wikimedia Diff & Community Grants Feed', organisation: 'Wikimedia Foundation', source_category: 'events_community', access_method: 'rss' },
      { name: 'Major League Hacking Student Events Feed', organisation: 'Major League Hacking', source_category: 'events_community', access_method: 'rss' },
      { name: 'YouthOpportunities Global Feed', organisation: 'YouthOpportunities', source_category: 'opportunity_platform', access_method: 'rss' },
      { name: 'University of Lagos Official Notices', organisation: 'University of Lagos', source_category: 'official', access_method: 'rss' },
    ],
    verificationPipeline: [
      { step: 'Official Portal & SSRF Guard', detail: 'Rejects unverified hosts and confirms direct https:// official sources.' },
      { step: 'Live Link Reachability', detail: 'Follows redirects safely and probes target portals before publishing.' },
      { step: 'Deadline & Rollover Sanity', detail: 'Flags expired windows automatically and keeps rolling cycles honest.' },
      { step: 'Anti-Scam Heuristic Screen', detail: 'Blocks suspicious upfront-payment or personal-account traps automatically.' },
      { step: 'Multi-Factor Deduplication', detail: 'Matches canonical URLs and title tokens so feeds stay sharp and clutter-free.' },
    ],
  };
}

export async function adminDecideDiscovery(
  token: string,
  id: string,
  payload: {
    action: 'publish' | 'verify' | 'reject' | 'suspend';
    review_note?: string;
    featured?: boolean;
    is_santas_pick?: boolean;
    edited_fields?: Record<string, unknown>;
  }
): Promise<{ discovery: RawDiscoveryRecord; opportunity?: Opportunity }> {
  const res = await fetch(`/api/admin/discoveries/${encodeURIComponent(id)}/decision`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Discovery decision failed.');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('btc:opportunities-updated'));
  }
  return data as { discovery: RawDiscoveryRecord; opportunity?: Opportunity };
}

export async function adminUpdateSeasonalConfig(
  token: string,
  payload: Partial<SeasonalConfig>
): Promise<SeasonalConfig> {
  const res = await fetch('/api/admin/seasonal', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Failed to update seasonal showcase.');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('btc:seasonal-updated'));
  }
  return data.config as SeasonalConfig;
}

export async function adminCreateCuratedContent(
  token: string,
  payload: {
    kind: CuratedContentRecord['kind'];
    title: string;
    summary: string;
    url: string;
    tag?: string;
    published_date?: string | null;
    active?: boolean;
  }
): Promise<CuratedContentRecord> {
  const res = await fetch('/api/admin/content', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Failed to create curated content item.');
  return data.item as CuratedContentRecord;
}

export async function adminDeleteCuratedContent(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/admin/content/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseJsonOrThrow(res, 'Failed to delete curated content item.');
}

export async function adminSendWaitlistBroadcast(
  token: string,
  payload: {
    subject: string;
    headline: string;
    message: string;
    ctaLabel?: string;
    ctaUrl?: string;
    audience?: 'opted_in' | 'all_active';
    festiveTheme?: boolean;
    extraRecipients?: {
      email: string;
      name?: string;
      marketing_consent?: boolean;
    }[];
  }
): Promise<{
  ok: true;
  emailServiceConfigured: boolean;
  dryRun: boolean;
  totalTargets: number;
  sentCount: number;
  failedCount: number;
  errorsSample?: string[];
}> {
  const res = await fetch('/api/admin/waitlist/broadcast', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Failed to send announcement email blast.');
}

export interface AdminSystemStatus {
  isVercel: boolean;
  appUrl: string;
  firebaseConfigured: boolean;
  firebaseProjectId: string | null;
  firebaseDatabaseId: string | null;
  emailServiceConfigured: boolean;
  emailProvider?: 'gmail' | 'resend' | 'none';
  gmailConfigured?: boolean;
  resendConfigured?: boolean;
  fromEmail: string;
  emailSandboxMode: boolean;
  aiConfigured: boolean;
  adminPasscodeEnvConfigured: boolean;
  cronSecretConfigured: boolean;
  whatsappConfigured: boolean;
  xConfigured: boolean;
  storeCounts: {
    opportunities: number;
    publishedOpportunities: number;
    waitlist: number;
    newsletter: number;
    users: number;
    sources: number;
  };
}

export async function fetchAdminSystemStatus(
  token: string
): Promise<AdminSystemStatus> {
  const res = await fetch('/api/admin/system-status', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  return parseJsonOrThrow(res, 'Failed to load backend system status.');
}

export async function fetchAdminChannelConfig(
  token: string
): Promise<ChannelConfig> {
  const res = await fetch('/api/admin/channels', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  const data = await parseJsonOrThrow(res, 'Failed to load community channel settings.');
  return data.channel_config as ChannelConfig;
}

export async function adminSaveChannelConfig(
  token: string,
  payload: ChannelConfig
): Promise<ChannelConfig> {
  const res = await fetch('/api/admin/channels', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow(res, 'Failed to save community channel settings.');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('btc:channels-updated'));
  }
  return data.channel_config as ChannelConfig;
}

export async function adminSendTestEmail(
  token: string,
  payload: { to: string; recipientName?: string }
): Promise<{
  ok: boolean;
  id?: string | null;
  provider?: 'gmail' | 'resend' | 'none';
  to?: string;
  from?: string;
  sandboxMode?: boolean;
  error?: string;
}> {
  const res = await fetch('/api/admin/email/test', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    throw new BackendUnavailableError();
  }
  const data = (await res.json()) as {
    ok: boolean;
    id?: string | null;
    provider?: 'gmail' | 'resend' | 'none';
    to?: string;
    from?: string;
    sandboxMode?: boolean;
    error?: string;
  };
  if (!res.ok) {
    return {
      ok: false,
      provider: data.provider,
      from: data.from,
      sandboxMode: data.sandboxMode,
      error: data.error || `Email provider returned HTTP ${res.status}`,
    };
  }
  return data;
}

export interface LiveScoutResponse {
  configured: boolean;
  cached?: boolean;
  query: string;
  scoutedCount: number;
  autoPublishedCount: number;
  matchedOpportunities: Opportunity[];
  groundSources: { title: string; url: string }[];
  message?: string;
}

export async function liveScoutOpportunities(payload: {
  query: string;
  location?: string;
  category?: string;
}): Promise<LiveScoutResponse> {
  const res = await fetch('/api/opportunities/live-scout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, 'Live web search is unavailable right now.');
}


