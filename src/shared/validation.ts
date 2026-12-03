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
  frequency: z.enum(['weekly', 'deadlines', 'instant']).optional().default('weekly'),
});

export const newsletterUpdateSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(160),
  first_name: z.string().trim().min(1).max(80).optional(),
  categories: z.array(z.string().trim().min(1).max(64)).max(20).optional(),
  frequency: z.enum(['weekly', 'deadlines', 'instant']).optional(),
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

