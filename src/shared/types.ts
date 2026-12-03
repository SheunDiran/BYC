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
  subscribed_at: string;
  updated_at?: string;
}

export interface AdminAuditEntry {
  id: string;
  action: string;
  target_type: 'submission' | 'opportunity' | 'category' | 'contributor' | 'announcement' | 'report';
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
  onboardingComplete: boolean;
  emailDigestEnabled: boolean;
  pushRemindersEnabled: boolean;
  reminderIntervals: ReminderWindowDays[];
  updatedAt: string | null;
}

export interface StudentProfile {
  name: string;
  email: string;
  institution: string;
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
