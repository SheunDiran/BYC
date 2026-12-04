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
import {
  DEFAULT_OPPORTUNITY_CATEGORIES,
  normalizeOpportunityCategory,
  type AdminAuditEntry,
  type BeyondAIAssessment,
  type CategoryEntry,
  type ContributorAccount,
  type EligibilityCategory,
  type EmailFrequency,
  type InterestTag,
  type NewsletterSubscription,
  type Opportunity,
  type OpportunityCategory,
  type ParticipationMode,
  type PlatformAnnouncement,
  type PublicConfigResponse,
  type ReportRecord,
  type SubmissionProposedFields,
  type SubmissionRecord,
} from './src/shared/types.ts';
import {
  deriveOpportunityFacets,
  filterOpportunitiesList,
  sortOpportunitiesList,
} from './src/lib/opportunityIntelligence.ts';
import {
  adminOpportunityPatchSchema,
  aiExplainSchema,
  contributorLoginSchema,
  contributorRegisterSchema,
  cvParseSchema,
  ingestionPreviewSchema,
  newsletterSchema,
  newsletterUpdateSchema,
  reportSchema,
  submissionSchema,
} from './src/shared/validation.ts';
import { getKnowledgeSegmentText } from './src/data/knowledgeArticles.ts';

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

function appendAuditLog(
  store: ReturnType<typeof getStore>,
  entry: Omit<AdminAuditEntry, 'id' | 'timestamp'>
) {
  if (!Array.isArray(store.audit_logs)) {
    store.audit_logs = [];
  }
  store.audit_logs.unshift({
    id: `aud-${crypto.randomUUID()}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (store.audit_logs.length > 300) {
    store.audit_logs = store.audit_logs.slice(0, 300);
  }
}

function normalizeUrlForCompare(raw: string): string {
  try {
    const parsed = new URL(raw.trim());
    return `${parsed.hostname.replace(/^www\./, '').toLowerCase()}${parsed.pathname.replace(/\/+$/, '').toLowerCase()}`;
  } catch {
    return raw.trim().toLowerCase();
  }
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, timezone: 'Africa/Lagos (WAT, UTC+1)' });
});

// Public runtime configuration status (exposes zero secrets; reveals WhatsApp dispatch number only if configured)
app.get('/api/config/public', (_req: Request, res: Response) => {
  const rawWa = process.env.BTC_WHATSAPP_NUMBER?.replace(/\D/g, '') || '';
  const whatsappConfigured = rawWa.length >= 8 && rawWa.length <= 16;
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const payload: PublicConfigResponse = {
    whatsappConfigured,
    whatsappDigits: whatsappConfigured ? rawWa : null,
    emailServiceConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
    aiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
  };
  res.json(payload);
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

// Sleek per-section intro voice narration via Gemini TTS (cached in memory + data/)
const INTRO_VOICE_SCRIPTS: Record<string, string> = {
  '1': 'Every breakthrough starts as a single signal, waiting just beyond your lecture hall.',
  '2': 'Beyond the Classroom gathers scattered campus notices into one clear, verified space.',
  '3': 'Explore real internships, scholarships, and fellowships across universities and global communities.',
  '4': 'Understand eligibility early, check your CV readiness, and apply with genuine confidence.',
  '5': 'Beyond the Classroom. Discover opportunities, and go further.',
};

const introVoiceMemoryCache = new Map<string, Buffer>();
const introVoiceInflight = new Map<string, Promise<Buffer>>();
let sharedTtsClient: GoogleGenAI | null = null;
let sharedTtsKey = '';

function getTtsClient(apiKey: string): GoogleGenAI {
  if (!sharedTtsClient || sharedTtsKey !== apiKey) {
    sharedTtsKey = apiKey;
    sharedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return sharedTtsClient;
}

app.get('/api/intro-voice/:act', async (req: Request, res: Response) => {
  const act = String(req.params.act || '').trim();
  const scriptText = INTRO_VOICE_SCRIPTS[act];
  if (!scriptText) {
    return res.status(404).json({ error: 'Unknown intro voice act.' });
  }

  try {
    const memCached = introVoiceMemoryCache.get(act);
    if (memCached) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(memCached);
    }

    const diskPath = path.resolve(process.cwd(), 'data', `intro-voice-act-${act}.wav`);
    if (fs.existsSync(diskPath)) {
      const diskBuf = fs.readFileSync(diskPath);
      if (diskBuf.length > 44) {
        introVoiceMemoryCache.set(act, diskBuf);
        res.setHeader('Content-Type', 'audio/wav');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(diskBuf);
      }
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(503).json({
        error: 'Intro voice TTS requires GEMINI_API_KEY on the server.',
      });
    }

    let pending = introVoiceInflight.get(act);
    if (!pending) {
      pending = (async () => {
        const ttsAi = getTtsClient(apiKey);
        const ttsResponse = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: scriptText,
                  speechMetadata: {
                    style:
                      'Sleek, warm, modern studio narrator — poised, calm, articulate, and inspiring editorial delivery with natural pacing',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Zephyr' },
              },
            },
          },
        });

        const parts = ttsResponse.candidates?.[0]?.content?.parts || [];
        const audioPart = parts.find((p) => p.inlineData?.data);
        const base64Audio = audioPart?.inlineData?.data;
        const mimeType = audioPart?.inlineData?.mimeType;
        if (!base64Audio) {
          throw new Error('Empty audio stream returned by Gemini TTS.');
        }

        const rawBuffer = Buffer.from(base64Audio, 'base64');
        const wavBuffer = wrapPcmAsWavIfNeeded(rawBuffer, mimeType);
        const dataDir = path.dirname(diskPath);
        if (!fs.existsSync(dataDir)) {
          fs.mkdirSync(dataDir, { recursive: true });
        }
        fs.writeFileSync(diskPath, wavBuffer);
        introVoiceMemoryCache.set(act, wavBuffer);
        return wavBuffer;
      })().finally(() => {
        introVoiceInflight.delete(act);
      });
      introVoiceInflight.set(act, pending);
    }

    const wavBuffer = await pending;
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(wavBuffer);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown TTS error';
    console.error(`Intro voice act ${act} TTS error:`, detail);
    return res.status(502).json({
      error: 'Unable to synthesize intro narration right now.',
    });
  }
});

// Knowledge Hub documentary & article-segment narration via Gemini TTS
const KNOWLEDGE_ALLOWED_VOICES = new Set(['Zephyr', 'Charon', 'Kore', 'Puck']);
const knowledgeTtsMemoryCache = new Map<string, Buffer>();
const knowledgeTtsInflight = new Map<string, Promise<Buffer>>();

app.get('/api/knowledge/tts/:slug/:voice/:segmentId', async (req: Request, res: Response) => {
  const slug = String(req.params.slug || '').trim();
  const voice = String(req.params.voice || 'Zephyr').trim();
  const segmentId = String(req.params.segmentId || '').trim();

  if (
    !/^[a-z0-9-]+$/i.test(slug) ||
    !/^[a-z0-9-]+$/i.test(segmentId) ||
    !KNOWLEDGE_ALLOWED_VOICES.has(voice)
  ) {
    return res.status(400).json({ error: 'Invalid article, voice, or segment identifier.' });
  }

  const segmentText = getKnowledgeSegmentText(slug, segmentId);
  if (!segmentText) {
    return res.status(404).json({ error: 'Knowledge Hub article segment not found.' });
  }

  const cacheKey = `${slug}--${voice}--${segmentId}`;
  try {
    const memCached = knowledgeTtsMemoryCache.get(cacheKey);
    if (memCached) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      return res.send(memCached);
    }

    const ttsDir = path.resolve(process.cwd(), 'data', 'knowledge-tts');
    const diskPath = path.resolve(ttsDir, `${cacheKey}.wav`);
    if (fs.existsSync(diskPath)) {
      const diskBuf = fs.readFileSync(diskPath);
      if (diskBuf.length > 44) {
        knowledgeTtsMemoryCache.set(cacheKey, diskBuf);
        res.setHeader('Content-Type', 'audio/wav');
        res.setHeader('Cache-Control', 'public, max-age=604800');
        return res.send(diskBuf);
      }
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(503).json({
        error: 'Studio voice narration requires GEMINI_API_KEY on the server.',
      });
    }

    let pending = knowledgeTtsInflight.get(cacheKey);
    if (!pending) {
      pending = (async () => {
        const ttsAi = getTtsClient(apiKey);
        const ttsResponse = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: segmentText,
                  speechMetadata: {
                    style:
                      'Warm, articulate educational documentary narrator; calm, natural conversational cadence with thoughtful emphasis and zero robotic stiffness',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: voice },
              },
            },
          },
        });

        const parts = ttsResponse.candidates?.[0]?.content?.parts || [];
        const audioPart = parts.find((p) => p.inlineData?.data);
        const base64Audio = audioPart?.inlineData?.data;
        const mimeType = audioPart?.inlineData?.mimeType;
        if (!base64Audio) {
          throw new Error('Empty audio stream returned by Gemini TTS.');
        }

        const rawBuffer = Buffer.from(base64Audio, 'base64');
        const wavBuffer = wrapPcmAsWavIfNeeded(rawBuffer, mimeType);
        if (!fs.existsSync(ttsDir)) {
          fs.mkdirSync(ttsDir, { recursive: true });
        }
        fs.writeFileSync(diskPath, wavBuffer);
        if (knowledgeTtsMemoryCache.size > 120) {
          const oldest = knowledgeTtsMemoryCache.keys().next().value;
          if (oldest) knowledgeTtsMemoryCache.delete(oldest);
        }
        knowledgeTtsMemoryCache.set(cacheKey, wavBuffer);
        return wavBuffer;
      })().finally(() => {
        knowledgeTtsInflight.delete(cacheKey);
      });
      knowledgeTtsInflight.set(cacheKey, pending);
    }

    const wavBuffer = await pending;
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    return res.send(wavBuffer);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown TTS error';
    console.error(`Knowledge TTS error (${cacheKey}):`, detail);
    return res.status(502).json({
      error: 'Unable to synthesize segment narration right now.',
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

// Public GET opportunities with rich search, A–G filtering, 6-mode sorting, facet counts & pagination
app.get('/api/opportunities', (req: Request, res: Response) => {
  const store = getStore();
  const strParam = (name: string) =>
    typeof req.query[name] === 'string' ? (req.query[name] as string).trim() : '';

  const q = strParam('q');
  const category = strParam('category');
  const mode = strParam('mode');
  const tag = strParam('tag');
  const location = strParam('location');
  const locationGroup = strParam('locationGroup');
  const institution = strParam('institution');
  const institutionType = strParam('institutionType');
  const academicLevel = strParam('academicLevel');
  const eligibilityFilter = strParam('eligibilityFilter');
  const deadlineWindow = strParam('deadlineWindow');
  const fundingType = strParam('fundingType');
  const experienceLevel = strParam('experienceLevel');
  const includeClosed = req.query.includeClosed === 'true';
  const sort = strParam('sort') || (q ? 'relevance' : 'closing_soon');

  const page = Math.max(1, Number.parseInt(strParam('page') || '1', 10) || 1);
  const requestedLimit = Number.parseInt(strParam('limit') || '0', 10);
  const limit =
    requestedLimit > 0 ? Math.min(50, requestedLimit) : Math.max(50, store.opportunities.length);

  const filtered = filterOpportunitiesList(store.opportunities, {
    q,
    category,
    mode,
    tag,
    location,
    locationGroup,
    institution,
    institutionType,
    academicLevel,
    eligibilityFilter,
    deadlineWindow,
    fundingType,
    experienceLevel,
    includeClosed,
  });

  const sorted = sortOpportunitiesList(filtered, sort, q);
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * limit;
  const paged = sorted.slice(startIdx, startIdx + limit);

  // Compute open category counts and active facet availability from live public opportunities
  const publicPool = store.opportunities.filter((o) =>
    includeClosed
      ? o.status === 'published' || o.status === 'expired' || o.status === 'cancelled'
      : o.status === 'published'
  );

  const categoryCounts: Record<string, number> = {};
  for (const cat of DEFAULT_OPPORTUNITY_CATEGORIES) {
    categoryCounts[cat] = 0;
  }
  const facetCounts = {
    locationGroups: {} as Record<string, number>,
    academicLevels: {} as Record<string, number>,
    institutionTypes: {} as Record<string, number>,
    eligibilityGroups: {} as Record<string, number>,
    fundingTypes: {} as Record<string, number>,
    experienceLevels: {} as Record<string, number>,
  };

  for (const item of publicPool) {
    const canonicalCat = normalizeOpportunityCategory(item.category);
    categoryCounts[canonicalCat] = (categoryCounts[canonicalCat] || 0) + 1;
    const f = deriveOpportunityFacets(item);
    for (const lg of f.locationGroups) {
      facetCounts.locationGroups[lg] = (facetCounts.locationGroups[lg] || 0) + 1;
    }
    for (const al of f.academicLevels) {
      facetCounts.academicLevels[al] = (facetCounts.academicLevels[al] || 0) + 1;
    }
    facetCounts.institutionTypes[f.institutionType] =
      (facetCounts.institutionTypes[f.institutionType] || 0) + 1;
    for (const eg of f.eligibilityGroups) {
      facetCounts.eligibilityGroups[eg] = (facetCounts.eligibilityGroups[eg] || 0) + 1;
    }
    facetCounts.fundingTypes[f.fundingType] =
      (facetCounts.fundingTypes[f.fundingType] || 0) + 1;
    for (const ex of f.experienceLevels) {
      facetCounts.experienceLevels[ex] = (facetCounts.experienceLevels[ex] || 0) + 1;
    }
  }

  res.json({
    opportunities: paged.map(sanitizePublicOpportunity),
    total,
    page: safePage,
    limit,
    totalPages,
    hasMore: safePage < totalPages,
    categoryCounts,
    facetCounts,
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

async function dispatchNewsletterEmail(
  sub: NewsletterSubscription,
  req: Request
): Promise<boolean> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey) return false;
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    'Beyond the Classroom <onboarding@resend.dev>';
  const appUrl =
    process.env.APP_URL?.trim()?.replace(/\/+$/, '') ||
    `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
  const verifyLink = sub.verification_token
    ? `${appUrl}/api/newsletter/verify?token=${encodeURIComponent(sub.verification_token)}`
    : appUrl;
  const categorySummary =
    sub.categories.length > 0 ? sub.categories.join(', ') : 'All verified categories';

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [sub.email],
        subject: 'Confirm your Beyond the Classroom opportunity updates',
        text: [
          `Hi ${sub.first_name},`,
          '',
          'Thank you for subscribing to Beyond the Classroom opportunity alerts.',
          `Frequency: ${sub.frequency}`,
          `Selected categories: ${categorySummary}`,
          '',
          `Verify your email preferences here: ${verifyLink}`,
        ].join('\n'),
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

// Newsletter subscription, status, verification, preference updates & unsubscribe (Feature 12)
app.get('/api/newsletter/status', (req: Request, res: Response) => {
  const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
  if (!email) {
    return res.status(400).json({ error: 'Provide an email query parameter.' });
  }
  const store = getStore();
  const sub = store.newsletter.find((n) => n.email.toLowerCase() === email);
  if (!sub) {
    return res.json({ subscribed: false, subscription: null });
  }
  return res.json({
    subscribed: true,
    subscription: {
      first_name: sub.first_name,
      email: sub.email,
      categories: sub.categories,
      frequency: sub.frequency,
      verified: sub.verified,
      subscribed_at: sub.subscribed_at,
      updated_at: sub.updated_at || sub.subscribed_at,
    },
  });
});

app.get('/api/newsletter/verify', (req: Request, res: Response) => {
  const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  if (!token) {
    return res.status(400).send('Verification token missing.');
  }
  const store = getStore();
  const sub = store.newsletter.find((n) => n.verification_token === token);
  if (!sub) {
    return res.status(404).send('Verification link is invalid or already used.');
  }
  sub.verified = true;
  sub.verification_token = undefined;
  sub.updated_at = new Date().toISOString();
  saveStore(store);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Email Verified — Beyond the Classroom</title></head>
<body style="font-family:system-ui,sans-serif;background:#FAFBF8;color:#072219;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px;">
  <div style="max-width:440px;background:#fff;border:1px solid #d5e4db;border-radius:16px;padding:28px;text-align:center;">
    <h1 style="font-size:20px;margin:0 0 10px;">Email updates verified</h1>
    <p style="font-size:14px;color:#334155;margin:0 0 20px;">Your Beyond the Classroom subscription preferences are confirmed.</p>
    <a href="/home" style="display:inline-block;background:#059669;color:#fff;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:10px;">Return to platform</a>
  </div>
</body>
</html>`);
});

app.post('/api/newsletter', rateLimit(15, 10 * 60 * 1000), async (req: Request, res: Response) => {
  const parsed = newsletterSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please enter your first name, a valid email, and confirm consent.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }
  const emailLower = parsed.data.email.toLowerCase();
  const store = getStore();
  const nowIso = new Date().toISOString();
  const emailServiceConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
  const existing = store.newsletter.find((n) => n.email.toLowerCase() === emailLower);

  if (existing) {
    existing.first_name = parsed.data.first_name;
    existing.consent = true;
    existing.categories = parsed.data.categories;
    existing.frequency = parsed.data.frequency as EmailFrequency;
    if (!existing.verified && !existing.verification_token) {
      existing.verification_token = crypto.randomBytes(20).toString('hex');
    }
    existing.updated_at = nowIso;
    saveStore(store);

    const emailDispatched = !existing.verified
      ? await dispatchNewsletterEmail(existing, req)
      : false;

    return res.json({
      ok: true,
      email: existing.email,
      categories: existing.categories,
      frequency: existing.frequency,
      verified: existing.verified,
      emailServiceConfigured,
      emailDispatched,
      message: 'Your email alert preferences have been updated.',
    });
  }

  const sub: NewsletterSubscription = {
    id: `nl-${crypto.randomUUID()}`,
    first_name: parsed.data.first_name,
    email: emailLower,
    consent: true,
    categories: parsed.data.categories,
    frequency: parsed.data.frequency as EmailFrequency,
    verified: false,
    verification_token: crypto.randomBytes(20).toString('hex'),
    subscribed_at: nowIso,
    updated_at: nowIso,
  };
  store.newsletter.unshift(sub);
  saveStore(store);

  const emailDispatched = await dispatchNewsletterEmail(sub, req);

  return res.status(201).json({
    ok: true,
    email: sub.email,
    categories: sub.categories,
    frequency: sub.frequency,
    verified: sub.verified,
    emailServiceConfigured,
    emailDispatched,
    message: emailDispatched
      ? 'Subscribed! Check your inbox for your confirmation email.'
      : 'Preferences saved. Outbound email delivery activates when an email provider key is configured on the server.',
  });
});

app.patch('/api/newsletter', rateLimit(20, 10 * 60 * 1000), (req: Request, res: Response) => {
  const parsed = newsletterUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Enter a valid email and update preferences.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }
  const emailLower = parsed.data.email.toLowerCase();
  const store = getStore();
  const existing = store.newsletter.find((n) => n.email.toLowerCase() === emailLower);
  if (!existing) {
    return res.status(404).json({ error: 'No subscription found for that email address.' });
  }
  if (parsed.data.first_name !== undefined) existing.first_name = parsed.data.first_name;
  if (parsed.data.categories !== undefined) existing.categories = parsed.data.categories;
  if (parsed.data.frequency !== undefined) existing.frequency = parsed.data.frequency as EmailFrequency;
  existing.updated_at = new Date().toISOString();
  saveStore(store);

  return res.json({
    ok: true,
    subscription: {
      first_name: existing.first_name,
      email: existing.email,
      categories: existing.categories,
      frequency: existing.frequency,
      verified: existing.verified,
      updated_at: existing.updated_at,
    },
    message: 'Email alert preferences updated.',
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

app.post(
  '/api/contributor/check-duplicate',
  requireContributor,
  rateLimit(30, 10 * 60 * 1000),
  (req: AuthedRequest, res: Response) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().toLowerCase() : '';
    const sourceUrl =
      typeof req.body?.source_url === 'string' ? req.body.source_url.trim() : '';
    const regUrl =
      typeof req.body?.registration_url === 'string' ? req.body.registration_url.trim() : '';

    const normalizedUrls = [sourceUrl, regUrl]
      .filter(Boolean)
      .map(normalizeUrlForCompare);

    const store = getStore();
    const matches: {
      id: string;
      kind: 'opportunity' | 'submission';
      title: string;
      organiser: string;
      status: string;
      slug?: string;
    }[] = [];

    for (const opp of store.opportunities) {
      if (opp.status === 'archived') continue;
      const urlHit = normalizedUrls.some(
        (u) =>
          u === normalizeUrlForCompare(opp.source_url) ||
          u === normalizeUrlForCompare(opp.registration_url)
      );
      const titleHit =
        title.length >= 6 &&
        (opp.title.toLowerCase().trim() === title ||
          opp.title.toLowerCase().includes(title) ||
          title.includes(opp.title.toLowerCase()));
      if (urlHit || titleHit) {
        matches.push({
          id: opp.id,
          kind: 'opportunity',
          title: opp.title,
          organiser: opp.organiser,
          status: opp.status,
          slug: opp.slug,
        });
      }
    }

    for (const sub of store.submissions) {
      if (sub.status === 'draft' || sub.status === 'rejected' || sub.status === 'published') {
        continue;
      }
      const pf = sub.proposed_fields;
      const urlHit = normalizedUrls.some(
        (u) =>
          (pf.source_url && u === normalizeUrlForCompare(pf.source_url)) ||
          (pf.registration_url && u === normalizeUrlForCompare(pf.registration_url))
      );
      const titleHit =
        title.length >= 6 && pf.title.toLowerCase().trim() === title;
      if (urlHit || titleHit) {
        matches.push({
          id: sub.id,
          kind: 'submission',
          title: pf.title,
          organiser: pf.organiser,
          status: sub.status,
        });
      }
    }

    return res.json({ matches: matches.slice(0, 5) });
  }
);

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
    required_documents: data.required_documents || [],
    benefits: data.benefits || [],
    application_instructions: data.application_instructions || '',
    contact_info: data.contact_info || '',
    supporting_evidence: data.supporting_evidence || '',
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
    updatesRequestedSubmissions: store.submissions.filter(
      (s) => s.status === 'updates_requested'
    ).length,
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
        (normalizeUrlForCompare(other.source_url) === normalizeUrlForCompare(opp.source_url) ||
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
    audit_logs: (store.audit_logs || []).slice(0, 100),
  });
});

// Admin moderate contributor submission (Approve & Publish, Request Updates, or Reject)
app.post('/api/admin/submissions/:id/review', requireAdmin, (req: Request, res: Response) => {
  const action = req.body?.action;
  const reviewNote = typeof req.body?.review_note === 'string' ? req.body.review_note.trim() : '';
  const featured = Boolean(req.body?.featured);

  if (action !== 'approve' && action !== 'reject' && action !== 'request_updates') {
    return res
      .status(400)
      .json({ error: 'Action must be "approve", "request_updates", or "reject".' });
  }
  if ((action === 'reject' || action === 'request_updates') && reviewNote.length < 3) {
    return res.status(400).json({
      error:
        action === 'reject'
          ? 'Provide brief feedback when rejecting a submission.'
          : 'Describe what updates or clarifications are needed.',
    });
  }

  const store = getStore();
  const submission = store.submissions.find((s) => s.id === req.params.id);
  if (!submission) {
    return res.status(404).json({ error: 'Submission not found.' });
  }

  if (req.body?.proposed_fields && typeof req.body.proposed_fields === 'object') {
    const edited = submissionSchema
      .omit({ contact_email: true })
      .partial()
      .safeParse(req.body.proposed_fields);
    if (!edited.success) {
      return res.status(400).json({
        error: 'Check edited submission fields before saving.',
        fieldErrors: edited.error.flatten().fieldErrors,
      });
    }
    submission.proposed_fields = {
      ...submission.proposed_fields,
      ...(edited.data as Partial<SubmissionProposedFields>),
    };
  }

  const nowIso = new Date().toISOString();
  if (action === 'reject') {
    submission.status = 'rejected';
    submission.review_note = reviewNote;
    submission.reviewer = 'Moderator';
    submission.reviewed_at = nowIso;
    submission.updated_at = nowIso;
    appendAuditLog(store, {
      action: 'submission_rejected',
      target_type: 'submission',
      target_id: submission.id,
      target_label: submission.proposed_fields.title,
      note: reviewNote,
      actor: 'Moderator',
    });
    saveStore(store);
    return res.json({ submission });
  }

  if (action === 'request_updates') {
    submission.status = 'updates_requested';
    submission.review_note = reviewNote;
    submission.reviewer = 'Moderator';
    submission.reviewed_at = nowIso;
    submission.updated_at = nowIso;
    appendAuditLog(store, {
      action: 'submission_updates_requested',
      target_type: 'submission',
      target_id: submission.id,
      target_label: submission.proposed_fields.title,
      note: reviewNote,
      actor: 'Moderator',
    });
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
      required_documents: pf.required_documents || [],
      benefits: pf.benefits || [],
      application_instructions: pf.application_instructions || '',
      contact_info: pf.contact_info || '',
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
    opp.title = pf.title;
    opp.summary = pf.summary;
    opp.description = pf.description;
    opp.category = pf.category;
    opp.organiser = pf.organiser;
    opp.institution = pf.institution || 'Multi-institution / Open';
    opp.source_url = pf.source_url;
    opp.registration_url = pf.registration_url;
    opp.eligibility = pf.eligibility;
    opp.required_documents = pf.required_documents || [];
    opp.contact_info = pf.contact_info || '';
    opp.deadline_at = pf.deadline_at ?? null;
    opp.location = pf.location;
    opp.mode = pf.mode;
    opp.fee = pf.fee;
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

  appendAuditLog(store, {
    action: 'submission_approved_published',
    target_type: 'submission',
    target_id: submission.id,
    target_label: opp.title,
    note: submission.review_note || 'Verified & published by moderator.',
    actor: 'Moderator',
  });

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
    required_documents: data.required_documents || [],
    benefits: data.benefits || [],
    application_instructions: data.application_instructions || '',
    contact_info: data.contact_info || '',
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
  appendAuditLog(store, {
    action: 'opportunity_created_direct',
    target_type: 'opportunity',
    target_id: created.id,
    target_label: created.title,
    note: `Published directly under ${created.category}`,
    actor: 'Moderator',
  });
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
  if (patch.required_documents !== undefined) opp.required_documents = patch.required_documents;
  if (patch.benefits !== undefined) opp.benefits = patch.benefits;
  if (patch.application_instructions !== undefined) {
    opp.application_instructions = patch.application_instructions;
  }
  if (patch.contact_info !== undefined) opp.contact_info = patch.contact_info;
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

  appendAuditLog(store, {
    action: 'opportunity_updated',
    target_type: 'opportunity',
    target_id: opp.id,
    target_label: opp.title,
    note: `Status: ${opp.status}${opp.featured ? ' · Featured' : ''}`,
    actor: 'Moderator',
  });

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
  appendAuditLog(store, {
    action: 'category_created',
    target_type: 'category',
    target_id: cat.id,
    target_label: cat.name,
    note: cat.description,
    actor: 'Moderator',
  });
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
  appendAuditLog(store, {
    action: 'category_updated',
    target_type: 'category',
    target_id: cat.id,
    target_label: cat.name,
    note: cat.active ? 'Active' : 'Hidden',
    actor: 'Moderator',
  });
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
  appendAuditLog(store, {
    action: 'contributor_status_updated',
    target_type: 'contributor',
    target_id: contrib.id,
    target_label: contrib.name,
    note: `Account status set to ${status}`,
    actor: 'Moderator',
  });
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
  appendAuditLog(store, {
    action: 'announcement_posted',
    target_type: 'announcement',
    target_id: announcement.id,
    target_label: announcement.title,
    note: announcement.body.slice(0, 90),
    actor: 'Moderator',
  });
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
  appendAuditLog(store, {
    action: 'announcement_toggled',
    target_type: 'announcement',
    target_id: announcement.id,
    target_label: announcement.title,
    note: announcement.active ? 'Activated' : 'Paused',
    actor: 'Moderator',
  });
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
  appendAuditLog(store, {
    action: 'report_updated',
    target_type: 'report',
    target_id: report.id,
    target_label: report.opportunity_title,
    note: `Marked ${status}`,
    actor: 'Moderator',
  });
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
      required_documents: data.required_documents || [],
      benefits: data.benefits || [],
      application_instructions: data.application_instructions || '',
      contact_info: data.contact_info || '',
      supporting_evidence: data.supporting_evidence || '',
      fee: data.fee,
      source_url: data.source_url,
      registration_url: data.registration_url,
      banner_url: data.banner_url || '',
      interest_tags: (data.interest_tags || []) as InterestTag[],
    },
    status: 'pending',
    review_note: 'Queued from WhatsApp / Announcement Ingestion Queue — human verification required',
    reviewer: null,
    opportunity_id: null,
    created_at: nowIso,
    updated_at: nowIso,
    reviewed_at: null,
  };
  store.submissions.unshift(submission);
  appendAuditLog(store, {
    action: 'whatsapp_ingestion_queued',
    target_type: 'submission',
    target_id: submission.id,
    target_label: submission.proposed_fields.title,
    note: 'Extracted announcement queued for verification',
    actor: 'Moderator',
  });
  saveStore(store);
  return res.status(201).json({ submission });
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    // Self-heal any browser holding a stale dev Service Worker from earlier builds
    app.get(['/dev-sw.js', '/sw.js'], (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.send(
        [
          "self.addEventListener('install', () => self.skipWaiting());",
          "self.addEventListener('activate', (event) => {",
          '  event.waitUntil(',
          '    caches.keys()',
          '      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))',
          '      .then(() => self.registration.unregister())',
          "      .then(() => self.clients.matchAll({ type: 'window' }))",
          '      .then((clients) => clients.forEach((client) => client.navigate(client.url)))',
          '  );',
          '});',
        ].join('\n')
      );
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use(
      '/src/assets/images',
      express.static(path.resolve(process.cwd(), 'src', 'assets', 'images'), {
        maxAge: '1d',
      })
    );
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
