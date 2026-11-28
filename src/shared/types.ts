export type OpportunityCategory =
  | 'Events'
  | 'Volunteering'
  | 'Internships'
  | 'Scholarships'
  | 'Competitions'
  | 'Workshops';

export type ParticipationMode = 'Physical' | 'Online' | 'Hybrid';

export type OpportunityStatus =
  | 'pending'
  | 'published'
  | 'rejected'
  | 'expired'
  | 'cancelled'
  | 'archived';

export type InterestTag =
  | 'Technology'
  | 'Business'
  | 'Design'
  | 'Research'
  | 'Entrepreneurship'
  | 'Leadership'
  | 'Creative Arts'
  | 'Community Development';

export const OPPORTUNITY_CATEGORIES: OpportunityCategory[] = [
  'Events',
  'Volunteering',
  'Internships',
  'Scholarships',
  'Competitions',
  'Workshops',
];

export const INTEREST_TAGS: InterestTag[] = [
  'Technology',
  'Business',
  'Design',
  'Research',
  'Entrepreneurship',
  'Leadership',
  'Creative Arts',
  'Community Development',
];

export const PARTICIPATION_MODES: ParticipationMode[] = [
  'Physical',
  'Online',
  'Hybrid',
];

export interface Opportunity {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  category: OpportunityCategory;
  organiser: string;
  banner_url: string;
  source_url: string;
  registration_url: string;
  eligibility: string;
  required_skills: string[];
  start_at: string | null;
  deadline_at: string | null;
  location: string;
  mode: ParticipationMode;
  fee: string;
  interest_tags: InterestTag[];
  status: OpportunityStatus;
  is_sample: boolean;
  featured: boolean;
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
  summary: string;
  description: string;
  start_at: string | null;
  deadline_at: string | null;
  location: string;
  mode: ParticipationMode;
  eligibility: string;
  required_skills: string[];
  fee: string;
  source_url: string;
  registration_url: string;
  banner_url: string;
  interest_tags: InterestTag[];
}

export interface SubmissionRecord {
  id: string;
  submitter_contact_private: string;
  proposed_fields: SubmissionProposedFields;
  status: 'pending' | 'approved' | 'rejected';
  review_note: string | null;
  reviewer: string | null;
  opportunity_id: string | null;
  created_at: string;
  reviewed_at: string | null;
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
  updatedAt: string | null;
}
