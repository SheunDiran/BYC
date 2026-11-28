import type {
  Opportunity,
  ReportRecord,
  SourceRegistryEntry,
  SubmissionRecord,
} from '../shared/types.ts';
import { INITIAL_SAMPLE_OPPORTUNITIES } from '../server/seedData.ts';

interface OpportunityQuery {
  q?: string;
  category?: string;
  mode?: string;
  tag?: string;
  location?: string;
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
  if (params?.q) {
    const q = params.q.toLowerCase();
    list = list.filter(
      (o) =>
        o.title.toLowerCase().includes(q) ||
        o.summary.toLowerCase().includes(q) ||
        o.organiser.toLowerCase().includes(q) ||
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
      'This feature requires the Beyond the Classroom backend server (not available on static-only hosting).'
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

export async function fetchOpportunities(params?: OpportunityQuery): Promise<Opportunity[]> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set('q', params.q);
  if (params?.category && params.category !== 'All') qs.set('category', params.category);
  if (params?.mode && params.mode !== 'All') qs.set('mode', params.mode);
  if (params?.tag) qs.set('tag', params.tag);
  if (params?.location) qs.set('location', params.location);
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

export async function submitOpportunity(payload: Record<string, unknown>) {
  const res = await fetch('/api/submissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await parseJsonOrThrow(res, 'Could not post opportunity.')) as {
    ok: true;
    id: string;
    slug?: string;
    status: string;
    opportunity?: Opportunity;
    message: string;
  };
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('btc:opportunities-updated'));
  }
  return data;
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
    pending: number;
    published: number;
    expired: number;
    cancelled: number;
    rejected: number;
    archived: number;
    openReports: number;
  };
  opportunities: Opportunity[];
  submissions: SubmissionRecord[];
  reports: ReportRecord[];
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
  return data.opportunity as Opportunity;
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
