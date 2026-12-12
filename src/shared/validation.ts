import { z } from 'zod';
import {
  INTEREST_TAGS,
  PARTICIPATION_MODES,
} from './types.ts';

export function isSafeHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const httpUrlSchema = z
  .string()
  .trim()
  .min(1, 'URL is required')
  .max(500, 'URL must be under 500 characters')
  .refine(isSafeHttpUrl, 'Enter a valid http:// or https:// URL');

const optionalBannerUrlSchema = z
  .string()
  .trim()
  .max(500, 'Banner URL must be under 500 characters')
  .refine(
    (val) => val === '' || val.startsWith('/src/assets/') || isSafeHttpUrl(val),
    'Banner must be a valid http:// or https:// URL'
  );

const optionalIsoDateSchema = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine(
    (val) => val === null || !Number.isNaN(Date.parse(val)),
    'Provide a valid date/time'
  );

const optionalStringArraySchema = z
  .array(z.string().trim().min(1).max(120))
  .max(15)
  .optional()
  .default([]);

export const submissionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, 'Title must be at least 4 characters')
    .max(140, 'Title must be under 140 characters'),
  category: z
    .string()
    .trim()
    .min(2, 'Category is required')
    .max(64, 'Category name is too long'),
  organiser: z
    .string()
    .trim()
    .min(2, 'Organiser name is required')
    .max(120, 'Organiser name must be under 120 characters'),
  institution: z
    .string()
    .trim()
    .max(120, 'Institution must be under 120 characters')
    .optional()
    .default('Multi-institution / Open'),
  contact_email: z
    .string()
    .trim()
    .email('Enter a valid contact email')
    .max(160, 'Email is too long'),
  summary: z
    .string()
    .trim()
    .min(15, 'Short summary must be at least 15 characters')
    .max(260, 'Short summary must be under 260 characters'),
  description: z
    .string()
    .trim()
    .min(30, 'Full description must be at least 30 characters')
    .max(4000, 'Full description must be under 4000 characters'),
  opening_at: optionalIsoDateSchema,
  start_at: optionalIsoDateSchema,
  deadline_at: optionalIsoDateSchema,
  location: z
    .string()
    .trim()
    .min(2, 'Location or delivery detail is required')
    .max(140, 'Location must be under 140 characters'),
  mode: z.enum(PARTICIPATION_MODES as [string, ...string[]]),
  eligibility: z
    .string()
    .trim()
    .min(3, 'Eligibility details are required')
    .max(240, 'Eligibility must be under 240 characters'),
  qualifications: optionalStringArraySchema,
  required_skills: optionalStringArraySchema,
  required_documents: optionalStringArraySchema,
  benefits: optionalStringArraySchema,
  application_instructions: z
    .string()
    .trim()
    .max(1200, 'Instructions must be under 1200 characters')
    .optional()
    .default(''),
  contact_info: z
    .string()
    .trim()
    .max(240, 'Contact info must be under 240 characters')
    .optional()
    .default(''),
  supporting_evidence: z
    .string()
    .trim()
    .max(600, 'Supporting evidence or reference must be under 600 characters')
    .optional()
    .default(''),
  fee: z
    .string()
    .trim()
    .min(1, 'Specify Free or exact fee')
    .max(80, 'Fee description must be under 80 characters'),
  source_url: httpUrlSchema,
  registration_url: httpUrlSchema,
  banner_url: optionalBannerUrlSchema.optional().default(''),
  interest_tags: z
    .array(z.enum(INTEREST_TAGS as [string, ...string[]]))
    .max(10)
    .optional()
    .default([]),
  save_as_draft: z.boolean().optional().default(false),
});

export const reportSchema = z.object({
  opportunity_id: z.string().trim().min(1, 'Opportunity ID is required').max(100),
  reason: z.enum([
    'Expired or closed deadline',
    'Broken link',
    'Incorrect or outdated information',
    'Misleading or suspicious listing',
    'Duplicate listing',
    'Wrong category',
    'Other',
    'Expired or closed early',
    'Broken or incorrect link',
    'Inaccurate date, fee, or eligibility',
    'Suspicious or unverified source',
    'The application link is broken',
    'The deadline is incorrect',
    'The opportunity has already closed',
    'The information is inaccurate',
    'The opportunity appears suspicious',
    'The listing is duplicated',
    'Another issue needs attention',
  ]),
  details: z
    .string()
    .trim()
    .min(5, 'Please share brief details (at least 5 characters)')
    .max(600, 'Details must be under 600 characters'),
});

export const newsletterSchema = z.object({
  first_name: z
    .string()
    .trim()
    .min(1, 'Enter your first name')
    .max(80, 'First name must be under 80 characters'),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .max(160, 'Email is too long'),
  consent: z.boolean().refine((val) => val === true, {
    message: 'Please confirm permission to receive updates.',
  }),
  categories: z.array(z.string().trim().min(1).max(64)).max(20).optional().default([]),
  interests: z.array(z.string().trim().min(1).max(64)).max(30).optional().default([]),
  location: z.string().trim().max(120).optional().default(''),
  frequency: z.enum(['weekly', 'deadlines', 'instant']).optional().default('weekly'),
  notify_matching_opportunities: z.boolean().optional().default(true),
  notify_deadlines: z.boolean().optional().default(true),
  notify_events: z.boolean().optional().default(true),
  notify_saved_updates: z.boolean().optional().default(true),
  notify_weekly_digest: z.boolean().optional().default(true),
});

export const newsletterUpdateSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(160),
  first_name: z.string().trim().min(1).max(80).optional(),
  categories: z.array(z.string().trim().min(1).max(64)).max(20).optional(),
  interests: z.array(z.string().trim().min(1).max(64)).max(30).optional(),
  location: z.string().trim().max(120).optional(),
  frequency: z.enum(['weekly', 'deadlines', 'instant']).optional(),
  notify_matching_opportunities: z.boolean().optional(),
  notify_deadlines: z.boolean().optional(),
  notify_events: z.boolean().optional(),
  notify_saved_updates: z.boolean().optional(),
  notify_weekly_digest: z.boolean().optional(),
});

export const contributorRegisterSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required').max(100),
  email: z.string().trim().email('Enter a valid email address').max(160),
  organisation: z.string().trim().min(2, 'Organisation or club name is required').max(120),
  institution: z.string().trim().min(2, 'Institution or city is required').max(120),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const contributorLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(160),
  password: z.string().min(1, 'Password is required').max(128),
});

export const adminOpportunityPatchSchema = z.object({
  title: z.string().trim().min(4).max(140).optional(),
  summary: z.string().trim().min(10).max(260).optional(),
  description: z.string().trim().min(20).max(4000).optional(),
  category: z.string().trim().min(2).max(64).optional(),
  organiser: z.string().trim().min(2).max(120).optional(),
  institution: z.string().trim().min(2).max(120).optional(),
  banner_url: optionalBannerUrlSchema.optional(),
  source_url: httpUrlSchema.optional(),
  registration_url: httpUrlSchema.optional(),
  eligibility: z.string().trim().min(2).max(240).optional(),
  qualifications: optionalStringArraySchema.optional(),
  required_skills: optionalStringArraySchema.optional(),
  required_documents: optionalStringArraySchema.optional(),
  benefits: optionalStringArraySchema.optional(),
  application_instructions: z.string().trim().max(1200).optional(),
  contact_info: z.string().trim().max(240).optional(),
  opening_at: optionalIsoDateSchema,
  start_at: optionalIsoDateSchema,
  deadline_at: optionalIsoDateSchema,
  location: z.string().trim().min(2).max(140).optional(),
  mode: z.enum(PARTICIPATION_MODES as [string, ...string[]]).optional(),
  fee: z.string().trim().min(1).max(80).optional(),
  interest_tags: z.array(z.enum(INTEREST_TAGS as [string, ...string[]])).max(10).optional(),
  status: z
    .enum(['draft', 'pending', 'approved', 'published', 'rejected', 'expired', 'cancelled', 'archived'])
    .optional(),
  featured: z.boolean().optional(),
  is_santas_pick: z.boolean().optional(),
  official_website: z.string().trim().max(500).optional(),
  eligible_countries: optionalStringArraySchema.optional(),
  academic_level: z.string().trim().max(120).optional(),
  eligible_courses: optionalStringArraySchema.optional(),
  age_requirements: z.string().trim().max(120).optional(),
  benefits_coverage: z.string().trim().max(240).optional(),
  event_duration: z.string().trim().max(120).optional(),
  verification_status: z
    .enum(['verified', 'under_review', 'unverified', 'expired', 'suspended'])
    .optional(),
  rejection_reason: z.string().trim().max(400).nullable().optional(),
  mark_verified: z.boolean().optional(),
});

export const consentedStudentContextSchema = z.object({
  institution: z.string().trim().max(120).optional().default(''),
  course: z.string().trim().max(120).optional().default(''),
  academicLevel: z.string().trim().max(80).optional().default(''),
  location: z.string().trim().max(120).optional().default(''),
  skills: z.array(z.string().trim().max(80)).max(20).optional().default([]),
  experienceAreas: z.string().trim().max(600).optional().default(''),
  workExperience: z.string().trim().max(800).optional().default(''),
  volunteeringExperience: z.string().trim().max(800).optional().default(''),
  leadershipExperience: z.string().trim().max(800).optional().default(''),
  projectsCompleted: z.string().trim().max(800).optional().default(''),
  certifications: z.string().trim().max(600).optional().default(''),
  achievements: z.string().trim().max(600).optional().default(''),
  portfolioLinks: z.string().trim().max(600).optional().default(''),
  careerInterests: z.string().trim().max(500).optional().default(''),
  extraContext: z.string().trim().max(1000).optional().default(''),
});

export const aiExplainSchema = z.object({
  opportunity_id: z.string().trim().min(1).max(120),
  mode: z.enum(['assess', 'chat']).optional().default('assess'),
  question: z.string().trim().max(600).optional().default(''),
  student_profile: consentedStudentContextSchema.nullable().optional().default(null),
  clarification_answers: z
    .array(
      z.object({
        question: z.string().trim().max(300),
        answer: z.string().trim().max(500),
      })
    )
    .max(8)
    .optional()
    .default([]),
});

export const cvParseSchema = z.object({
  cv_text: z.string().trim().min(40, 'Paste or upload at least 40 characters from your CV.').max(12000),
  consent: z.boolean().refine((val) => val === true, {
    message: 'Explicit consent is required before extracting CV details.',
  }),
});

export const ingestionPreviewSchema = z.object({
  raw_text: z.string().trim().min(20, 'Paste an announcement message (20+ characters).').max(6000),
  source_channel: z.string().trim().max(100).optional().default('WhatsApp Community Forward (Prototype)'),
});

export const waitlistSignupSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Please enter your full name (at least 2 characters).')
    .max(120, 'Full name must be under 120 characters.'),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(160, 'Email address is too long.'),
  institution: z
    .string()
    .trim()
    .max(140, 'Institution name must be under 140 characters.')
    .optional()
    .default(''),
  country: z.string().trim().max(80).optional().default(''),
  state: z.string().trim().max(80).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  categories: z.array(z.string().trim().min(1).max(64)).max(20).optional().default([]),
  interests: z.array(z.string().trim().min(1).max(64)).max(30).optional().default([]),
  marketing_consent: z.boolean().optional().default(false),
  source: z.string().trim().max(80).optional().default('landing_waitlist'),
});

export const adminSubscriberPatchSchema = z.object({
  status: z.enum(['active', 'invited', 'converted', 'unsubscribed']),
});

export const studentRegisterSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(120, 'Full name must be under 120 characters.'),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(160, 'Email is too long.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
  institution: z.string().trim().max(140).optional().default(''),
  institution_id: z.string().trim().max(80).optional().default(''),
  institution_country: z.string().trim().max(80).optional().default(''),
  institution_state: z.string().trim().max(80).optional().default(''),
  institution_city: z.string().trim().max(80).optional().default(''),
  location_country: z.string().trim().max(80).optional().default(''),
  location_state: z.string().trim().max(80).optional().default(''),
  location_city: z.string().trim().max(80).optional().default(''),
  interests: z.array(z.string().trim().min(1).max(64)).max(40).optional().default([]),
  custom_interests: z
    .array(
      z
        .string()
        .trim()
        .min(2)
        .max(40)
        .regex(/^[\p{L}\p{N}\s&/+.-]+$/u, 'Custom interests contain unsupported characters.')
    )
    .max(20)
    .optional()
    .default([]),
  marketing_consent: z.boolean().optional().default(false),
  onboarding_completed: z.boolean().optional().default(false),
  onboarding_step: z.number().int().min(1).max(5).optional().default(1),
});

export const studentLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(160),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const studentProfileUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  interests: z.array(z.string().trim().min(1).max(64)).max(40).optional(),
  custom_interests: z
    .array(
      z
        .string()
        .trim()
        .min(2)
        .max(40)
        .regex(/^[\p{L}\p{N}\s&/+.-]+$/u, 'Custom interests contain unsupported characters.')
    )
    .max(20)
    .optional(),
  institution: z.string().trim().max(140).optional(),
  institution_id: z.string().trim().max(80).optional(),
  institution_country: z.string().trim().max(80).optional(),
  institution_state: z.string().trim().max(80).optional(),
  institution_city: z.string().trim().max(80).optional(),
  location_country: z.string().trim().max(80).optional(),
  location_state: z.string().trim().max(80).optional(),
  location_city: z.string().trim().max(80).optional(),
  course: z.string().trim().max(120).optional(),
  academic_level: z.string().trim().max(80).optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(25).optional(),
  career_interests: z.string().trim().max(400).optional(),
  marketing_consent: z.boolean().optional(),
  onboarding_completed: z.boolean().optional(),
  onboarding_step: z.number().int().min(1).max(5).optional(),
});

export const sourceRegistrySchema = z.object({
  name: z.string().trim().min(2, 'Source name is required').max(120),
  url: httpUrlSchema,
  source_category: z.enum(['official', 'opportunity_platform', 'events_community', 'social_public']),
  organisation: z.string().trim().min(2, 'Organisation name is required').max(120),
  access_method: z.enum(['rss', 'atom', 'json_feed', 'html_public', 'manual_submission']),
  reliability: z.enum(['high', 'medium', 'unverified']).optional().default('medium'),
  frequency_hours: z.coerce.number().int().min(1).max(720).optional().default(24),
  active: z.boolean().optional().default(true),
  notes: z.string().trim().max(400).optional().default(''),
});

export const sourceRegistryPatchSchema = sourceRegistrySchema.partial().extend({
  status: z.enum(['active', 'paused', 'error', 'restricted']).optional(),
});

export const discoveryDecisionSchema = z.object({
  action: z.enum(['publish', 'verify', 'reject', 'suspend']),
  review_note: z.string().trim().max(500).optional().default(''),
  featured: z.boolean().optional().default(false),
  is_santas_pick: z.boolean().optional().default(false),
  edited_fields: z.record(z.string(), z.unknown()).optional(),
});

export const seasonalConfigSchema = z.object({
  december_mode_enabled: z.boolean().optional(),
  headline: z.string().trim().min(3).max(120).optional(),
  intro: z.string().trim().min(5).max(320).optional(),
  show_countdown: z.boolean().optional(),
  show_santas_picks: z.boolean().optional(),
  show_december_events: z.boolean().optional(),
});

export const curatedContentSchema = z.object({
  kind: z.enum(['article', 'event', 'resource', 'announcement']),
  title: z.string().trim().min(4).max(160),
  summary: z.string().trim().min(10).max(500),
  url: httpUrlSchema,
  tag: z.string().trim().max(60).optional().default('Student Guide'),
  published_date: optionalIsoDateSchema,
  active: z.boolean().optional().default(true),
});

export const waitlistBroadcastSchema = z.object({
  subject: z.string().trim().min(4, 'Enter an email subject').max(140),
  headline: z.string().trim().min(4, 'Enter a headline').max(160),
  message: z.string().trim().min(15, 'Enter an announcement message').max(2500),
  ctaLabel: z.string().trim().max(60).optional().default('Explore Beyond the Classroom'),
  ctaUrl: httpUrlSchema.optional(),
  audience: z.enum(['opted_in', 'all_active']).optional().default('opted_in'),
  festiveTheme: z.boolean().optional().default(true),
  extraRecipients: z
    .array(
      z.object({
        email: z.string().trim().email().max(180),
        name: z.string().trim().max(120).optional().default('Student'),
        marketing_consent: z.boolean().optional().default(true),
      })
    )
    .max(500)
    .optional()
    .default([]),
});

export const channelConfigSchema = z.object({
  whatsapp_digits: z
    .string()
    .trim()
    .max(24)
    .transform((v) => v.replace(/\D/g, '').slice(0, 16))
    .refine(
      (v) => v === '' || (v.length >= 8 && v.length <= 16),
      'Enter 8–16 digits with country code (e.g. 2348012345678), or leave blank.'
    )
    .optional()
    .default(''),
  whatsapp_channel_url: z
    .string()
    .trim()
    .max(300)
    .refine(
      (v) => v === '' || isSafeHttpUrl(v),
      'Enter a valid https:// WhatsApp Channel or Community invite URL.'
    )
    .optional()
    .default(''),
  x_handle: z
    .string()
    .trim()
    .max(60)
    .transform((v) => {
      const cleaned = v.replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 30);
      return cleaned ? `@${cleaned}` : '';
    })
    .optional()
    .default(''),
  x_url: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === '' || isSafeHttpUrl(v), 'Enter a valid https:// X profile URL.')
    .optional()
    .default(''),
  community_tagline: z.string().trim().max(240).optional().default(''),
});

export const adminTestEmailSchema = z.object({
  to: z.string().trim().email('Enter a valid recipient email address.').max(180),
  recipientName: z.string().trim().max(80).optional().default('Admin'),
});

export const liveScoutSchema = z.object({
  query: z.string().trim().min(2, 'Enter at least 2 characters to search across the web.').max(180),
  location: z.string().trim().max(120).optional().default(''),
  category: z.string().trim().max(80).optional().default(''),
});




