import { z } from 'zod';
import {
  INTEREST_TAGS,
  OPPORTUNITY_CATEGORIES,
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

export const submissionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, 'Title must be at least 4 characters')
    .max(140, 'Title must be under 140 characters'),
  category: z.enum(OPPORTUNITY_CATEGORIES as [string, ...string[]]),
  organiser: z
    .string()
    .trim()
    .min(2, 'Organiser name is required')
    .max(120, 'Organiser name must be under 120 characters'),
  contact_email: z
    .string()
    .trim()
    .email('Enter a valid private contact email')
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
  start_at: optionalIsoDateSchema,
  deadline_at: optionalIsoDateSchema,
  location: z
    .string()
    .trim()
    .min(2, 'Location or venue is required')
    .max(140, 'Location must be under 140 characters'),
  mode: z.enum(PARTICIPATION_MODES as [string, ...string[]]),
  eligibility: z
    .string()
    .trim()
    .min(3, 'Eligibility details are required')
    .max(240, 'Eligibility must be under 240 characters'),
  required_skills: z
    .array(z.string().trim().min(1).max(60))
    .max(12)
    .optional()
    .default([]),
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
    .max(8)
    .optional()
    .default([]),
});

export const reportSchema = z.object({
  opportunity_id: z.string().trim().min(1, 'Opportunity ID is required').max(100),
  reason: z.enum([
    'Expired or closed early',
    'Broken or incorrect link',
    'Inaccurate date, fee, or eligibility',
    'Duplicate listing',
    'Suspicious or unverified source',
  ]),
  details: z
    .string()
    .trim()
    .min(5, 'Please share brief details (at least 5 characters)')
    .max(600, 'Details must be under 600 characters'),
});

export const adminOpportunityPatchSchema = z.object({
  title: z.string().trim().min(4).max(140).optional(),
  summary: z.string().trim().min(10).max(260).optional(),
  description: z.string().trim().min(20).max(4000).optional(),
  category: z.enum(OPPORTUNITY_CATEGORIES as [string, ...string[]]).optional(),
  organiser: z.string().trim().min(2).max(120).optional(),
  banner_url: optionalBannerUrlSchema.optional(),
  source_url: httpUrlSchema.optional(),
  registration_url: httpUrlSchema.optional(),
  eligibility: z.string().trim().min(2).max(240).optional(),
  required_skills: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
  start_at: optionalIsoDateSchema,
  deadline_at: optionalIsoDateSchema,
  location: z.string().trim().min(2).max(140).optional(),
  mode: z.enum(PARTICIPATION_MODES as [string, ...string[]]).optional(),
  fee: z.string().trim().min(1).max(80).optional(),
  interest_tags: z.array(z.enum(INTEREST_TAGS as [string, ...string[]])).max(8).optional(),
  status: z
    .enum(['pending', 'published', 'rejected', 'expired', 'cancelled', 'archived'])
    .optional(),
  featured: z.boolean().optional(),
  rejection_reason: z.string().trim().max(400).nullable().optional(),
  mark_verified: z.boolean().optional(),
});
