import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  normalizeOpportunityCategory,
  type AdminAuditEntry,
  type CategoryEntry,
  type ChannelConfig,
  type ContributorAccount,
  type CuratedContentRecord,
  type DiscoveryRunRecord,
  type NewsletterSubscription,
  type Opportunity,
  type PlatformAnnouncement,
  type PublicContributor,
  type PublicStudentUser,
  type RawDiscoveryRecord,
  type ReportRecord,
  type SeasonalConfig,
  type SourceRegistryEntry,
  type StoredStudentUser,
  type StudentAccountProfile,
  type SubmissionRecord,
  type WaitlistSubscriber,
} from '../shared/types.ts';
import {
  INITIAL_ANNOUNCEMENTS,
  INITIAL_CATEGORIES,
  INITIAL_SEASONAL_CONFIG,
  INITIAL_SOURCE_REGISTRY,
  INITIAL_VERIFIED_OPPORTUNITIES,
} from './seedData.ts';

export interface StoreData {
  opportunities: Opportunity[];
  submissions: SubmissionRecord[];
  reports: ReportRecord[];
  source_registry: SourceRegistryEntry[];
  raw_discoveries: RawDiscoveryRecord[];
  discovery_runs: DiscoveryRunRecord[];
  seasonal_config: SeasonalConfig;
  channel_config?: ChannelConfig;
  curated_content: CuratedContentRecord[];
  categories: CategoryEntry[];
  contributors: ContributorAccount[];
  newsletter: NewsletterSubscription[];
  waitlist_subscribers: WaitlistSubscriber[];
  users: StoredStudentUser[];
  announcements: PlatformAnnouncement[];
  audit_logs: AdminAuditEntry[];
  admin_credential_hash: string | null;
}

function cleanWaDigits(raw: unknown): string {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 16 ? digits : '';
}

function cleanXHandle(raw: unknown): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^https?:\/\/(?:www\.)?(?:x\.com|twitter\.com)\//i, '')
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9_]/g, '')
    .slice(0, 30);
  return cleaned ? `@${cleaned}` : '';
}

function cleanHttpUrl(raw: unknown): string {
  const s = String(raw || '').trim();
  return /^https?:\/\//i.test(s) ? s.slice(0, 300) : '';
}

export function getEnvChannelDefaults(): ChannelConfig {
  const whatsapp_digits = cleanWaDigits(process.env.BTC_WHATSAPP_NUMBER);
  const whatsapp_channel_url = cleanHttpUrl(process.env.BTC_WHATSAPP_CHANNEL_URL);
  const x_handle = cleanXHandle(process.env.BTC_X_HANDLE);
  const explicitXUrl = cleanHttpUrl(process.env.BTC_X_URL);
  const x_url = explicitXUrl || (x_handle ? `https://x.com/${x_handle.slice(1)}` : '');
  const community_tagline =
    process.env.BTC_COMMUNITY_TAGLINE?.trim().slice(0, 240) ||
    'Daily verified student opportunities, deadlines & campus highlights on WhatsApp and X.';
  return {
    whatsapp_digits,
    whatsapp_channel_url,
    x_handle,
    x_url,
    community_tagline,
  };
}

export function normalizeChannelConfig(
  raw?: Partial<ChannelConfig> | null
): ChannelConfig {
  const envDefaults = getEnvChannelDefaults();
  const whatsapp_digits =
    raw?.whatsapp_digits !== undefined
      ? cleanWaDigits(raw.whatsapp_digits) || envDefaults.whatsapp_digits
      : envDefaults.whatsapp_digits;
  const whatsapp_channel_url =
    raw?.whatsapp_channel_url !== undefined
      ? cleanHttpUrl(raw.whatsapp_channel_url) || envDefaults.whatsapp_channel_url
      : envDefaults.whatsapp_channel_url;
  const x_handle =
    raw?.x_handle !== undefined
      ? cleanXHandle(raw.x_handle) || envDefaults.x_handle
      : envDefaults.x_handle;
  const explicitX =
    raw?.x_url !== undefined ? cleanHttpUrl(raw.x_url) : '';
  const x_url =
    explicitX ||
    envDefaults.x_url ||
    (x_handle ? `https://x.com/${x_handle.slice(1)}` : '');
  const community_tagline =
    typeof raw?.community_tagline === 'string' && raw.community_tagline.trim()
      ? raw.community_tagline.trim().slice(0, 240)
      : envDefaults.community_tagline;
  return {
    whatsapp_digits,
    whatsapp_channel_url,
    x_handle,
    x_url,
    community_tagline,
    updated_at: raw?.updated_at,
    updated_by: raw?.updated_by,
  };
}

export function getEffectiveChannelConfig(store: StoreData): ChannelConfig {
  return normalizeChannelConfig(store.channel_config);
}

const IS_VERCEL = Boolean(process.env.VERCEL);
const BUNDLED_DATA_DIR = path.resolve(process.cwd(), 'data');
const BUNDLED_STORE_PATH = path.resolve(BUNDLED_DATA_DIR, 'store.json');
const DATA_DIR = IS_VERCEL
  ? path.resolve(os.tmpdir(), 'btc-data')
  : BUNDLED_DATA_DIR;
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() ||
  crypto.randomBytes(32).toString('hex');

function normalizeCategoryName(cat: unknown): string {
  return normalizeOpportunityCategory(cat);
}

function normalizeOpportunity(raw: Partial<Opportunity>): Opportunity {
  const nowIso = new Date().toISOString();
  const seedMatch = raw.id
    ? INITIAL_VERIFIED_OPPORTUNITIES.find((s) => s.id === raw.id)
    : undefined;
  return {
    id: raw.id || `opp-${crypto.randomUUID()}`,
    slug: raw.slug || `opportunity-${crypto.randomUUID().slice(0, 8)}`,
    title: raw.title || 'Untitled Opportunity',
    summary: raw.summary || '',
    description: raw.description || '',
    category: normalizeCategoryName(raw.category),
    organiser: raw.organiser || 'Student Organiser',
    institution:
      typeof raw.institution === 'string' && raw.institution.trim()
        ? raw.institution.trim()
        : 'Multi-institution / Open',
    banner_url:
      raw.banner_url && !raw.banner_url.startsWith('/src/assets/images/')
        ? raw.banner_url
        : '',
    source_url: raw.source_url || 'https://unilag.edu.ng',
    registration_url: raw.registration_url || raw.source_url || 'https://unilag.edu.ng',
    eligibility: raw.eligibility || 'Open to eligible students',
    qualifications: Array.isArray(raw.qualifications) ? raw.qualifications : [],
    required_skills: Array.isArray(raw.required_skills) ? raw.required_skills : [],
    required_documents: Array.isArray(raw.required_documents) ? raw.required_documents : [],
    benefits: Array.isArray(raw.benefits) ? raw.benefits : [],
    application_instructions:
      typeof raw.application_instructions === 'string' ? raw.application_instructions : '',
    contact_info: typeof raw.contact_info === 'string' ? raw.contact_info : '',
    opening_at: raw.opening_at ?? null,
    start_at: raw.start_at ?? null,
    deadline_at: raw.deadline_at ?? null,
    location: raw.location || 'Nigeria / Remote',
    mode: raw.mode || 'Hybrid',
    fee: raw.fee || 'Free',
    interest_tags: Array.isArray(raw.interest_tags) ? raw.interest_tags : [],
    opportunity_location:
      raw.opportunity_location !== undefined
        ? raw.opportunity_location
        : seedMatch?.opportunity_location ?? null,
    eligibility_scope: raw.eligibility_scope || seedMatch?.eligibility_scope,
    eligible_institutions:
      Array.isArray(raw.eligible_institutions) && raw.eligible_institutions.length > 0
        ? raw.eligible_institutions
        : seedMatch?.eligible_institutions,
    eligible_locations:
      Array.isArray(raw.eligible_locations) && raw.eligible_locations.length > 0
        ? raw.eligible_locations
        : seedMatch?.eligible_locations,
    interest_keywords:
      Array.isArray(raw.interest_keywords) && raw.interest_keywords.length > 0
        ? raw.interest_keywords
        : seedMatch?.interest_keywords,
    status: raw.status || 'published',
    is_sample: Boolean(raw.is_sample),
    featured: Boolean(raw.featured),
    is_santas_pick: Boolean(raw.is_santas_pick ?? seedMatch?.is_santas_pick),
    official_website: typeof raw.official_website === 'string' ? raw.official_website : undefined,
    eligible_countries: Array.isArray(raw.eligible_countries) ? raw.eligible_countries : undefined,
    academic_level: typeof raw.academic_level === 'string' ? raw.academic_level : undefined,
    eligible_courses: Array.isArray(raw.eligible_courses) ? raw.eligible_courses : undefined,
    age_requirements: typeof raw.age_requirements === 'string' ? raw.age_requirements : undefined,
    benefits_coverage: typeof raw.benefits_coverage === 'string' ? raw.benefits_coverage : undefined,
    event_duration: typeof raw.event_duration === 'string' ? raw.event_duration : undefined,
    discovered_at: raw.discovered_at ?? null,
    verification_status:
      raw.verification_status ||
      (raw.verified_at ? 'verified' : raw.is_sample ? 'unverified' : 'under_review'),
    evidence_urls: Array.isArray(raw.evidence_urls) ? raw.evidence_urls : [],
    verification_history: Array.isArray(raw.verification_history) ? raw.verification_history : [],
    source_registry_id: raw.source_registry_id ?? null,
    contributor_id: raw.contributor_id ?? null,
    rejection_reason: raw.rejection_reason ?? null,
    verified_at: raw.verified_at ?? null,
    published_at: raw.published_at ?? null,
    created_at: raw.created_at || nowIso,
    updated_at: raw.updated_at || nowIso,
  };
}

function normalizeSourceEntry(raw: Partial<SourceRegistryEntry> & Record<string, unknown>): SourceRegistryEntry {
  return {
    id: String(raw.id || `src-${crypto.randomUUID().slice(0, 8)}`),
    name: String(raw.name || 'Registered Source'),
    url: String(raw.url || 'https://example.org'),
    source_category:
      raw.source_category === 'official' ||
      raw.source_category === 'opportunity_platform' ||
      raw.source_category === 'events_community' ||
      raw.source_category === 'social_public'
        ? raw.source_category
        : 'official',
    organisation: String(raw.organisation || raw.name || 'Organisation'),
    access_method:
      raw.access_method === 'rss' ||
      raw.access_method === 'atom' ||
      raw.access_method === 'json_feed' ||
      raw.access_method === 'html_public' ||
      raw.access_method === 'manual_submission'
        ? raw.access_method
        : 'rss',
    reliability:
      raw.reliability === 'high' || raw.reliability === 'medium' || raw.reliability === 'unverified'
        ? raw.reliability
        : 'medium',
    frequency_hours:
      typeof raw.frequency_hours === 'number' && raw.frequency_hours >= 1 ? raw.frequency_hours : 24,
    last_checked_at: typeof raw.last_checked_at === 'string' ? raw.last_checked_at : null,
    last_success_at: typeof raw.last_success_at === 'string' ? raw.last_success_at : null,
    status:
      raw.status === 'active' ||
      raw.status === 'paused' ||
      raw.status === 'error' ||
      raw.status === 'restricted'
        ? raw.status
        : raw.active
          ? 'active'
          : 'paused',
    last_error: typeof raw.last_error === 'string' ? raw.last_error : null,
    active: Boolean(raw.active),
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
  };
}

function normalizeSubmission(raw: Partial<SubmissionRecord>): SubmissionRecord {
  const nowIso = new Date().toISOString();
  const pf = (raw.proposed_fields || {}) as Partial<SubmissionRecord['proposed_fields']>;
  return {
    id: raw.id || `sub-${crypto.randomUUID()}`,
    contributor_id: raw.contributor_id ?? null,
    contributor_name: raw.contributor_name ?? null,
    submitter_contact_private: raw.submitter_contact_private || '',
    proposed_fields: {
      title: pf.title || 'Untitled submission',
      category: normalizeCategoryName(pf.category),
      organiser: pf.organiser || '',
      institution: pf.institution || 'Multi-institution / Open',
      summary: pf.summary || '',
      description: pf.description || '',
      opening_at: pf.opening_at ?? null,
      start_at: pf.start_at ?? null,
      deadline_at: pf.deadline_at ?? null,
      location: pf.location || '',
      mode: pf.mode || 'Hybrid',
      eligibility: pf.eligibility || '',
      qualifications: Array.isArray(pf.qualifications) ? pf.qualifications : [],
      required_skills: Array.isArray(pf.required_skills) ? pf.required_skills : [],
      required_documents: Array.isArray(pf.required_documents) ? pf.required_documents : [],
      benefits: Array.isArray(pf.benefits) ? pf.benefits : [],
      application_instructions: pf.application_instructions || '',
      contact_info: pf.contact_info || '',
      supporting_evidence: pf.supporting_evidence || '',
      fee: pf.fee || 'Free',
      source_url: pf.source_url || '',
      registration_url: pf.registration_url || '',
      banner_url: pf.banner_url || '',
      interest_tags: Array.isArray(pf.interest_tags) ? pf.interest_tags : [],
      eligibility_scope: pf.eligibility_scope,
      eligible_institutions: Array.isArray(pf.eligible_institutions)
        ? pf.eligible_institutions
        : undefined,
      eligible_locations: Array.isArray(pf.eligible_locations)
        ? pf.eligible_locations
        : undefined,
      opportunity_location: pf.opportunity_location ?? undefined,
    },
    status: raw.status || 'pending',
    review_note: raw.review_note ?? null,
    reviewer: raw.reviewer ?? null,
    opportunity_id: raw.opportunity_id ?? null,
    created_at: raw.created_at || nowIso,
    updated_at: raw.updated_at || raw.created_at || nowIso,
    reviewed_at: raw.reviewed_at ?? null,
  };
}

function normalizeNewsletter(raw: Partial<NewsletterSubscription>): NewsletterSubscription {
  return {
    id: raw.id || `nl-${crypto.randomUUID()}`,
    first_name: raw.first_name || 'Student',
    email: (raw.email || '').toLowerCase(),
    consent: Boolean(raw.consent),
    categories: Array.isArray(raw.categories) ? raw.categories : [],
    interests: Array.isArray(raw.interests) ? raw.interests : [],
    location: typeof raw.location === 'string' ? raw.location.trim() : '',
    frequency: raw.frequency === 'instant' || raw.frequency === 'deadlines' ? raw.frequency : 'weekly',
    notify_matching_opportunities: raw.notify_matching_opportunities !== false,
    notify_deadlines: raw.notify_deadlines !== false,
    notify_events: raw.notify_events !== false,
    notify_saved_updates: raw.notify_saved_updates !== false,
    notify_weekly_digest: raw.notify_weekly_digest !== false,
    verified: Boolean(raw.verified),
    verification_token: raw.verification_token,
    unsubscribe_token:
      typeof raw.unsubscribe_token === 'string' && raw.unsubscribe_token.trim()
        ? raw.unsubscribe_token.trim()
        : crypto.randomBytes(18).toString('hex'),
    last_digest_sent_at: typeof raw.last_digest_sent_at === 'string' ? raw.last_digest_sent_at : null,
    sent_opportunity_ids: Array.isArray(raw.sent_opportunity_ids) ? raw.sent_opportunity_ids.slice(-200) : [],
    source: typeof raw.source === 'string' ? raw.source : 'newsletter_card',
    subscribed_at: raw.subscribed_at || new Date().toISOString(),
    updated_at: raw.updated_at,
  };
}

function normalizeWaitlistSubscriber(raw: Partial<WaitlistSubscriber>): WaitlistSubscriber {
  const nowIso = new Date().toISOString();
  const status =
    raw.status === 'invited' || raw.status === 'converted' || raw.status === 'unsubscribed'
      ? raw.status
      : 'active';
  return {
    id: raw.id || `wl-${crypto.randomUUID()}`,
    full_name: (raw.full_name || '').trim() || 'Student',
    email: (raw.email || '').trim().toLowerCase(),
    institution: (raw.institution || '').trim(),
    country: (raw.country || '').trim(),
    state: (raw.state || '').trim(),
    city: (raw.city || '').trim(),
    categories: Array.isArray(raw.categories)
      ? raw.categories.filter((c): c is string => typeof c === 'string' && c.trim().length > 0).slice(0, 20)
      : [],
    interests: Array.isArray(raw.interests)
      ? raw.interests.filter((i): i is string => typeof i === 'string' && i.trim().length > 0).slice(0, 30)
      : [],
    marketing_consent: Boolean(raw.marketing_consent),
    status,
    source: (raw.source || 'landing_waitlist').trim(),
    created_at: raw.created_at || nowIso,
    updated_at: raw.updated_at || raw.created_at || nowIso,
  };
}

export function createEmptyStudentAccountProfile(
  overrides?: Partial<StudentAccountProfile>
): StudentAccountProfile {
  return {
    interests: Array.isArray(overrides?.interests) ? overrides.interests : [],
    custom_interests: Array.isArray(overrides?.custom_interests) ? overrides.custom_interests : [],
    institution: overrides?.institution || '',
    institution_id: overrides?.institution_id || '',
    institution_country: overrides?.institution_country || '',
    institution_state: overrides?.institution_state || '',
    institution_city: overrides?.institution_city || '',
    location_country: overrides?.location_country || '',
    location_state: overrides?.location_state || '',
    location_city: overrides?.location_city || '',
    course: overrides?.course || '',
    academic_level: overrides?.academic_level || '',
    skills: Array.isArray(overrides?.skills) ? overrides.skills : [],
    career_interests: overrides?.career_interests || '',
    marketing_consent: Boolean(overrides?.marketing_consent),
    onboarding_completed: Boolean(overrides?.onboarding_completed),
    onboarding_step:
      typeof overrides?.onboarding_step === 'number' ? overrides.onboarding_step : 1,
    updated_at: overrides?.updated_at ?? null,
  };
}

function normalizeStudentUser(raw: Partial<StoredStudentUser>): StoredStudentUser {
  const nowIso = new Date().toISOString();
  return {
    id: raw.id || `usr-${crypto.randomUUID()}`,
    full_name: (raw.full_name || 'Student').trim(),
    email: (raw.email || '').trim().toLowerCase(),
    password_hash: raw.password_hash || '',
    role: 'student',
    profile: createEmptyStudentAccountProfile(raw.profile),
    created_at: raw.created_at || nowIso,
    updated_at: raw.updated_at || raw.created_at || nowIso,
  };
}

function ensureStoreFile(): StoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (IS_VERCEL && !fs.existsSync(STORE_PATH) && fs.existsSync(BUNDLED_STORE_PATH)) {
      fs.copyFileSync(BUNDLED_STORE_PATH, STORE_PATH);
    }
  } catch (err) {
    console.warn(
      'Unable to prepare store directory, falling back to in-memory store:',
      err instanceof Error ? err.message : err
    );
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreData = {
      opportunities: INITIAL_VERIFIED_OPPORTUNITIES,
      submissions: [],
      reports: [],
      source_registry: INITIAL_SOURCE_REGISTRY,
      raw_discoveries: [],
      discovery_runs: [],
      seasonal_config: INITIAL_SEASONAL_CONFIG,
      channel_config: getEnvChannelDefaults(),
      curated_content: [],
      categories: INITIAL_CATEGORIES,
      contributors: [],
      newsletter: [],
      waitlist_subscribers: [],
      users: [],
      announcements: INITIAL_ANNOUNCEMENTS,
      audit_logs: [],
      admin_credential_hash: null,
    };
    writeStoreAtomic(initial);
    return initial;
  }
  const raw = fs.readFileSync(STORE_PATH, 'utf8');
  const parsed = JSON.parse(raw) as Partial<StoreData>;

  const rawOpps = Array.isArray(parsed.opportunities)
    ? parsed.opportunities.map(normalizeOpportunity)
    : INITIAL_VERIFIED_OPPORTUNITIES;

  // Strip out legacy sample/demo placeholders and ensure real online verified opportunities are loaded
  const hadLegacyAiBanners = rawOpps.some((o) =>
    typeof o.banner_url === 'string' && o.banner_url.startsWith('/src/assets/images/')
  );
  const nonSampleOpps = rawOpps.filter((o) => !o.is_sample && !o.id.startsWith('sample-'));
  const hadLegacySamples = nonSampleOpps.length !== rawOpps.length;
  const existingIds = new Set(nonSampleOpps.map((o) => o.id));
  const mergedOpps = [...nonSampleOpps];
  let addedVerifiedSeeds = false;
  for (const seed of INITIAL_VERIFIED_OPPORTUNITIES) {
    if (!existingIds.has(seed.id)) {
      mergedOpps.push(seed);
      addedVerifiedSeeds = true;
    }
  }

  const existingCategories =
    Array.isArray(parsed.categories) && parsed.categories.length > 0
      ? parsed.categories
      : INITIAL_CATEGORIES;
  const normalizedCategorySet = new Set(
    existingCategories.map((c) => normalizeOpportunityCategory(c.name).toLowerCase())
  );
  const mergedCategories: CategoryEntry[] = [...INITIAL_CATEGORIES];
  for (const existing of existingCategories) {
    const canonical = normalizeOpportunityCategory(existing.name);
    if (!mergedCategories.some((m) => m.name.toLowerCase() === canonical.toLowerCase())) {
      mergedCategories.push({
        ...existing,
        name: canonical,
        sort_order: mergedCategories.length + 1,
      });
    } else if (!existing.active && normalizedCategorySet.has(canonical.toLowerCase())) {
      const idx = mergedCategories.findIndex((m) => m.name.toLowerCase() === canonical.toLowerCase());
      if (idx >= 0) mergedCategories[idx] = { ...mergedCategories[idx], active: existing.active };
    }
  }

  const legacyOnlySources =
    Array.isArray(parsed.source_registry) &&
    parsed.source_registry.length > 0 &&
    parsed.source_registry.every((s) => Boolean((s as unknown as { roadmap_only?: boolean }).roadmap_only));

  const resolvedSources =
    Array.isArray(parsed.source_registry) && parsed.source_registry.length > 0 && !legacyOnlySources
      ? parsed.source_registry.map((s) => normalizeSourceEntry(s as Partial<SourceRegistryEntry> & Record<string, unknown>))
      : INITIAL_SOURCE_REGISTRY;

  const seasonalRaw = parsed.seasonal_config as Partial<SeasonalConfig> | undefined;
  const resolvedSeasonal: SeasonalConfig = {
    december_mode_enabled:
      typeof seasonalRaw?.december_mode_enabled === 'boolean'
        ? seasonalRaw.december_mode_enabled
        : INITIAL_SEASONAL_CONFIG.december_mode_enabled,
    headline: seasonalRaw?.headline?.trim() || INITIAL_SEASONAL_CONFIG.headline,
    intro: seasonalRaw?.intro?.trim() || INITIAL_SEASONAL_CONFIG.intro,
    show_countdown:
      typeof seasonalRaw?.show_countdown === 'boolean'
        ? seasonalRaw.show_countdown
        : INITIAL_SEASONAL_CONFIG.show_countdown,
    show_santas_picks:
      typeof seasonalRaw?.show_santas_picks === 'boolean'
        ? seasonalRaw.show_santas_picks
        : INITIAL_SEASONAL_CONFIG.show_santas_picks,
    show_december_events:
      typeof seasonalRaw?.show_december_events === 'boolean'
        ? seasonalRaw.show_december_events
        : INITIAL_SEASONAL_CONFIG.show_december_events,
    updated_at: seasonalRaw?.updated_at || INITIAL_SEASONAL_CONFIG.updated_at,
    updated_by: seasonalRaw?.updated_by || INITIAL_SEASONAL_CONFIG.updated_by,
  };

  const resolvedStore: StoreData = {
    opportunities: mergedOpps,
    submissions: Array.isArray(parsed.submissions)
      ? parsed.submissions.map(normalizeSubmission)
      : [],
    reports: Array.isArray(parsed.reports) ? parsed.reports : [],
    source_registry: resolvedSources,
    raw_discoveries: Array.isArray(parsed.raw_discoveries) ? parsed.raw_discoveries : [],
    discovery_runs: Array.isArray(parsed.discovery_runs) ? parsed.discovery_runs : [],
    seasonal_config: resolvedSeasonal,
    channel_config: normalizeChannelConfig(parsed.channel_config),
    curated_content: Array.isArray(parsed.curated_content) ? parsed.curated_content : [],
    categories: mergedCategories,
    contributors: Array.isArray(parsed.contributors) ? parsed.contributors : [],
    newsletter: Array.isArray(parsed.newsletter)
      ? parsed.newsletter.map(normalizeNewsletter)
      : [],
    waitlist_subscribers: Array.isArray(parsed.waitlist_subscribers)
      ? parsed.waitlist_subscribers.map(normalizeWaitlistSubscriber)
      : [],
    users: Array.isArray(parsed.users)
      ? parsed.users.map(normalizeStudentUser)
      : [],
    announcements:
      Array.isArray(parsed.announcements) && parsed.announcements.length > 0
        ? parsed.announcements
        : INITIAL_ANNOUNCEMENTS,
    audit_logs: Array.isArray(parsed.audit_logs) ? parsed.audit_logs : [],
    admin_credential_hash:
      typeof parsed.admin_credential_hash === 'string'
        ? parsed.admin_credential_hash
        : null,
  };

  if (hadLegacySamples || addedVerifiedSeeds || hadLegacyAiBanners) {
    writeStoreAtomic(resolvedStore);
  }

  return resolvedStore;
}

function writeStoreAtomic(data: StoreData): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.warn(
      'Unable to persist store to disk (keeping in-memory state):',
      err instanceof Error ? err.message : err
    );
  }
}

let storeCache: StoreData | null = null;

export function getStore(): StoreData {
  if (!storeCache) {
    storeCache = ensureStoreFile();
  }
  const now = Date.now();
  let changed = false;
  for (const opp of storeCache.opportunities) {
    if (opp.status === 'published' && opp.deadline_at) {
      const deadlineMs = Date.parse(opp.deadline_at);
      if (!Number.isNaN(deadlineMs) && deadlineMs < now) {
        opp.status = 'expired';
        opp.updated_at = new Date(now).toISOString();
        changed = true;
      }
    }
  }
  if (changed) {
    writeStoreAtomic(storeCache);
  }
  return storeCache;
}

export function saveStore(next: StoreData): void {
  storeCache = next;
  writeStoreAtomic(next);
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 64);
  return base || 'opportunity';
}

export function makeUniqueSlug(title: string, existingSlugs: Set<string>): string {
  const base = slugify(title);
  if (!existingSlugs.has(base)) return base;
  let counter = 2;
  while (existingSlugs.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export function hashPassword(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(passcode: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function verifyAdminPasscode(passcode: string): boolean {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && envPasscode.length > 0) {
    const a = crypto.createHash('sha256').update(passcode).digest();
    const b = crypto.createHash('sha256').update(envPasscode).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const store = getStore();
  if (!store.admin_credential_hash) {
    return false;
  }
  return verifyPasswordHash(passcode, store.admin_credential_hash);
}

export function getAdminAuthStatus(): {
  envConfigured: boolean;
  needsClaim: boolean;
} {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && envPasscode.length > 0) {
    return { envConfigured: true, needsClaim: false };
  }
  const store = getStore();
  return {
    envConfigured: false,
    needsClaim: !store.admin_credential_hash,
  };
}

export function claimInitialAdminPasscode(passcode: string): boolean {
  const status = getAdminAuthStatus();
  if (!status.needsClaim) {
    return false;
  }
  const store = getStore();
  store.admin_credential_hash = hashPassword(passcode);
  saveStore(store);
  return true;
}

function signTokenPayload(payloadObj: Record<string, unknown>): string {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyTokenPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function issueAdminToken(): string {
  return signTokenPayload({
    role: 'admin',
    exp: Date.now() + 12 * 60 * 60 * 1000,
    nonce: crypto.randomBytes(8).toString('hex'),
  });
}

export function verifyAdminToken(token: string): boolean {
  const parsed = verifyTokenPayload(token);
  return Boolean(parsed && parsed.role === 'admin');
}

export function issueContributorToken(contributorId: string): string {
  return signTokenPayload({
    role: 'contributor',
    sub: contributorId,
    exp: Date.now() + 24 * 60 * 60 * 1000,
    nonce: crypto.randomBytes(8).toString('hex'),
  });
}

export function verifyContributorToken(token: string): string | null {
  const parsed = verifyTokenPayload(token);
  if (!parsed || parsed.role !== 'contributor' || typeof parsed.sub !== 'string') {
    return null;
  }
  return parsed.sub;
}

export function issueStudentToken(userId: string): string {
  return signTokenPayload({
    role: 'student',
    sub: userId,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    nonce: crypto.randomBytes(8).toString('hex'),
  });
}

export function verifyStudentToken(token: string): string | null {
  const parsed = verifyTokenPayload(token);
  if (!parsed || parsed.role !== 'student' || typeof parsed.sub !== 'string') {
    return null;
  }
  return parsed.sub;
}

export function sanitizePublicContributor(account: ContributorAccount): PublicContributor {
  const { password_hash: _omit, ...rest } = account;
  return rest;
}

export function sanitizePublicStudentUser(account: StoredStudentUser): PublicStudentUser {
  const { password_hash: _omit, ...rest } = account;
  return rest;
}
