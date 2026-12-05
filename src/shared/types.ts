export const DEFAULT_OPPORTUNITY_CATEGORIES = [
  'Scholarships',
  'Grants',
  'Fellowships',
  'Internships',
  'Graduate Trainee Programmes',
  'Competitions',
  'Hackathons',
  'Bootcamps',
  'Workshops',
  'Conferences',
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
  Events: 'Conferences',
  'Conferences & Events': 'Conferences',
  'Scholarships & Grants': 'Scholarships',
  Competitions: 'Competitions',
  'Competitions & Challenges': 'Competitions',
  'Graduate Programmes': 'Graduate Trainee Programmes',
  'Student Leadership': 'Leadership Programmes',
  'Training Programmes': 'Bootcamps',
  'Career Development': 'Mentorship Programmes',
  Entrepreneurship: 'Entrepreneurship Programmes',
  Other: 'Other Opportunities',
};

export function normalizeOpportunityCategory(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return 'Other Opportunities';
  const trimmed = raw.trim();
  return LEGACY_CATEGORY_ALIASES[trimmed] || trimmed;
}

export type OpportunityCategory = string;

export type ParticipationMode = 'Physical' | 'Online' | 'Hybrid';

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
  frequency: EmailFrequency;
  verified: boolean;
  verification_token?: string;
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
    | 'subscriber';
  target_id: string;
  target_label: string;
  note: string;
  actor: string;
  timestamp: string;
}

export interface PublicConfigResponse {
  whatsappConfigured: boolean;
  whatsappDigits: string | null;
  emailServiceConfigured: boolean;
  aiConfigured: boolean;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  body: string;
  created_at: string;
  active: boolean;
}

export interface SourceRegistryEntry {
  id: string;
  name: string;
  url: string;
  kind: 'Official University Notice' | 'Employer Career Page' | 'Structured Feed';
  cadence: string;
  active: boolean;
  roadmap_only: true;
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
