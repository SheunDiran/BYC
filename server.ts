import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  claimInitialAdminPasscode,
  getAdminAuthStatus,
  getStore,
  hashPassword,
  issueAdminToken,
  issueContributorToken,
  makeUniqueSlug,
  sanitizePublicContributor,
  saveStore,
  verifyAdminPasscode,
  verifyAdminToken,
  verifyContributorToken,
  verifyPasswordHash,
} from './src/server/store.ts';
import type {
  BeyondAIAssessment,
  CategoryEntry,
  ContributorAccount,
  EligibilityCategory,
  InterestTag,
  NewsletterSubscription,
  Opportunity,
  OpportunityCategory,
  ParticipationMode,
  PlatformAnnouncement,
  ReportRecord,
  SubmissionProposedFields,
  SubmissionRecord,
} from './src/shared/types.ts';
import {
  adminOpportunityPatchSchema,
  aiExplainSchema,
  contributorLoginSchema,
  contributorRegisterSchema,
  cvParseSchema,
  ingestionPreviewSchema,
  newsletterSchema,
  reportSchema,
  submissionSchema,
} from './src/shared/validation.ts';

dotenv.config();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '150kb' }));

// Simple in-memory rate limiter for public write & AI endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      'unknown';
    const now = Date.now();
    const bucket = rateBuckets.get(ip);
    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxRequests) {
      return res.status(429).json({
        error: 'Too many requests. Please wait a few minutes before trying again.',
      });
    }
    bucket.count += 1;
    return next();
  };
}

interface AuthedRequest extends Request {
  contributor?: ContributorAccount;
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!verifyAdminToken(token)) {
    return res.status(401).json({ error: 'Invalid or expired admin session.' });
  }
  return next();
}

function requireContributor(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Contributor sign-in required.' });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const contributorId = verifyContributorToken(token);
  if (!contributorId) {
    return res.status(401).json({ error: 'Invalid or expired contributor session.' });
  }
  const store = getStore();
  const contributor = store.contributors.find((c) => c.id === contributorId);
  if (!contributor) {
    return res.status(401).json({ error: 'Contributor account not found.' });
  }
  if (contributor.status === 'suspended') {
    return res.status(403).json({
      error: 'Your contributor account has been suspended by moderation.',
    });
  }
  req.contributor = contributor;
  return next();
}

function sanitizePublicOpportunity(opp: Opportunity): Omit<Opportunity, 'rejection_reason'> {
  const { rejection_reason: _omit, ...rest } = opp;
  return rest;
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, timezone: 'Africa/Lagos (WAT, UTC+1)' });
});

function wrapPcmAsWavIfNeeded(buf: Buffer, mimeType?: string): Buffer {
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF') {
    return buf;
  }
  const rateMatch = mimeType?.match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + buf.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(buf.length, 40);
  return Buffer.concat([header, buf]);
}

// Brand voiceover audio via Gemini TTS (cached in data/brand-intro.wav & public/brand-intro.wav)
let brandAudioCache: Buffer | null = null;
const BRAND_AUDIO_PATH = path.resolve(process.cwd(), 'data', 'brand-intro.wav');
const PUBLIC_AUDIO_PATH = path.resolve(process.cwd(), 'public', 'brand-intro.wav');

app.get('/api/brand-audio', async (_req: Request, res: Response) => {
  try {
    if (!brandAudioCache && fs.existsSync(BRAND_AUDIO_PATH)) {
      brandAudioCache = fs.readFileSync(BRAND_AUDIO_PATH);
    }
    if (!brandAudioCache && fs.existsSync(PUBLIC_AUDIO_PATH)) {
      brandAudioCache = fs.readFileSync(PUBLIC_AUDIO_PATH);
    }
    if (brandAudioCache) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(brandAudioCache);
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(503).json({
        error: 'Brand voice audio requires a configured GEMINI_API_KEY in Settings > Secrets.',
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const scriptText =
      'Beyond the Classroom. Discover opportunities, go further, and take your next step beyond lectures.';

    const ttsResponse = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [{ text: scriptText }],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Charon' },
          },
        },
      },
    });

    const parts = ttsResponse.candidates?.[0]?.content?.parts || [];
    const audioPart = parts.find((p) => p.inlineData?.data);
    const base64Audio = audioPart?.inlineData?.data;
    const mimeType = audioPart?.inlineData?.mimeType;
    if (!base64Audio) {
      return res.status(502).json({
        error: 'Voice generation returned an empty audio stream.',
      });
    }

    const rawBuffer = Buffer.from(base64Audio, 'base64');
    const wavBuffer = wrapPcmAsWavIfNeeded(rawBuffer, mimeType);

    const dataDir = path.dirname(BRAND_AUDIO_PATH);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    fs.writeFileSync(BRAND_AUDIO_PATH, wavBuffer);
    brandAudioCache = wavBuffer;

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(wavBuffer);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown TTS error';
    console.error('Brand audio TTS error:', detail);
    return res.status(502).json({
      error: 'Unable to synthesize brand voiceover right now.',
    });
  }
});

// Public GET categories (expandable via Admin)
app.get('/api/categories', (_req: Request, res: Response) => {
  const store = getStore();
  const categories = [...store.categories]
    .filter((c) => c.active)
    .sort((a, b) => a.sort_order - b.sort_order);
  res.json({ categories });
});

// Public GET active platform announcements
app.get('/api/announcements', (_req: Request, res: Response) => {
  const store = getStore();
  const announcements = store.announcements
    .filter((a) => a.active)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  res.json({ announcements });
});

// Public GET opportunities
app.get('/api/opportunities', (req: Request, res: Response) => {
  const store = getStore();
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const mode = typeof req.query.mode === 'string' ? req.query.mode.trim() : '';
  const tag = typeof req.query.tag === 'string' ? req.query.tag.trim() : '';
  const location =
    typeof req.query.location === 'string' ? req.query.location.trim().toLowerCase() : '';
  const institution =
    typeof req.query.institution === 'string' ? req.query.institution.trim().toLowerCase() : '';
  const deadlineWindow =
    typeof req.query.deadlineWindow === 'string' ? req.query.deadlineWindow.trim() : '';
  const includeClosed = req.query.includeClosed === 'true';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'closing_soon';

  let list = store.opportunities.filter((item) => {
    if (includeClosed) {
      return (
        item.status === 'published' ||
        item.status === 'expired' ||
        item.status === 'cancelled'
      );
    }
    return item.status === 'published';
  });

  if (category && category !== 'All') {
    list = list.filter((item) => item.category === category);
  }
  if (mode && mode !== 'All') {
    list = list.filter((item) => item.mode === mode);
  }
  if (tag) {
    list = list.filter((item) => item.interest_tags.includes(tag as InterestTag));
  }
  if (location) {
    list = list.filter((item) => item.location.toLowerCase().includes(location));
  }
  if (institution && institution !== 'all') {
    list = list.filter(
      (item) =>
        item.institution.toLowerCase().includes(institution) ||
        item.location.toLowerCase().includes(institution)
    );
  }
  if (deadlineWindow && deadlineWindow !== 'all') {
    const now = Date.now();
    list = list.filter((item) => {
      if (deadlineWindow === 'rolling') return !item.deadline_at;
      if (!item.deadline_at) return false;
      const ms = Date.parse(item.deadline_at);
      if (Number.isNaN(ms) || ms < now) return false;
      const days = (ms - now) / (1000 * 60 * 60 * 24);
      if (deadlineWindow === 'week') return days <= 7;
      if (deadlineWindow === 'two_weeks') return days <= 14;
      if (deadlineWindow === 'month') return days <= 30;
      return true;
    });
  }
  if (q) {
    list = list.filter((item) => {
      const haystack = [
        item.title,
        item.summary,
        item.organiser,
        item.institution,
        item.location,
        item.category,
        item.eligibility,
        ...item.qualifications,
        ...item.required_skills,
        ...item.interest_tags,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  list.sort((a, b) => {
    if (sort === 'newest') {
      return (
        Date.parse(b.published_at || b.created_at) -
        Date.parse(a.published_at || a.created_at)
      );
    }
    if (sort === 'upcoming_start') {
      const aStart = a.start_at ? Date.parse(a.start_at) : Number.MAX_SAFE_INTEGER;
      const bStart = b.start_at ? Date.parse(b.start_at) : Number.MAX_SAFE_INTEGER;
      return aStart - bStart;
    }
    const aOpen = a.status === 'published' ? 0 : 1;
    const bOpen = b.status === 'published' ? 0 : 1;
    if (aOpen !== bOpen) return aOpen - bOpen;
    const aDead = a.deadline_at ? Date.parse(a.deadline_at) : Number.MAX_SAFE_INTEGER;
    const bDead = b.deadline_at ? Date.parse(b.deadline_at) : Number.MAX_SAFE_INTEGER;
    return aDead - bDead;
  });

  res.json({
    opportunities: list.map(sanitizePublicOpportunity),
    total: list.length,
  });
});

// Public GET single opportunity by slug
app.get('/api/opportunities/:slug', (req: Request, res: Response) => {
  const store = getStore();
  const opp = store.opportunities.find(
    (item) =>
      item.slug === req.params.slug &&
      (item.status === 'published' ||
        item.status === 'expired' ||
        item.status === 'cancelled')
  );
  if (!opp) {
    return res.status(404).json({ error: 'Opportunity not found.' });
  }
  return res.json({ opportunity: sanitizePublicOpportunity(opp) });
});

const VALID_ELIGIBILITY_STATUSES: EligibilityCategory[] = [
  'Appears eligible',
  'Potentially eligible — more information needed',
  'Appears not to meet one or more stated requirements',
];

function normalizeEligibilityStatus(raw?: string): EligibilityCategory {
  if (!raw) return 'Potentially eligible — more information needed';
  const exact = VALID_ELIGIBILITY_STATUSES.find(
    (status) => status.toLowerCase() === raw.trim().toLowerCase()
  );
  if (exact) return exact;
  const lower = raw.toLowerCase();
  if (lower.includes('not to meet') || lower.includes('ineligible')) {
    return 'Appears not to meet one or more stated requirements';
  }
  if (lower.includes('more information') || lower.includes('potentially')) {
    return 'Potentially eligible — more information needed';
  }
  if (lower.includes('appears eligible')) {
    return 'Appears eligible';
  }
  return 'Potentially eligible — more information needed';
}

// Beyond AI — Opportunity Intelligence Assistant (Part 6)
app.post('/api/ai/explain', rateLimit(25, 10 * 60 * 1000), async (req: Request, res: Response) => {
  const parsed = aiExplainSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please select an opportunity and provide a valid question or context.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const {
    opportunity_id: opportunityId,
    mode,
    question,
    student_profile: studentProfile,
    clarification_answers: clarificationAnswers,
  } = parsed.data;

  const store = getStore();
  const opp = store.opportunities.find(
    (o) =>
      o.id === opportunityId &&
      (o.status === 'published' || o.status === 'expired' || o.status === 'cancelled')
  );
  if (!opp) {
    return res.status(404).json({ error: 'Opportunity not found.' });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return res.status(503).json({
      error:
        'Beyond AI is unavailable until GEMINI_API_KEY is configured on the server.',
    });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });

    const contextPayload = {
      title: opp.title,
      category: opp.category,
      organiser: opp.organiser,
      institution: opp.institution,
      status: opp.status,
      is_sample: opp.is_sample,
      location: opp.location,
      mode: opp.mode,
      fee: opp.fee,
      eligibility: opp.eligibility,
      qualifications: opp.qualifications,
      required_skills: opp.required_skills,
      benefits: opp.benefits,
      application_instructions: opp.application_instructions,
      opening_at: opp.opening_at,
      start_at: opp.start_at,
      deadline_at: opp.deadline_at,
      summary: opp.summary,
      description: opp.description,
    };

    const hasProfileDetails =
      Boolean(studentProfile) &&
      Object.values(studentProfile!).some((val) =>
        Array.isArray(val) ? val.length > 0 : Boolean(String(val).trim())
      );

    const effectiveQuestion =
      question.trim() ||
      'Assess my likely eligibility against this opportunity, summarise what I already have versus what may be missing, and outline how I should prepare.';

    const prompt = [
      'You are Beyond AI, the intelligent student opportunity companion for Beyond the Classroom.',
      'Your role is to help an undergraduate or student understand whether they fit this opportunity and how to prepare honestly and effectively.',
      '',
      'STRICT GROUNDING & HONESTY RULES:',
      '1. Separate opportunity-stated facts from student-supplied profile details and general preparation guidance.',
      '2. NEVER invent opportunity eligibility criteria, stipends, or deadlines. If the listing omits a detail, explicitly note "Not supplied by source."',
      '3. NEVER guarantee admission or selection. Always frame eligibility honestly using one of the 3 exact categories:',
      '   - "Appears eligible"',
      '   - "Potentially eligible — more information needed"',
      '   - "Appears not to meet one or more stated requirements"',
      '4. In `whatMayBeMissing`, distinguish clearly between (a) information the student has NOT provided in their profile yet, versus (b) stated skills or requirements they appear to lack.',
      '5. If NO consented student profile was supplied, set eligibilityStatus to "Potentially eligible — more information needed" (unless the listing explicitly welcomes everyone with zero prerequisites) and ask 2-4 focused `clarifyingQuestions`.',
      '6. Use Nigerian/West African university context gracefully where relevant (100L-500L, NYSC, campus clubs, CV/statement norms) without assuming facts not stated.',
      '',
      `OPPORTUNITY RECORD (VERIFIED SOURCE DATA):\n${JSON.stringify(contextPayload, null, 2)}`,
      '',
      hasProfileDetails
        ? `CONSENTED STUDENT PROFILE:\n${JSON.stringify(studentProfile, null, 2)}`
        : 'CONSENTED STUDENT PROFILE: None supplied by student for this query.',
      '',
      clarificationAnswers.length > 0
        ? `STUDENT CLARIFICATION ANSWERS:\n${JSON.stringify(clarificationAnswers, null, 2)}`
        : 'STUDENT CLARIFICATION ANSWERS: None yet.',
      '',
      `REQUEST MODE: ${mode}`,
      `STUDENT PROMPT: ${effectiveQuestion}`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            eligibilityStatus: {
              type: Type.STRING,
              description:
                'Must be one of: "Appears eligible", "Potentially eligible — more information needed", or "Appears not to meet one or more stated requirements".',
            },
            eligibilitySummary: {
              type: Type.STRING,
              description: '2-3 crisp sentences explaining why this status fits based strictly on opportunity rules and student facts.',
            },
            whatYouHave: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Relevant strengths, academic level, skills, or experiences confirmed in the student profile/clarifications. Empty array if no profile supplied.',
            },
            whatMayBeMissing: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Gaps between listing criteria and student facts, clearly noting whether a detail was simply not provided vs missing.',
            },
            preparationChecklist: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3-5 concrete documents, CV highlights, portfolio items, or skills to prepare before applying.',
            },
            nextSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-4 immediate, practical actions to take next.',
            },
            clarifyingQuestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-4 concise questions the student can answer to sharpen the eligibility assessment.',
            },
            sourceReferences: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-4 specific eligibility/deadline/fee facts quoted or referenced directly from the opportunity record.',
            },
            answer: {
              type: Type.STRING,
              description: 'Helpful conversational answer addressing the student prompt clearly and warmly.',
            },
          },
        },
      },
    });

    const rawText = (response.text || '').trim();
    if (!rawText) {
      return res.status(502).json({
        error: 'Beyond AI returned an empty response. Please try again.',
      });
    }

    const parsedJson = JSON.parse(rawText) as Partial<BeyondAIAssessment>;
    const disclaimer =
      'Beyond AI analysis is grounded in this listing’s stored details and any profile info you chose to share. It is guidance—not an admission decision. Confirm final terms on the official link.';

    const assessment: BeyondAIAssessment = {
      eligibilityStatus: normalizeEligibilityStatus(parsedJson.eligibilityStatus),
      eligibilitySummary:
        parsedJson.eligibilitySummary?.trim() ||
        'Review the requirements against your current academic standing and background.',
      whatYouHave: Array.isArray(parsedJson.whatYouHave) ? parsedJson.whatYouHave.filter(Boolean) : [],
      whatMayBeMissing: Array.isArray(parsedJson.whatMayBeMissing)
        ? parsedJson.whatMayBeMissing.filter(Boolean)
        : [],
      preparationChecklist: Array.isArray(parsedJson.preparationChecklist)
        ? parsedJson.preparationChecklist.filter(Boolean)
        : [],
      nextSteps: Array.isArray(parsedJson.nextSteps) ? parsedJson.nextSteps.filter(Boolean) : [],
      clarifyingQuestions: Array.isArray(parsedJson.clarifyingQuestions)
        ? parsedJson.clarifyingQuestions.filter(Boolean)
        : [],
      sourceReferences: Array.isArray(parsedJson.sourceReferences)
        ? parsedJson.sourceReferences.filter(Boolean)
        : [],
      answer: parsedJson.answer?.trim() || parsedJson.eligibilitySummary?.trim() || '',
      disclaimer,
    };

    return res.json({
      assessment,
      answer: assessment.answer,
      disclaimer,
    });
  } catch (err) {
    console.error('Beyond AI assistant error:', err instanceof Error ? err.message : err);
    return res.status(502).json({
      error: 'Unable to reach Beyond AI right now. Please try again in a moment.',
    });
  }
});

// Consent-gated CV Extraction Preview (Part 6B)
app.post('/api/ai/parse-cv', rateLimit(10, 10 * 60 * 1000), async (req: Request, res: Response) => {
  const parsed = cvParseSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Explicit consent and CV text are required.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return res.status(503).json({
      error: 'CV extraction requires GEMINI_API_KEY to be configured on the server.',
    });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = [
      'Extract structured student profile details from the CV text below.',
      'STRICT RULES:',
      '1. Extract ONLY facts explicitly present in the text. Never fabricate degrees, roles, awards, or links.',
      '2. Leave fields as empty string "" or empty array [] if not clearly stated.',
      '3. Keep each extracted text summary concise and ready for the student to review and edit before saving.',
      '',
      `CV TEXT:\n${parsed.data.cv_text}`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            institution: { type: Type.STRING },
            course: { type: Type.STRING },
            academicLevel: { type: Type.STRING },
            location: { type: Type.STRING },
            skills: { type: Type.ARRAY, items: { type: Type.STRING } },
            workExperience: { type: Type.STRING },
            volunteeringExperience: { type: Type.STRING },
            leadershipExperience: { type: Type.STRING },
            projectsCompleted: { type: Type.STRING },
            certifications: { type: Type.STRING },
            achievements: { type: Type.STRING },
            portfolioLinks: { type: Type.STRING },
            careerInterests: { type: Type.STRING },
            extractionNotes: { type: Type.STRING },
          },
        },
      },
    });

    const raw = (response.text || '').trim();
    if (!raw) {
      return res.status(502).json({ error: 'CV parser returned an empty response.' });
    }
    const extracted = JSON.parse(raw) as Record<string, unknown>;
    return res.json({ extracted });
  } catch (err) {
    console.error('CV parse error:', err instanceof Error ? err.message : err);
    return res.status(502).json({
      error: 'Unable to parse CV text right now. You can enter or edit your profile fields manually.',
    });
  }
});

// Newsletter subscription & unsubscribe (Screen 13)
app.post('/api/newsletter', rateLimit(15, 10 * 60 * 1000), (req: Request, res: Response) => {
  const parsed = newsletterSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please enter your first name, a valid email, and confirm consent.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }
  const emailLower = parsed.data.email.toLowerCase();
  const store = getStore();
  const existing = store.newsletter.find((n) => n.email.toLowerCase() === emailLower);
  if (existing) {
    existing.first_name = parsed.data.first_name;
    existing.consent = true;
    saveStore(store);
    return res.json({
      ok: true,
      email: existing.email,
      message: 'Your weekly opportunity digest preferences are updated.',
    });
  }

  const sub: NewsletterSubscription = {
    id: `nl-${crypto.randomUUID()}`,
    first_name: parsed.data.first_name,
    email: emailLower,
    consent: true,
    subscribed_at: new Date().toISOString(),
  };
  store.newsletter.unshift(sub);
  saveStore(store);

  return res.status(201).json({
    ok: true,
    email: sub.email,
    message: 'Subscribed! You will receive curated deadline alerts and opportunities.',
  });
});

app.delete('/api/newsletter', rateLimit(15, 10 * 60 * 1000), (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email) {
    return res.status(400).json({ error: 'Provide the email address to unsubscribe.' });
  }
  const store = getStore();
  const before = store.newsletter.length;
  store.newsletter = store.newsletter.filter((n) => n.email.toLowerCase() !== email);
  if (store.newsletter.length === before) {
    return res.status(404).json({ error: 'Email not found on the digest list.' });
  }
  saveStore(store);
  return res.json({ ok: true, message: 'Unsubscribed from Beyond the Classroom updates.' });
});

// Reject legacy anonymous public publishing explicitly — submissions now require contributor auth & review
app.post('/api/submissions', (_req: Request, res: Response) => {
  return res.status(401).json({
    error:
      'Submitting an opportunity requires contributor registration or sign-in on Contribute, followed by moderator approval.',
  });
});

// Contributor Authentication (Screens 15 & 16)
app.post('/api/contributor/register', rateLimit(10, 15 * 60 * 1000), (req: Request, res: Response) => {
  const parsed = contributorRegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please check your registration details.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const store = getStore();
  const emailLower = parsed.data.email.toLowerCase();
  if (store.contributors.some((c) => c.email.toLowerCase() === emailLower)) {
    return res.status(409).json({
      error: 'An account with this email already exists. Please sign in instead.',
    });
  }

  const account: ContributorAccount = {
    id: `contrib-${crypto.randomUUID()}`,
    name: parsed.data.name,
    email: emailLower,
    organisation: parsed.data.organisation,
    institution: parsed.data.institution,
    password_hash: hashPassword(parsed.data.password),
    status: 'approved',
    created_at: new Date().toISOString(),
  };

  store.contributors.unshift(account);
  saveStore(store);

  const token = issueContributorToken(account.id);
  return res.status(201).json({
    token,
    contributor: sanitizePublicContributor(account),
  });
});

app.post('/api/contributor/login', rateLimit(15, 10 * 60 * 1000), (req: Request, res: Response) => {
  const parsed = contributorLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Enter a valid email and password.' });
  }

  const store = getStore();
  const emailLower = parsed.data.email.toLowerCase();
  const account = store.contributors.find((c) => c.email.toLowerCase() === emailLower);
  if (!account || !verifyPasswordHash(parsed.data.password, account.password_hash)) {
    return res.status(401).json({ error: 'Invalid contributor email or password.' });
  }
  if (account.status === 'suspended') {
    return res.status(403).json({
      error: 'Your contributor account has been suspended. Contact moderators.',
    });
  }

  const token = issueContributorToken(account.id);
  return res.json({
    token,
    contributor: sanitizePublicContributor(account),
  });
});

app.get('/api/contributor/me', requireContributor, (req: AuthedRequest, res: Response) => {
  return res.json({ contributor: sanitizePublicContributor(req.contributor!) });
});

app.get('/api/contributor/submissions', requireContributor, (req: AuthedRequest, res: Response) => {
  const store = getStore();
  const mine = store.submissions.filter((s) => s.contributor_id === req.contributor!.id);
  return res.json({ submissions: mine });
});

function buildProposedFields(
  data: ReturnType<typeof submissionSchema.parse>
): SubmissionProposedFields {
  return {
    title: data.title,
    category: data.category as OpportunityCategory,
    organiser: data.organiser,
    institution: data.institution || 'Multi-institution / Open',
    summary: data.summary,
    description: data.description,
    opening_at: data.opening_at ?? null,
    start_at: data.start_at ?? null,
    deadline_at: data.deadline_at ?? null,
    location: data.location,
    mode: data.mode as ParticipationMode,
    eligibility: data.eligibility,
    qualifications: data.qualifications || [],
    required_skills: data.required_skills || [],
    benefits: data.benefits || [],
    application_instructions: data.application_instructions || '',
    fee: data.fee,
    source_url: data.source_url,
    registration_url: data.registration_url,
    banner_url: data.banner_url || '',
    interest_tags: (data.interest_tags || []) as InterestTag[],
  };
}

// Contributor submit draft or pending submission (NEVER auto-published!)
app.post(
  '/api/contributor/submissions',
  requireContributor,
  rateLimit(20, 10 * 60 * 1000),
  (req: AuthedRequest, res: Response) => {
    const contributor = req.contributor!;
    const parsed = submissionSchema.safeParse({
      ...req.body,
      contact_email: req.body?.contact_email || contributor.email,
    });
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Please check the highlighted fields and try again.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }

    const data = parsed.data;
    const store = getStore();
    const nowIso = new Date().toISOString();
    const submissionId = `sub-${crypto.randomUUID()}`;
    const isDraft = Boolean(data.save_as_draft);

    const submission: SubmissionRecord = {
      id: submissionId,
      contributor_id: contributor.id,
      contributor_name: contributor.name,
      submitter_contact_private: data.contact_email,
      proposed_fields: buildProposedFields(data),
      status: isDraft ? 'draft' : 'pending',
      review_note: isDraft
        ? 'Saved as contributor draft'
        : 'Awaiting moderator verification before public listing',
      reviewer: null,
      opportunity_id: null,
      created_at: nowIso,
      updated_at: nowIso,
      reviewed_at: null,
    };

    store.submissions.unshift(submission);
    saveStore(store);

    return res.status(201).json({
      ok: true,
      submission,
      message: isDraft
        ? 'Draft saved. You can refine it anytime before submitting for review.'
        : 'Submitted for moderation review. It will go live once approved.',
    });
  }
);

app.patch(
  '/api/contributor/submissions/:id',
  requireContributor,
  (req: AuthedRequest, res: Response) => {
    const contributor = req.contributor!;
    const store = getStore();
    const submission = store.submissions.find((s) => s.id === req.params.id);
    if (!submission) {
      return res.status(404).json({ error: 'Submission not found.' });
    }
    if (submission.contributor_id !== contributor.id) {
      return res.status(403).json({ error: 'You can only edit your own submissions.' });
    }
    if (submission.status === 'published' || submission.status === 'approved') {
      return res.status(409).json({
        error: 'Published submissions are locked. Submit a report or contact moderators to request edits.',
      });
    }

    const parsed = submissionSchema.safeParse({
      ...req.body,
      contact_email: req.body?.contact_email || submission.submitter_contact_private || contributor.email,
    });
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Please check the highlighted fields and try again.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      });
    }

    const data = parsed.data;
    const isDraft = Boolean(data.save_as_draft);
    const nowIso = new Date().toISOString();

    submission.proposed_fields = buildProposedFields(data);
    submission.submitter_contact_private = data.contact_email;
    submission.status = isDraft ? 'draft' : 'pending';
    submission.review_note = isDraft
      ? 'Draft updated by contributor'
      : 'Submitted for moderator verification';
    submission.updated_at = nowIso;

    saveStore(store);
    return res.json({
      ok: true,
      submission,
      message: isDraft ? 'Draft updated.' : 'Resubmitted for moderation review.',
    });
  }
);

// Public POST report incorrect information
app.post('/api/reports', rateLimit(15, 10 * 60 * 1000), (req: Request, res: Response) => {
  const parsed = reportSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please choose a reason and provide brief details.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const store = getStore();
  const opp = store.opportunities.find((o) => o.id === parsed.data.opportunity_id);
  if (!opp) {
    return res.status(404).json({ error: 'Referenced opportunity not found.' });
  }

  const report: ReportRecord = {
    id: `rep-${crypto.randomUUID()}`,
    opportunity_id: opp.id,
    opportunity_slug: opp.slug,
    opportunity_title: opp.title,
    reason: parsed.data.reason,
    details: parsed.data.details,
    status: 'open',
    created_at: new Date().toISOString(),
    resolved_at: null,
  };

  store.reports.unshift(report);
  saveStore(store);

  return res.status(201).json({
    ok: true,
    message: 'Report received. Our moderation team will inspect the source details.',
  });
});

// Admin auth status
app.get('/api/admin/auth-status', (_req: Request, res: Response) => {
  res.json(getAdminAuthStatus());
});

app.post('/api/admin/claim', rateLimit(5, 10 * 60 * 1000), (req: Request, res: Response) => {
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (passcode.length < 8 || passcode.length > 128) {
    return res.status(400).json({ error: 'Passcode must be between 8 and 128 characters.' });
  }
  const claimed = claimInitialAdminPasscode(passcode);
  if (!claimed) {
    return res.status(409).json({
      error: 'Admin passcode is already configured. Please sign in instead.',
    });
  }
  const token = issueAdminToken();
  return res.status(201).json({ token });
});

app.post('/api/admin/login', rateLimit(10, 10 * 60 * 1000), (req: Request, res: Response) => {
  const status = getAdminAuthStatus();
  if (status.needsClaim) {
    return res.status(409).json({
      error: 'No admin passcode configured yet. Set the initial admin passcode first.',
    });
  }
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (!passcode || !verifyAdminPasscode(passcode)) {
    return res.status(401).json({ error: 'Invalid admin passcode.' });
  }
  const token = issueAdminToken();
  return res.json({ token });
});

// Protected admin overview
app.get('/api/admin/overview', requireAdmin, (_req: Request, res: Response) => {
  const store = getStore();
  const counts = {
    pendingSubmissions: store.submissions.filter((s) => s.status === 'pending').length,
    published: store.opportunities.filter((o) => o.status === 'published').length,
    expired: store.opportunities.filter((o) => o.status === 'expired').length,
    cancelled: store.opportunities.filter((o) => o.status === 'cancelled').length,
    rejected: store.submissions.filter((s) => s.status === 'rejected').length,
    archived: store.opportunities.filter((o) => o.status === 'archived').length,
    openReports: store.reports.filter((r) => r.status === 'open').length,
    contributors: store.contributors.length,
    newsletterCount: store.newsletter.length,
  };

  const duplicateFlags: Record<string, string[]> = {};
  for (const opp of store.opportunities) {
    const matches = store.opportunities.filter(
      (other) =>
        other.id !== opp.id &&
        (other.source_url.toLowerCase() === opp.source_url.toLowerCase() ||
          other.title.toLowerCase().trim() === opp.title.toLowerCase().trim())
    );
    if (matches.length > 0) {
      duplicateFlags[opp.id] = matches.map((m) => m.title);
    }
  }

  res.json({
    counts,
    opportunities: store.opportunities,
    submissions: store.submissions,
    reports: store.reports,
    categories: store.categories,
    contributors: store.contributors.map(sanitizePublicContributor),
    announcements: store.announcements,
    source_registry: store.source_registry,
    duplicateFlags,
  });
});

// Admin moderate contributor submission (Approve & Publish or Reject)
app.post('/api/admin/submissions/:id/review', requireAdmin, (req: Request, res: Response) => {
  const action = req.body?.action;
  const reviewNote = typeof req.body?.review_note === 'string' ? req.body.review_note.trim() : '';
  const featured = Boolean(req.body?.featured);

  if (action !== 'approve' && action !== 'reject') {
    return res.status(400).json({ error: 'Action must be "approve" or "reject".' });
  }
  if (action === 'reject' && reviewNote.length < 3) {
    return res.status(400).json({ error: 'Provide brief feedback when rejecting a submission.' });
  }

  const store = getStore();
  const submission = store.submissions.find((s) => s.id === req.params.id);
  if (!submission) {
    return res.status(404).json({ error: 'Submission not found.' });
  }

  const nowIso = new Date().toISOString();
  if (action === 'reject') {
    submission.status = 'rejected';
    submission.review_note = reviewNote;
    submission.reviewer = 'Moderator';
    submission.reviewed_at = nowIso;
    submission.updated_at = nowIso;
    saveStore(store);
    return res.json({ submission });
  }

  // Approve & publish into opportunities
  const pf = submission.proposed_fields;
  const existingSlugs = new Set(store.opportunities.map((o) => o.slug));
  let opp = submission.opportunity_id
    ? store.opportunities.find((o) => o.id === submission.opportunity_id)
    : undefined;

  if (!opp) {
    opp = {
      id: `opp-${crypto.randomUUID()}`,
      slug: makeUniqueSlug(pf.title, existingSlugs),
      title: pf.title,
      summary: pf.summary,
      description: pf.description,
      category: pf.category,
      organiser: pf.organiser,
      institution: pf.institution || 'Multi-institution / Open',
      banner_url: pf.banner_url || '',
      source_url: pf.source_url,
      registration_url: pf.registration_url,
      eligibility: pf.eligibility,
      qualifications: pf.qualifications || [],
      required_skills: pf.required_skills || [],
      benefits: pf.benefits || [],
      application_instructions: pf.application_instructions || '',
      opening_at: pf.opening_at ?? null,
      start_at: pf.start_at ?? null,
      deadline_at: pf.deadline_at ?? null,
      location: pf.location,
      mode: pf.mode,
      fee: pf.fee,
      interest_tags: pf.interest_tags || [],
      status: 'published',
      is_sample: false,
      featured,
      contributor_id: submission.contributor_id,
      rejection_reason: null,
      verified_at: nowIso,
      published_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
    };
    store.opportunities.unshift(opp);
  } else {
    opp.status = 'published';
    opp.featured = featured;
    opp.is_sample = false;
    opp.verified_at = nowIso;
    opp.published_at = opp.published_at || nowIso;
    opp.updated_at = nowIso;
  }

  submission.status = 'published';
  submission.opportunity_id = opp.id;
  submission.review_note = reviewNote || 'Verified & published by moderator.';
  submission.reviewer = 'Moderator';
  submission.reviewed_at = nowIso;
  submission.updated_at = nowIso;

  saveStore(store);
  return res.json({ submission, opportunity: opp });
});

// Admin direct verified listing creation
app.post('/api/admin/opportunities', requireAdmin, (req: Request, res: Response) => {
  const parsed = submissionSchema.omit({ contact_email: true }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Validation failed.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }
  const data = parsed.data;
  const store = getStore();
  const nowIso = new Date().toISOString();
  const existingSlugs = new Set(store.opportunities.map((o) => o.slug));
  const slug = makeUniqueSlug(data.title, existingSlugs);

  const created: Opportunity = {
    id: `opp-${crypto.randomUUID()}`,
    slug,
    title: data.title,
    summary: data.summary,
    description: data.description,
    category: data.category as OpportunityCategory,
    organiser: data.organiser,
    institution: data.institution || 'Multi-institution / Open',
    banner_url: data.banner_url || '',
    source_url: data.source_url,
    registration_url: data.registration_url,
    eligibility: data.eligibility,
    qualifications: data.qualifications || [],
    required_skills: data.required_skills || [],
    benefits: data.benefits || [],
    application_instructions: data.application_instructions || '',
    opening_at: data.opening_at ?? null,
    start_at: data.start_at ?? null,
    deadline_at: data.deadline_at ?? null,
    location: data.location,
    mode: data.mode as ParticipationMode,
    fee: data.fee,
    interest_tags: data.interest_tags as InterestTag[],
    status: 'published',
    is_sample: false,
    featured: Boolean(req.body?.featured),
    contributor_id: null,
    rejection_reason: null,
    verified_at: nowIso,
    published_at: nowIso,
    created_at: nowIso,
    updated_at: nowIso,
  };

  store.opportunities.unshift(created);
  saveStore(store);

  return res.status(201).json({ opportunity: created });
});

// Admin update/moderate opportunity
app.patch('/api/admin/opportunities/:id', requireAdmin, (req: Request, res: Response) => {
  const parsed = adminOpportunityPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid update payload.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const store = getStore();
  const opp = store.opportunities.find((o) => o.id === req.params.id);
  if (!opp) {
    return res.status(404).json({ error: 'Opportunity not found.' });
  }

  const patch = parsed.data;
  const nowIso = new Date().toISOString();

  if (patch.title !== undefined) opp.title = patch.title;
  if (patch.summary !== undefined) opp.summary = patch.summary;
  if (patch.description !== undefined) opp.description = patch.description;
  if (patch.category !== undefined) opp.category = patch.category as OpportunityCategory;
  if (patch.organiser !== undefined) opp.organiser = patch.organiser;
  if (patch.institution !== undefined) opp.institution = patch.institution;
  if (patch.banner_url !== undefined) opp.banner_url = patch.banner_url;
  if (patch.source_url !== undefined) opp.source_url = patch.source_url;
  if (patch.registration_url !== undefined) opp.registration_url = patch.registration_url;
  if (patch.eligibility !== undefined) opp.eligibility = patch.eligibility;
  if (patch.qualifications !== undefined) opp.qualifications = patch.qualifications;
  if (patch.required_skills !== undefined) opp.required_skills = patch.required_skills;
  if (patch.benefits !== undefined) opp.benefits = patch.benefits;
  if (patch.application_instructions !== undefined) {
    opp.application_instructions = patch.application_instructions;
  }
  if (patch.opening_at !== undefined) opp.opening_at = patch.opening_at;
  if (patch.start_at !== undefined) opp.start_at = patch.start_at;
  if (patch.deadline_at !== undefined) opp.deadline_at = patch.deadline_at;
  if (patch.location !== undefined) opp.location = patch.location;
  if (patch.mode !== undefined) opp.mode = patch.mode as ParticipationMode;
  if (patch.fee !== undefined) opp.fee = patch.fee;
  if (patch.interest_tags !== undefined) opp.interest_tags = patch.interest_tags as InterestTag[];
  if (patch.featured !== undefined) opp.featured = patch.featured;
  if (patch.rejection_reason !== undefined) opp.rejection_reason = patch.rejection_reason;

  if (patch.status !== undefined) {
    opp.status = patch.status;
    if (patch.status === 'published') {
      opp.is_sample = false;
      opp.verified_at = opp.verified_at || nowIso;
      opp.published_at = opp.published_at || nowIso;
      opp.rejection_reason = null;
    }
  }

  if (patch.mark_verified) {
    opp.is_sample = false;
    opp.verified_at = nowIso;
  }

  opp.updated_at = nowIso;

  const linkedSub = store.submissions.find((s) => s.opportunity_id === opp.id);
  if (linkedSub && (opp.status === 'published' || opp.status === 'rejected' || opp.status === 'expired')) {
    linkedSub.status = opp.status === 'published' ? 'published' : opp.status;
    linkedSub.review_note = opp.rejection_reason || 'Updated by moderator';
    linkedSub.reviewer = 'Moderator';
    linkedSub.reviewed_at = nowIso;
    linkedSub.updated_at = nowIso;
  }

  saveStore(store);
  return res.json({ opportunity: opp });
});

// Admin Categories management (expandable categories)
app.post('/api/admin/categories', requireAdmin, (req: Request, res: Response) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  if (name.length < 2 || name.length > 64) {
    return res.status(400).json({ error: 'Category name must be between 2 and 64 characters.' });
  }
  const store = getStore();
  if (store.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    return res.status(409).json({ error: 'Category already exists.' });
  }
  const cat: CategoryEntry = {
    id: `cat-${crypto.randomUUID().slice(0, 8)}`,
    name,
    description: description || 'Student opportunity category.',
    active: true,
    sort_order: store.categories.length + 1,
  };
  store.categories.push(cat);
  saveStore(store);
  return res.status(201).json({ category: cat });
});

app.patch('/api/admin/categories/:id', requireAdmin, (req: Request, res: Response) => {
  const store = getStore();
  const cat = store.categories.find((c) => c.id === req.params.id);
  if (!cat) {
    return res.status(404).json({ error: 'Category not found.' });
  }
  if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) {
    cat.name = req.body.name.trim();
  }
  if (typeof req.body?.description === 'string') {
    cat.description = req.body.description.trim();
  }
  if (typeof req.body?.active === 'boolean') {
    cat.active = req.body.active;
  }
  saveStore(store);
  return res.json({ category: cat });
});

// Admin Contributor moderation
app.patch('/api/admin/contributors/:id', requireAdmin, (req: Request, res: Response) => {
  const status = req.body?.status;
  if (status !== 'approved' && status !== 'pending' && status !== 'suspended') {
    return res.status(400).json({ error: 'Invalid contributor status.' });
  }
  const store = getStore();
  const contrib = store.contributors.find((c) => c.id === req.params.id);
  if (!contrib) {
    return res.status(404).json({ error: 'Contributor not found.' });
  }
  contrib.status = status;
  saveStore(store);
  return res.json({ contributor: sanitizePublicContributor(contrib) });
});

// Admin Announcements management
app.post('/api/admin/announcements', requireAdmin, (req: Request, res: Response) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
  if (title.length < 4 || body.length < 10) {
    return res.status(400).json({ error: 'Provide an announcement title and message body.' });
  }
  const store = getStore();
  const announcement: PlatformAnnouncement = {
    id: `ann-${crypto.randomUUID().slice(0, 8)}`,
    title,
    body,
    created_at: new Date().toISOString(),
    active: true,
  };
  store.announcements.unshift(announcement);
  saveStore(store);
  return res.status(201).json({ announcement });
});

app.patch('/api/admin/announcements/:id', requireAdmin, (req: Request, res: Response) => {
  const store = getStore();
  const announcement = store.announcements.find((a) => a.id === req.params.id);
  if (!announcement) {
    return res.status(404).json({ error: 'Announcement not found.' });
  }
  if (typeof req.body?.active === 'boolean') {
    announcement.active = req.body.active;
  }
  saveStore(store);
  return res.json({ announcement });
});

// Admin resolve/dismiss report
app.patch('/api/admin/reports/:id', requireAdmin, (req: Request, res: Response) => {
  const status = req.body?.status;
  if (status !== 'resolved' && status !== 'dismissed' && status !== 'open') {
    return res.status(400).json({ error: 'Invalid report status.' });
  }
  const store = getStore();
  const report = store.reports.find((r) => r.id === req.params.id);
  if (!report) {
    return res.status(404).json({ error: 'Report not found.' });
  }
  report.status = status;
  report.resolved_at = status === 'open' ? null : new Date().toISOString();
  saveStore(store);
  return res.json({ report });
});

function heuristicExtractOpportunity(rawText: string) {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const urlMatch = rawText.match(/https?:\/\/[^\s)>]+/i);
  const firstLine = (lines[0] || 'Untitled Student Opportunity').replace(/[*_~`]/g, '').slice(0, 120);
  const lower = rawText.toLowerCase();

  let category = 'Other';
  if (lower.includes('internship') || lower.includes('intern')) category = 'Internships';
  else if (lower.includes('scholarship') || lower.includes('grant') || lower.includes('bursary'))
    category = 'Scholarships & Grants';
  else if (lower.includes('hackathon')) category = 'Hackathons';
  else if (lower.includes('volunteer')) category = 'Volunteering';
  else if (lower.includes('fellowship')) category = 'Fellowships';
  else if (lower.includes('workshop') || lower.includes('bootcamp')) category = 'Workshops';
  else if (lower.includes('conference') || lower.includes('summit'))
    category = 'Conferences & Events';

  let mode: ParticipationMode = 'Online';
  if (lower.includes('hybrid')) mode = 'Hybrid';
  else if (lower.includes('campus') || lower.includes('auditorium') || lower.includes('hall'))
    mode = 'Physical';

  const deadlineMatch = rawText.match(
    /(?:deadline|closes?|due|before|by)[:\s-]*([A-Za-z0-9,/\s-]{4,30})/i
  );

  const missingOrAmbiguousFields: string[] = [];
  if (!urlMatch) missingOrAmbiguousFields.push('Official registration or source URL not detected');
  if (!deadlineMatch) missingOrAmbiguousFields.push('Exact application deadline date/time is missing or unclear');
  missingOrAmbiguousFields.push('Moderator verification required before publishing');

  return {
    title: firstLine.length >= 4 ? firstLine : 'Draft Opportunity from Forwarded Alert',
    category,
    organiser: 'Verify organiser from text',
    institution: 'Multi-institution / Open',
    location: mode === 'Online' ? 'Online / Remote' : 'Verify campus or city',
    mode,
    eligibility: 'Verify academic level and faculty rules from raw text',
    deadline_note: deadlineMatch ? deadlineMatch[1].trim() : 'Not stated clearly',
    fee: lower.includes('free') ? 'Free' : 'Verify fee or stipend',
    source_url: urlMatch ? urlMatch[0] : '',
    registration_url: urlMatch ? urlMatch[0] : '',
    summary: lines.slice(0, 3).join(' ').slice(0, 220),
    description: rawText.slice(0, 2500),
    missingOrAmbiguousFields,
  };
}

// Admin WhatsApp / Forwarded Announcement Ingestion Prototype (Part 7 — Moderation Inbox only)
app.post('/api/admin/ingestion-preview', requireAdmin, async (req: Request, res: Response) => {
  const parsed = ingestionPreviewSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Paste a forwarded announcement to preview extraction.',
    });
  }

  const { raw_text: rawText, source_channel: sourceChannel } = parsed.data;
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return res.json({
      extractorMode: 'heuristic-fallback',
      sourceChannel,
      preview: heuristicExtractOpportunity(rawText),
    });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = [
      'You are assisting human moderators on Beyond the Classroom to structure a forwarded community/WhatsApp announcement into a draft opportunity record.',
      'STRICT RULES:',
      '1. Extract ONLY facts present in the raw announcement.',
      '2. Flag any missing, vague, or unverified details (such as missing official link, unclear deadline timezone, unclear eligibility, or missing organiser) inside `missingOrAmbiguousFields`.',
      '3. Pick the closest category from: Internships, Scholarships & Grants, Volunteering, Conferences & Events, Hackathons, Competitions & Challenges, Fellowships, Graduate Programmes, Student Leadership, Training Programmes, Workshops, Career Development, Entrepreneurship, Other.',
      '4. Mode must be "Physical", "Online", or "Hybrid".',
      '',
      `SOURCE CHANNEL: ${sourceChannel}`,
      `RAW ANNOUNCEMENT:\n${rawText}`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            category: { type: Type.STRING },
            organiser: { type: Type.STRING },
            institution: { type: Type.STRING },
            location: { type: Type.STRING },
            mode: { type: Type.STRING },
            eligibility: { type: Type.STRING },
            deadline_note: { type: Type.STRING },
            fee: { type: Type.STRING },
            source_url: { type: Type.STRING },
            registration_url: { type: Type.STRING },
            summary: { type: Type.STRING },
            description: { type: Type.STRING },
            missingOrAmbiguousFields: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    });

    const raw = (response.text || '').trim();
    const preview = raw ? JSON.parse(raw) : heuristicExtractOpportunity(rawText);
    return res.json({
      extractorMode: 'gemini-structured',
      sourceChannel,
      preview,
    });
  } catch (err) {
    console.error('Ingestion preview error:', err instanceof Error ? err.message : err);
    return res.json({
      extractorMode: 'heuristic-fallback',
      sourceChannel,
      preview: heuristicExtractOpportunity(rawText),
    });
  }
});

// Admin route extracted prototype draft into the Pending Review Queue (never auto-published)
app.post('/api/admin/ingestion-queue', requireAdmin, (req: Request, res: Response) => {
  const parsed = submissionSchema
    .omit({ contact_email: true })
    .safeParse({ ...req.body, save_as_draft: false });
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Complete the required fields (including valid http/https source URL) before queuing for review.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }
  const data = parsed.data;
  const store = getStore();
  const nowIso = new Date().toISOString();
  const submission: SubmissionRecord = {
    id: `sub-${crypto.randomUUID()}`,
    contributor_id: null,
    contributor_name: 'Ingestion Inbox Prototype',
    submitter_contact_private: 'ingestion-prototype@beyondtheclassroom.local',
    proposed_fields: {
      title: data.title,
      category: data.category as OpportunityCategory,
      organiser: data.organiser,
      institution: data.institution || 'Multi-institution / Open',
      summary: data.summary,
      description: data.description,
      opening_at: data.opening_at ?? null,
      start_at: data.start_at ?? null,
      deadline_at: data.deadline_at ?? null,
      location: data.location,
      mode: data.mode as ParticipationMode,
      eligibility: data.eligibility,
      qualifications: data.qualifications || [],
      required_skills: data.required_skills || [],
      benefits: data.benefits || [],
      application_instructions: data.application_instructions || '',
      fee: data.fee,
      source_url: data.source_url,
      registration_url: data.registration_url,
      banner_url: data.banner_url || '',
      interest_tags: (data.interest_tags || []) as InterestTag[],
    },
    status: 'pending',
    review_note: 'Queued from WhatsApp / Announcement Ingestion Prototype — human verification required',
    reviewer: null,
    opportunity_id: null,
    created_at: nowIso,
    updated_at: nowIso,
    reviewed_at: null,
  };
  store.submissions.unshift(submission);
  saveStore(store);
  return res.status(201).json({ submission });
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    app.use(
      '/src/assets/images',
      express.static(path.resolve(process.cwd(), 'src', 'assets', 'images'), {
        maxAge: '1d',
      })
    );
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '7d',
        setHeaders: (res, filePath) => {
          if (
            filePath.endsWith('.html') ||
            filePath.endsWith('sw.js') ||
            filePath.endsWith('registerSW.js')
          ) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'Not found' });
      }
      return res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Beyond the Classroom server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
