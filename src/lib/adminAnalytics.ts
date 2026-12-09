import type {
  ContributorAccount,
  NewsletterSubscription,
  Opportunity,
  ReportRecord,
  StoredStudentUser,
  SubmissionRecord,
  WaitlistSubscriber,
} from '../shared/types.ts';

export interface AnalyticsCountBucket {
  label: string;
  count: number;
}

export interface AnalyticsInstitutionBucket {
  label: string;
  waitlistCount: number;
  studentCount: number;
  total: number;
}

export interface AnalyticsTrendPoint {
  date: string;
  count: number;
}

export interface AdminAnalyticsData {
  generatedAt: string;
  summary: {
    waitlistTotal: number;
    activeWaitlist: number;
    invitedWaitlist: number;
    convertedWaitlist: number;
    unsubscribedWaitlist: number;
    marketingOptInCount: number;
    marketingOptInRate: number;
    newsletterTotal: number;
    verifiedNewsletterCount: number;
    studentAccountsTotal: number;
    onboardingCompletedCount: number;
    contributorsTotal: number;
    approvedContributors: number;
    opportunitiesTotal: number;
    publishedOpportunities: number;
    verifiedOpportunities: number;
    sampleOpportunities: number;
    expiredOpportunities: number;
    pendingSubmissions: number;
    updatesRequestedSubmissions: number;
    openReports: number;
  };
  waitlistTrendLast14Days: AnalyticsTrendPoint[];
  waitlistBySource: AnalyticsCountBucket[];
  topInstitutions: AnalyticsInstitutionBucket[];
  topInterests: AnalyticsCountBucket[];
  topLocations: AnalyticsCountBucket[];
  opportunitiesByCategory: AnalyticsCountBucket[];
  opportunitiesByMode: AnalyticsCountBucket[];
  submissionFunnel: { status: string; count: number }[];
}

export interface AnalyticsInputStore {
  waitlist_subscribers: WaitlistSubscriber[];
  newsletter: NewsletterSubscription[];
  users: StoredStudentUser[];
  contributors: ContributorAccount[];
  opportunities: Opportunity[];
  submissions: SubmissionRecord[];
  reports: ReportRecord[];
}

function toWatDayKey(isoString: string | undefined | null): string | null {
  if (!isoString) return null;
  const parsed = Date.parse(isoString);
  if (Number.isNaN(parsed)) return null;
  // Shift by +1h for Africa/Lagos (WAT)
  const watDate = new Date(parsed + 60 * 60 * 1000);
  return watDate.toISOString().slice(0, 10);
}

function getLastNDaysWatKeys(days: number, now = new Date()): string[] {
  const keys: string[] = [];
  const baseMs = now.getTime() + 60 * 60 * 1000;
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(baseMs - i * 24 * 60 * 60 * 1000);
    keys.push(d.toISOString().slice(0, 10));
  }
  return keys;
}

function incrementCountMap(map: Map<string, number>, rawLabel: string | undefined | null, fallback?: string) {
  const trimmed = typeof rawLabel === 'string' ? rawLabel.trim() : '';
  const key = trimmed || fallback || '';
  if (!key) return;
  map.set(key, (map.get(key) || 0) + 1);
}

function sortBucketsDesc(map: Map<string, number>, limitCount?: number): AnalyticsCountBucket[] {
  const sorted = Array.from(map.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  return typeof limitCount === 'number' ? sorted.slice(0, limitCount) : sorted;
}

export function computeAdminAnalytics(
  store: AnalyticsInputStore,
  now = new Date()
): AdminAnalyticsData {
  const waitlist = Array.isArray(store.waitlist_subscribers) ? store.waitlist_subscribers : [];
  const newsletter = Array.isArray(store.newsletter) ? store.newsletter : [];
  const users = Array.isArray(store.users) ? store.users : [];
  const contributors = Array.isArray(store.contributors) ? store.contributors : [];
  const opportunities = Array.isArray(store.opportunities) ? store.opportunities : [];
  const submissions = Array.isArray(store.submissions) ? store.submissions : [];
  const reports = Array.isArray(store.reports) ? store.reports : [];

  const activeWaitlist = waitlist.filter((w) => w.status === 'active').length;
  const invitedWaitlist = waitlist.filter((w) => w.status === 'invited').length;
  const convertedWaitlist = waitlist.filter((w) => w.status === 'converted').length;
  const unsubscribedWaitlist = waitlist.filter((w) => w.status === 'unsubscribed').length;
  const marketingOptInCount = waitlist.filter((w) => Boolean(w.marketing_consent)).length;
  const marketingOptInRate =
    waitlist.length > 0 ? Math.round((marketingOptInCount / waitlist.length) * 1000) / 10 : 0;

  const verifiedNewsletterCount = newsletter.filter((n) => Boolean(n.verified)).length;
  const onboardingCompletedCount = users.filter((u) => Boolean(u.profile?.onboarding_completed)).length;
  const approvedContributors = contributors.filter((c) => c.status === 'approved').length;

  const publishedOpportunities = opportunities.filter((o) => o.status === 'published').length;
  const verifiedOpportunities = opportunities.filter(
    (o) => o.status === 'published' && !o.is_sample && Boolean(o.verified_at)
  ).length;
  const sampleOpportunities = opportunities.filter((o) => Boolean(o.is_sample)).length;
  const expiredOpportunities = opportunities.filter((o) => o.status === 'expired').length;

  const pendingSubmissions = submissions.filter((s) => s.status === 'pending').length;
  const updatesRequestedSubmissions = submissions.filter((s) => s.status === 'updates_requested').length;
  const openReports = reports.filter((r) => r.status === 'open').length;

  // 14-day waitlist trend (WAT calendar days)
  const dayKeys = getLastNDaysWatKeys(14, now);
  const dayCounts = new Map<string, number>(dayKeys.map((k) => [k, 0]));
  for (const w of waitlist) {
    const dayKey = toWatDayKey(w.created_at);
    if (dayKey && dayCounts.has(dayKey)) {
      dayCounts.set(dayKey, (dayCounts.get(dayKey) || 0) + 1);
    }
  }
  const waitlistTrendLast14Days: AnalyticsTrendPoint[] = dayKeys.map((date) => ({
    date,
    count: dayCounts.get(date) || 0,
  }));

  // Waitlist by source
  const sourceMap = new Map<string, number>();
  for (const w of waitlist) {
    incrementCountMap(sourceMap, w.source, 'landing_waitlist');
  }

  // Top institutions (waitlist + student accounts)
  const instMap = new Map<string, { waitlistCount: number; studentCount: number }>();
  const ensureInst = (rawName: string | undefined | null) => {
    const label = typeof rawName === 'string' ? rawName.trim() : '';
    if (!label) return null;
    const existing = instMap.get(label) || { waitlistCount: 0, studentCount: 0 };
    instMap.set(label, existing);
    return existing;
  };
  for (const w of waitlist) {
    const entry = ensureInst(w.institution);
    if (entry) entry.waitlistCount += 1;
  }
  for (const u of users) {
    const entry = ensureInst(u.profile?.institution);
    if (entry) entry.studentCount += 1;
  }
  const topInstitutions: AnalyticsInstitutionBucket[] = Array.from(instMap.entries())
    .map(([label, counts]) => ({
      label,
      waitlistCount: counts.waitlistCount,
      studentCount: counts.studentCount,
      total: counts.waitlistCount + counts.studentCount,
    }))
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label))
    .slice(0, 10);

  // Top student interests (standard + custom interests across student accounts and waitlist preferences)
  const interestMap = new Map<string, number>();
  for (const u of users) {
    const combined = [
      ...(Array.isArray(u.profile?.interests) ? u.profile.interests : []),
      ...(Array.isArray(u.profile?.custom_interests) ? u.profile.custom_interests : []),
    ];
    const seenForUser = new Set<string>();
    for (const rawInterest of combined) {
      const cleaned = typeof rawInterest === 'string' ? rawInterest.trim() : '';
      if (!cleaned) continue;
      const lower = cleaned.toLowerCase();
      if (seenForUser.has(lower)) continue;
      seenForUser.add(lower);
      interestMap.set(cleaned, (interestMap.get(cleaned) || 0) + 1);
    }
  }
  for (const w of waitlist) {
    const combined = [
      ...(Array.isArray(w.categories) ? w.categories : []),
      ...(Array.isArray(w.interests) ? w.interests : []),
    ];
    const seenForSubscriber = new Set<string>();
    for (const rawPref of combined) {
      const cleaned = typeof rawPref === 'string' ? rawPref.trim() : '';
      if (!cleaned) continue;
      const lower = cleaned.toLowerCase();
      if (seenForSubscriber.has(lower)) continue;
      seenForSubscriber.add(lower);
      interestMap.set(cleaned, (interestMap.get(cleaned) || 0) + 1);
    }
  }

  // Top locations across waitlist + student profiles (state/country)
  const locationMap = new Map<string, number>();
  const formatLocLabel = (state?: string, country?: string, city?: string): string => {
    const parts = [state?.trim(), country?.trim()].filter(Boolean);
    if (parts.length > 0) return parts.join(', ');
    return city?.trim() || '';
  };
  for (const w of waitlist) {
    incrementCountMap(locationMap, formatLocLabel(w.state, w.country, w.city));
  }
  for (const u of users) {
    incrementCountMap(
      locationMap,
      formatLocLabel(
        u.profile?.location_state || u.profile?.institution_state,
        u.profile?.location_country || u.profile?.institution_country,
        u.profile?.location_city || u.profile?.institution_city
      )
    );
  }

  // Opportunities by category & mode
  const categoryMap = new Map<string, number>();
  const modeMap = new Map<string, number>();
  for (const opp of opportunities) {
    incrementCountMap(categoryMap, opp.category, 'Other Opportunities');
    incrementCountMap(modeMap, opp.mode, 'Hybrid');
  }

  // Submission funnel
  const funnelOrder = [
    'draft',
    'pending',
    'updates_requested',
    'approved',
    'published',
    'rejected',
    'expired',
  ];
  const funnelCounts = new Map<string, number>(funnelOrder.map((status) => [status, 0]));
  for (const sub of submissions) {
    funnelCounts.set(sub.status, (funnelCounts.get(sub.status) || 0) + 1);
  }
  const submissionFunnel = funnelOrder.map((status) => ({
    status,
    count: funnelCounts.get(status) || 0,
  }));

  return {
    generatedAt: now.toISOString(),
    summary: {
      waitlistTotal: waitlist.length,
      activeWaitlist,
      invitedWaitlist,
      convertedWaitlist,
      unsubscribedWaitlist,
      marketingOptInCount,
      marketingOptInRate,
      newsletterTotal: newsletter.length,
      verifiedNewsletterCount,
      studentAccountsTotal: users.length,
      onboardingCompletedCount,
      contributorsTotal: contributors.length,
      approvedContributors,
      opportunitiesTotal: opportunities.length,
      publishedOpportunities,
      verifiedOpportunities,
      sampleOpportunities,
      expiredOpportunities,
      pendingSubmissions,
      updatesRequestedSubmissions,
      openReports,
    },
    waitlistTrendLast14Days,
    waitlistBySource: sortBucketsDesc(sourceMap),
    topInstitutions,
    topInterests: sortBucketsDesc(interestMap, 12),
    topLocations: sortBucketsDesc(locationMap, 10),
    opportunitiesByCategory: sortBucketsDesc(categoryMap, 12),
    opportunitiesByMode: sortBucketsDesc(modeMap),
    submissionFunnel,
  };
}

export interface CloudWaitlistAnalyticsInput {
  id: string;
  full_name: string;
  email: string;
  institution: string;
  country: string;
  state: string;
  city: string;
  categories?: string[];
  interests?: string[];
  marketing_consent: boolean;
  status: 'active' | 'invited' | 'converted' | 'unsubscribed';
  source: string;
  createdAtIso: string;
}

export interface CloudProfileAnalyticsInput {
  uid: string;
  full_name: string;
  email: string;
  interests: string[];
  custom_interests: string[];
  institution: string;
  location_country: string;
  location_state: string;
  location_city: string;
  onboarding_completed: boolean;
}

export function computeCloudAdminAnalytics(
  cloudWaitlist: CloudWaitlistAnalyticsInput[],
  cloudProfiles: CloudProfileAnalyticsInput[],
  opportunities: Opportunity[] = [],
  now = new Date()
): AdminAnalyticsData {
  const waitlistMapped: WaitlistSubscriber[] = cloudWaitlist.map((w) => ({
    id: w.id,
    full_name: w.full_name,
    email: w.email,
    institution: w.institution,
    country: w.country,
    state: w.state,
    city: w.city,
    categories: Array.isArray(w.categories) ? w.categories : [],
    interests: Array.isArray(w.interests) ? w.interests : [],
    marketing_consent: w.marketing_consent,
    status: w.status,
    source: w.source,
    created_at: w.createdAtIso,
    updated_at: w.createdAtIso,
  }));

  const usersMapped: StoredStudentUser[] = cloudProfiles.map((p) => ({
    id: p.uid,
    full_name: p.full_name || 'Student',
    email: p.email,
    password_hash: '',
    role: 'student',
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
    profile: {
      interests: p.interests || [],
      custom_interests: p.custom_interests || [],
      institution: p.institution || '',
      institution_id: '',
      institution_country: '',
      institution_state: '',
      institution_city: '',
      location_country: p.location_country || '',
      location_state: p.location_state || '',
      location_city: p.location_city || '',
      course: '',
      academic_level: '',
      skills: [],
      career_interests: '',
      marketing_consent: false,
      onboarding_completed: Boolean(p.onboarding_completed),
      onboarding_step: 1,
      updated_at: now.toISOString(),
    },
  }));

  return computeAdminAnalytics(
    {
      waitlist_subscribers: waitlistMapped,
      newsletter: [],
      users: usersMapped,
      contributors: [],
      opportunities,
      submissions: [],
      reports: [],
    },
    now
  );
}

