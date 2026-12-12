export const DEFAULT_OPPORTUNITY_CATEGORIES = [
  'Scholarships',
  'Grants',
  'Fellowships',
  'Internships',
  'Graduate Trainee Programmes',
  'Competitions',
  'Hackathons',
  'Bootcamps',
  'Training Programmes',
  'Workshops',
  'Conferences',
  'Student Events',
  'Exchange Programmes',
  'Study Abroad Opportunities',
  'Research Opportunities',
  'Volunteering',
  'Leadership Programmes',
  'Entrepreneurship Programmes',
  'Accelerator Programmes',
  'Mentorship Programmes',
  'Awards',
  'Other Opportunities',
] as const;

export const LEGACY_CATEGORY_ALIASES: Record<string, string> = {
  Events: 'Student Events',
  'Conferences & Events': 'Conferences',
  'Scholarships & Grants': 'Scholarships',
  Competitions: 'Competitions',
  'Competitions & Challenges': 'Competitions',
  'Graduate Programmes': 'Graduate Trainee Programmes',
  'Student Leadership': 'Leadership Programmes',
  'Training Programmes': 'Training Programmes',
  'Career Development': 'Mentorship Programmes',
  Entrepreneurship: 'Entrepreneurship Programmes',
  'Creative Arts & Culture': 'Awards',
  Other: 'Other Opportunities',
};

export function normalizeOpportunityCategory(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return 'Other Opportunities';
  const trimmed = raw.trim();
  return LEGACY_CATEGORY_ALIASES[trimmed] || trimmed;
}

export type CategoryPillarSlug =
  | 'education-funding'
  | 'career-employment'
  | 'technology-competitions'
  | 'events-experiences'
  | 'leadership-community'
  | 'entrepreneurship-creativity'
  | 'learning-development';

export type CategoryPillarAccentTone =
  | 'emerald'
  | 'indigo'
  | 'vermilion'
  | 'amber'
  | 'violet'
  | 'teal'
  | 'slate';

export interface CategoryPillar {
  code: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
  slug: CategoryPillarSlug;
  title: string;
  shortTitle: string;
  tagline: string;
  description: string;
  categories: string[];
  featuredTags: string[];
  accentTone: CategoryPillarAccentTone;
}

export const CATEGORY_PILLARS: CategoryPillar[] = [
  {
    code: 'A',
    slug: 'education-funding',
    title: 'Education and Funding',
    shortTitle: 'Education & Funding',
    tagline: 'Scholarships, bursaries, fellowships & global study',
    description:
      'Merit and need-based tuition scholarships, research micro-grants, mentored fellowships, exchange semesters, and funded study abroad pathways.',
    categories: [
      'Scholarships',
      'Grants',
      'Fellowships',
      'Exchange Programmes',
      'Study Abroad Opportunities',
      'Research Opportunities',
    ],
    featuredTags: ['Undergraduate', 'Postgraduate', 'Fully funded', 'Research'],
    accentTone: 'emerald',
  },
  {
    code: 'B',
    slug: 'career-employment',
    title: 'Career and Employment',
    shortTitle: 'Career & Work',
    tagline: 'Internships, SIWES, graduate schemes & mentorship',
    description:
      'Paid internships, SIWES industry placements, graduate trainee rotations, and structured practitioner mentorship built for students and recent graduates.',
    categories: [
      'Internships',
      'Graduate Trainee Programmes',
      'Mentorship Programmes',
    ],
    featuredTags: ['Paid', 'Remote', 'Business', 'Engineering'],
    accentTone: 'indigo',
  },
  {
    code: 'C',
    slug: 'technology-competitions',
    title: 'Technology and Competitions',
    shortTitle: 'Tech & Challenges',
    tagline: 'Hackathons, coding sprints, case contests & awards',
    description:
      'Buildathons, engineering challenges, global student design prizes, and interdisciplinary competitions with cash prizes and industry exposure.',
    categories: [
      'Hackathons',
      'Competitions',
      'Awards',
    ],
    featuredTags: ['Technology', 'Design', 'Engineering', 'Free'],
    accentTone: 'violet',
  },
  {
    code: 'D',
    slug: 'events-experiences',
    title: 'Events and Experiences',
    shortTitle: 'Events & Campus Life',
    tagline: 'Campus parties, concerts, DevFests, summits & mixers',
    description:
      'Student festivals, live campus concerts, festive year-end parties, DevFests, career summits, networking socials, and hands-on studio workshops.',
    categories: [
      'Student Events',
      'Conferences',
      'Workshops',
    ],
    featuredTags: ['Campus', 'Networking', 'Free', 'Community Development'],
    accentTone: 'vermilion',
  },
  {
    code: 'E',
    slug: 'leadership-community',
    title: 'Leadership and Community',
    shortTitle: 'Leadership & Impact',
    tagline: 'Campus leadership tracks, civic action & volunteering',
    description:
      'Student ambassador fellowships, governance forums, SDG volunteering networks, and community service initiatives driving measurable impact.',
    categories: [
      'Leadership Programmes',
      'Volunteering',
    ],
    featuredTags: ['Leadership', 'Community Development', 'Policy & Governance'],
    accentTone: 'teal',
  },
  {
    code: 'F',
    slug: 'entrepreneurship-creativity',
    title: 'Entrepreneurship and Creativity',
    shortTitle: 'Ventures & Creative',
    tagline: 'Startup incubators, founder labs & venture accelerators',
    description:
      'University venture incubators, social enterprise challenges, startup accelerators, and creative maker programmes turning ideas into real ventures.',
    categories: [
      'Entrepreneurship Programmes',
      'Accelerator Programmes',
    ],
    featuredTags: ['Entrepreneurship', 'Creative Arts', 'Business'],
    accentTone: 'amber',
  },
  {
    code: 'G',
    slug: 'learning-development',
    title: 'Learning and Personal Development',
    shortTitle: 'Bootcamps & Skills',
    tagline: 'Technical academies, bootcamps & free skill cohorts',
    description:
      'Intensive engineering academies, AI and data bootcamps, practical certificate programmes, and continuous personal growth cohorts.',
    categories: [
      'Bootcamps',
      'Training Programmes',
      'Other Opportunities',
    ],
    featuredTags: ['Remote', 'Free', 'Technology', 'Beginner'],
    accentTone: 'slate',
  },
];

export function findCategoryPillar(slugOrTitle: string | null | undefined): CategoryPillar | null {
  if (!slugOrTitle) return null;
  const normalized = slugOrTitle.trim().toLowerCase();
  if (!normalized || normalized === 'all') return null;
  return (
    CATEGORY_PILLARS.find(
      (p) =>
        p.slug === normalized ||
        p.title.toLowerCase() === normalized ||
        p.shortTitle.toLowerCase() === normalized ||
        p.code.toLowerCase() === normalized
    ) || null
  );
}

export function getCategoryPillarBySubcategory(category: string | null | undefined): CategoryPillar {
  const canonical = normalizeOpportunityCategory(category).toLowerCase();
  return (
    CATEGORY_PILLARS.find((p) =>
      p.categories.some((c) => c.toLowerCase() === canonical)
    ) || CATEGORY_PILLARS[CATEGORY_PILLARS.length - 1]
  );
}

export function isEventOrExperienceOpportunity(
  opp: Pick<Opportunity, 'category' | 'interest_keywords' | 'title'>
): boolean {
  const canonical = normalizeOpportunityCategory(opp.category);
  if (canonical === 'Student Events' || canonical === 'Conferences' || canonical === 'Workshops') {
    return true;
  }
  const text = `${opp.title} ${(opp.interest_keywords || []).join(' ')}`.toLowerCase();
  return /\b(party|concert|festival|hangout|mixer|devfest|showcase|meetup|gala|summit|carnival)\b/.test(
    text
  );
}

export type OpportunityCategory = string;

export type ParticipationMode = 'Physical' | 'Online' | 'Hybrid';

export type VerificationStatus =
  | 'verified'
  | 'under_review'
  | 'unverified'
  | 'expired'
  | 'suspended';

export type OpportunityStatus =
  | 'draft'
  | 'pending'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'expired'
  | 'cancelled'
  | 'archived';

export type TrackerStatus =
  | 'Interested'
  | 'Preparing'
  | 'Applied'
  | 'Completed'
  | 'Missed deadline';

export const TRACKER_STATUSES: TrackerStatus[] = [
  'Interested',
  'Preparing',
  'Applied',
  'Completed',
  'Missed deadline',
];

export type InterestTag =
  | 'Technology'
  | 'Business'
  | 'Design'
  | 'Research'
  | 'Entrepreneurship'
  | 'Leadership'
  | 'Creative Arts'
  | 'Community Development'
  | 'Engineering'
  | 'Policy & Governance';

export const OPPORTUNITY_CATEGORIES: string[] = [...DEFAULT_OPPORTUNITY_CATEGORIES];

export const INTEREST_TAGS: InterestTag[] = [
  'Technology',
  'Business',
  'Design',
  'Research',
  'Entrepreneurship',
  'Leadership',
  'Creative Arts',
  'Community Development',
  'Engineering',
  'Policy & Governance',
];

export const PARTICIPATION_MODES: ParticipationMode[] = [
  'Physical',
  'Online',
  'Hybrid',
];

export type EmailFrequency = 'weekly' | 'deadlines' | 'instant';

export type ReminderWindowDays = 7 | 3 | 1;

export type ComputedOpportunityLifecycle =
  | 'Open'
  | 'Closing today'
  | 'Closing soon'
  | 'Closed'
  | 'Upcoming'
  | 'Ongoing'
  | 'Deadline not specified';

export type OpportunitySortOption =
  | 'relevance'
  | 'recently_added'
  | 'newest'
  | 'closing_soon'
  | 'deadline_furthest'
  | 'alphabetical';

export interface CategoryEntry {
  id: string;
  name: string;
  description: string;
  active: boolean;
  sort_order: number;
}

export type EligibilityScope =
  | 'specific_institution'
  | 'multiple_institutions'
  | 'state_region'
  | 'national'
  | 'international'
  | 'remote';

export interface OpportunityLocationMeta {
  city: string;
  state: string;
  country: string;
  venue?: string;
  lat?: number | null;
  lng?: number | null;
}

export interface Opportunity {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  category: OpportunityCategory;
  organiser: string;
  institution: string;
  banner_url: string;
  source_url: string;
  registration_url: string;
  eligibility: string;
  qualifications: string[];
  required_skills: string[];
  required_documents?: string[];
  benefits: string[];
  application_instructions: string;
  contact_info?: string;
  opening_at: string | null;
  start_at: string | null;
  deadline_at: string | null;
  location: string;
  mode: ParticipationMode;
  fee: string;
  interest_tags: InterestTag[];
  opportunity_location?: OpportunityLocationMeta | null;
  eligibility_scope?: EligibilityScope;
  eligible_institutions?: string[];
  eligible_locations?: string[];
  interest_keywords?: string[];
  status: OpportunityStatus;
  is_sample: boolean;
  featured: boolean;
  is_santas_pick?: boolean;
  official_website?: string;
  eligible_countries?: string[];
  academic_level?: string;
  eligible_courses?: string[];
  age_requirements?: string;
  benefits_coverage?: string;
  event_duration?: string;
  discovered_at?: string | null;
  verification_status?: VerificationStatus;
  evidence_urls?: string[];
  verification_history?: {
    timestamp: string;
    status: string;
    note: string;
    actor: string;
  }[];
  source_registry_id?: string | null;
  contributor_id?: string | null;
  rejection_reason: string | null;
  verified_at: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SubmissionProposedFields {
  title: string;
  category: OpportunityCategory;
  organiser: string;
  institution: string;
  summary: string;
  description: string;
  opening_at: string | null;
  start_at: string | null;
  deadline_at: string | null;
  location: string;
  mode: ParticipationMode;
  eligibility: string;
  qualifications: string[];
  required_skills: string[];
  required_documents?: string[];
  benefits: string[];
  application_instructions: string;
  contact_info?: string;
  supporting_evidence?: string;
  fee: string;
  source_url: string;
  registration_url: string;
  banner_url: string;
  interest_tags: InterestTag[];
  eligibility_scope?: EligibilityScope;
  eligible_institutions?: string[];
  eligible_locations?: string[];
  opportunity_location?: OpportunityLocationMeta | null;
}

export interface SubmissionRecord {
  id: string;
  contributor_id: string | null;
  contributor_name: string | null;
  submitter_contact_private: string;
  proposed_fields: SubmissionProposedFields;
  status:
    | 'draft'
    | 'pending'
    | 'updates_requested'
    | 'approved'
    | 'rejected'
    | 'published'
    | 'expired';
  review_note: string | null;
  reviewer: string | null;
  opportunity_id: string | null;
  created_at: string;
  updated_at: string;
  reviewed_at: string | null;
}

export interface ContributorAccount {
  id: string;
  name: string;
  email: string;
  organisation: string;
  institution: string;
  password_hash: string;
  status: 'approved' | 'pending' | 'suspended';
  created_at: string;
}

export interface PublicContributor {
  id: string;
  name: string;
  email: string;
  organisation: string;
  institution: string;
  status: 'approved' | 'pending' | 'suspended';
  created_at: string;
}

export interface ReportRecord {
  id: string;
  opportunity_id: string;
  opportunity_slug: string;
  opportunity_title: string;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  created_at: string;
  resolved_at: string | null;
}

export interface NewsletterSubscription {
  id: string;
  first_name: string;
  email: string;
  consent: boolean;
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
  verification_token?: string;
  unsubscribe_token?: string;
  last_digest_sent_at?: string | null;
  sent_opportunity_ids?: string[];
  source?: string;
  subscribed_at: string;
  updated_at?: string;
}

export type WaitlistStatus = 'active' | 'invited' | 'converted' | 'unsubscribed';

export interface WaitlistSubscriber {
  id: string;
  full_name: string;
  email: string;
  institution: string;
  country?: string;
  state?: string;
  city?: string;
  categories?: string[];
  interests?: string[];
  marketing_consent: boolean;
  status: WaitlistStatus;
  source: string;
  created_at: string;
  updated_at: string;
}

export interface StudentAccountProfile {
  interests: string[];
  custom_interests: string[];
  institution: string;
  institution_id: string;
  institution_country: string;
  institution_state: string;
  institution_city: string;
  location_country: string;
  location_state: string;
  location_city: string;
  course: string;
  academic_level: string;
  skills: string[];
  career_interests: string;
  marketing_consent: boolean;
  onboarding_completed: boolean;
  onboarding_step: number;
  updated_at: string | null;
}

export interface StoredStudentUser {
  id: string;
  full_name: string;
  email: string;
  password_hash: string;
  role: 'student';
  profile: StudentAccountProfile;
  created_at: string;
  updated_at: string;
}

export interface PublicStudentUser {
  id: string;
  full_name: string;
  email: string;
  role: 'student';
  profile: StudentAccountProfile;
  created_at: string;
  updated_at: string;
}

export interface InstitutionEntry {
  id: string;
  name: string;
  short_name?: string;
  country: string;
  state: string;
  city: string;
  kind: 'university' | 'polytechnic' | 'college' | 'institute';
  lat?: number;
  lng?: number;
}

export interface PersonalizedOpportunityItem {
  opportunity: Opportunity;
  score: number;
  reasons: string[];
  distanceKm: number | null;
  eligibleForInstitution: boolean;
  eligibleForLocation: boolean;
  isRemoteAccessible: boolean;
  isPhysicalNearby: boolean;
}

export interface PersonalizedDiscoveryBuckets {
  recommendedForYou: PersonalizedOpportunityItem[];
  byInterests: PersonalizedOpportunityItem[];
  nearby: PersonalizedOpportunityItem[];
  forInstitution: PersonalizedOpportunityItem[];
  remote: PersonalizedOpportunityItem[];
}

export interface AdminAuditEntry {
  id: string;
  action: string;
  target_type:
    | 'submission'
    | 'opportunity'
    | 'category'
    | 'contributor'
    | 'announcement'
    | 'report'
    | 'subscriber'
    | 'source'
    | 'discovery'
    | 'seasonal'
    | 'content'
    | 'channel'
    | 'email';
  target_id: string;
  target_label: string;
  note: string;
  actor: string;
  timestamp: string;
}

export interface ChannelConfig {
  whatsapp_digits: string;
  whatsapp_channel_url: string;
  x_handle: string;
  x_url: string;
  community_tagline: string;
  updated_at?: string;
  updated_by?: string;
}

export interface PublicConfigResponse {
  whatsappConfigured: boolean;
  whatsappDigits: string | null;
  whatsappChannelUrl?: string | null;
  xConfigured?: boolean;
  xHandle?: string | null;
  xUrl?: string | null;
  communityTagline?: string | null;
  emailServiceConfigured: boolean;
  emailProvider?: 'gmail' | 'resend' | 'none';
  emailSandboxMode?: boolean;
  aiConfigured: boolean;
  firebaseProjectId?: string | null;
  firebaseDatabaseId?: string | null;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  body: string;
  created_at: string;
  active: boolean;
}

export type SourceGroupCategory =
  | 'official'
  | 'opportunity_platform'
  | 'events_community'
  | 'social_public';

export type SourceAccessMethod =
  | 'rss'
  | 'atom'
  | 'json_feed'
  | 'html_public'
  | 'manual_submission';

export type SourceReliabilityLevel = 'high' | 'medium' | 'unverified';

export interface SourceRegistryEntry {
  id: string;
  name: string;
  url: string;
  source_category: SourceGroupCategory;
  organisation: string;
  access_method: SourceAccessMethod;
  reliability: SourceReliabilityLevel;
  frequency_hours: number;
  last_checked_at: string | null;
  last_success_at: string | null;
  status: 'active' | 'paused' | 'error' | 'restricted';
  last_error: string | null;
  active: boolean;
  notes?: string;
}

export type DiscoveryCandidateStatus =
  | 'discovered'
  | 'processing'
  | 'under_review'
  | 'verified'
  | 'published'
  | 'rejected'
  | 'expired'
  | 'suspended';

export interface VerificationCheckDetail {
  check: string;
  passed: boolean;
  severity: 'info' | 'warning' | 'error';
  detail: string;
}

export interface RawDiscoveryRecord {
  id: string;
  source_id: string;
  source_name: string;
  raw_url: string;
  canonical_url: string;
  raw_title: string;
  raw_excerpt: string;
  discovered_at: string;
  pipeline_status: DiscoveryCandidateStatus;
  extractor_mode: 'gemini-structured' | 'heuristic-fallback';
  extracted_fields: Partial<SubmissionProposedFields> & {
    official_website?: string;
    eligible_countries?: string[];
    academic_level?: string;
    eligible_courses?: string[];
    age_requirements?: string;
    benefits_coverage?: string;
    event_duration?: string;
    interest_keywords?: string[];
    missing_fields?: string[];
  };
  verification_checks: VerificationCheckDetail[];
  duplicate_matches: {
    id: string;
    kind: 'opportunity' | 'submission' | 'discovery';
    title: string;
    score: number;
  }[];
  evidence_urls: string[];
  confidence_score: number;
  review_note: string | null;
  opportunity_id: string | null;
  updated_at: string;
}

export interface DiscoveryRunRecord {
  id: string;
  trigger: 'scheduled' | 'manual_admin' | 'cron_api';
  started_at: string;
  completed_at: string;
  sources_checked: number;
  new_discoveries: number;
  duplicates_skipped: number;
  verified_queued: number;
  auto_published?: number;
  expired_marked: number;
  errors: string[];
}

export interface SeasonalConfig {
  december_mode_enabled: boolean;
  headline: string;
  intro: string;
  show_countdown: boolean;
  show_santas_picks: boolean;
  show_december_events: boolean;
  updated_at: string;
  updated_by: string;
}

export interface CuratedContentRecord {
  id: string;
  kind: 'article' | 'event' | 'resource' | 'announcement';
  title: string;
  summary: string;
  url: string;
  tag: string;
  published_date: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  categories: OpportunityCategory[];
  tags: InterestTag[];
  interests?: string[];
  customInterests?: string[];
  onboardingComplete: boolean;
  onboardingStep?: number;
  emailDigestEnabled: boolean;
  pushRemindersEnabled: boolean;
  reminderIntervals: ReminderWindowDays[];
  updatedAt: string | null;
}

export interface StudentProfile {
  name: string;
  email: string;
  institution: string;
  institutionId?: string;
  institutionCountry?: string;
  institutionState?: string;
  institutionCity?: string;
  country?: string;
  state?: string;
  city?: string;
  course: string;
  academicLevel: string;
  location: string;
  skills: string[];
  experienceAreas: string;
  workExperience: string;
  volunteeringExperience: string;
  leadershipExperience: string;
  projectsCompleted: string;
  certifications: string;
  achievements: string;
  portfolioLinks: string;
  careerInterests: string;
  aiConsentGranted: boolean;
  updatedAt: string | null;
}

export type EligibilityCategory =
  | 'Appears eligible'
  | 'Potentially eligible — more information needed'
  | 'Appears not to meet one or more stated requirements';

export interface BeyondAIAssessment {
  eligibilityStatus: EligibilityCategory;
  eligibilitySummary: string;
  whatYouHave: string[];
  whatMayBeMissing: string[];
  preparationChecklist: string[];
  nextSteps: string[];
  clarifyingQuestions: string[];
  sourceReferences: string[];
  answer: string;
  disclaimer: string;
}

export interface BeyondAIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  assessment?: BeyondAIAssessment;
  timestamp: string;
}
