import type {
  BeyondAIAssessment,
  CategoryEntry,
  Opportunity,
  PlatformAnnouncement,
  PublicContributor,
  ReportRecord,
  SourceRegistryEntry,
  StudentProfile,
  SubmissionRecord,
} from '../shared/types.ts';
import {
  INITIAL_ANNOUNCEMENTS,
  INITIAL_CATEGORIES,
  INITIAL_SAMPLE_OPPORTUNITIES,
} from '../server/seedData.ts';

export interface OpportunityQuery {
  q?: string;
  category?: string;
  mode?: string;
  tag?: string;
  location?: string;
  institution?: string;
  deadlineWindow?: string;
  includeClosed?: boolean;
  sort?: string;
}

function queryStaticSamples(params?: OpportunityQuery): Opportunity[] {
  const now = Date.now();
  let list = INITIAL_SAMPLE_OPPORTUNITIES.map((item) => {
    if (
      item.status === 'published' &&
      item.deadline_at &&
      Date.parse(item.deadline_at) < now
    ) {
      return { ...item, status: 'expired' as const };
    }
    return item;
  });

  if (!params?.includeClosed) {
    list = list.filter((o) => o.status === 'published');
  } else {
    list = list.filter(
      (o) =>
        o.status === 'published' ||
        o.status === 'expired' ||
        o.status === 'cancelled'
    );
  }

  if (params?.category && params.category !== 'All') {
    list = list.filter((o) => o.category === params.category);
  }
  if (params?.mode && params.mode !== 'All') {
    list = list.filter((o) => o.mode === params.mode);
  }
  if (params?.tag) {
    list = list.filter((o) => o.interest_tags.includes(params.tag as never));
  }
  if (params?.location) {
    const loc = params.location.toLowerCase();
    list = list.filter((o) => o.location.toLowerCase().includes(loc));
  }
  if (params?.institution && params.institution !== 'All') {
    const inst = params.institution.toLowerCase();
    list = list.filter(
      (o) =>
        o.institution.toLowerCase().includes(inst) ||
        o.location.toLowerCase().includes(inst)
    );
  }
  if (params?.deadlineWindow && params.deadlineWindow !== 'all') {
    list = list.filter((o) => {
      if (params.deadlineWindow === 'rolling') return !o.deadline_at;
      if (!o.deadline_at) return false;
      const ms = Date.parse(o.deadline_at);
      if (Number.isNaN(ms) || ms < now) return false;
      const days = (ms - now) / (1000 * 60 * 60 * 24);
      if (params.deadlineWindow === 'week') return days <= 7;
      if (params.deadlineWindow === 'two_weeks') return days <= 14;
      if (params.deadlineWindow === 'month') return days <= 30;
      return true;
    });
  }
  if (params?.q) {
    const q = params.q.toLowerCase();
    list = list.filter(
      (o) =>
        o.title.toLowerCase().includes(q) ||
        o.summary.toLowerCase().includes(q) ||
        o.organiser.toLowerCase().includes(q) ||
        o.institution.toLowerCase().includes(q) ||
        o.location.toLowerCase().includes(q) ||
        o.category.toLowerCase().includes(q)
    );
  }

  const sort = params?.sort || 'closing_soon';
  list.sort((a, b) => {
    if (sort === 'newest') {
      return (
        Date.parse(b.published_at || b.created_at) -
        Date.parse(a.published_at || a.created_at)
      );
    }
    if (sort === 'upcoming_start') {
      const aTime = a.start_at ? Date.parse(a.start_at) : Number.MAX_SAFE_INTEGER;
      const bTime = b.start_at ? Date.parse(b.start_at) : Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    }
    const aOpen = a.status === 'published' ? 0 : 1;
    const bOpen = b.status === 'published' ? 0 : 1;
    if (aOpen !== bOpen) return aOpen - bOpen;
    const aDead = a.deadline_at ? Date.parse(a.deadline_at) : Number.MAX_SAFE_INTEGER;
    const bDead = b.deadline_at ? Date.parse(b.deadline_at) : Number.MAX_SAFE_INTEGER;
    return aDead - bDead;
  });

  return list;
}

async function parseJsonOrThrow(res: Response, fallbackMsg: string) {
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    throw new Error(
      'This feature requires the Beyond the Classroom backend server.'
    );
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

export async function fetchOpportunities(params?: OpportunityQuery): Promise<Opportunity[]> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set('q', params.q);
  if (params?.category && params.category !== 'All') qs.set('category', params.category);
  if (params?.mode && params.mode !== 'All') qs.set('mode', params.mode);
  if (params?.tag) qs.set('tag', params.tag);
  if (params?.location) qs.set('location', params.location);
  if (params?.institution && params.institution !== 'All') qs.set('institution', params.institution);
  if (params?.deadlineWindow && params.deadlineWindow !== 'all') {
    qs.set('deadlineWindow', params.deadlineWindow);
  }
  if (params?.includeClosed) qs.set('includeClosed', 'true');
  if (params?.sort) qs.set('sort', params.sort);

  const query = qs.toString();
  try {
    const res = await fetch(`/api/opportunities${query ? `?${query}` : ''}`);
    const ct = res.headers.get('content-type') || '';
    if (res.status === 404 || (res.ok && !ct.includes('application/json'))) {
      return queryStaticSamples(params);
    }
    if (!res.ok) {
      throw new Error('Unable to load opportunities right now.');
    }
    const data = (await res.json()) as { opportunities: Opportunity[] };
    return data.opportunities;
  } catch (err) {
    if (err instanceof TypeError) {
      return queryStaticSamples(params);
    }
    throw err;
  }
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

export async function subscribeNewsletter(payload: {
  first_name: string;
  email: string;
  consent: boolean;
}) {
  const res = await fetch('/api/newsletter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return (await parseJsonOrThrow(res, 'Could not subscribe right now.')) as {
    ok: true;
    email: string;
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
}> {
  const res = await fetch('/api/admin/auth-status');
  return parseJsonOrThrow(res, 'Unable to check moderator status.');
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
    published: number;
    expired: number;
    cancelled: number;
    rejected: number;
    archived: number;
    openReports: number;
    contributors: number;
    newsletterCount: number;
  };
  opportunities: Opportunity[];
  submissions: SubmissionRecord[];
  reports: ReportRecord[];
  categories: CategoryEntry[];
  contributors: PublicContributor[];
  announcements: PlatformAnnouncement[];
  source_registry: SourceRegistryEntry[];
  duplicateFlags: Record<string, string[]>;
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
  payload: { action: 'approve' | 'reject'; review_note?: string; featured?: boolean }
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
