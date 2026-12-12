import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  claimInitialAdminPasscode,
  createEmptyStudentAccountProfile,
  getAdminAuthStatus,
  getEffectiveChannelConfig,
  getStore,
  hashPassword,
  issueAdminToken,
  issueContributorToken,
  issueStudentToken,
  makeUniqueSlug,
  normalizeChannelConfig,
  sanitizePublicContributor,
  sanitizePublicStudentUser,
  saveStore,
  verifyAdminPasscode,
  verifyAdminToken,
  verifyContributorToken,
  verifyPasswordHash,
  verifyStudentToken,
} from './src/server/store.ts';
import type {
  AdminAuditEntry,
  BeyondAIAssessment,
  CategoryEntry,
  ContributorAccount,
  CuratedContentRecord,
  EligibilityCategory,
  EmailFrequency,
  InterestTag,
  NewsletterSubscription,
  Opportunity,
  OpportunityCategory,
  ParticipationMode,
  PlatformAnnouncement,
  PublicConfigResponse,
  ReportRecord,
  SourceRegistryEntry,
  StoredStudentUser,
  SubmissionProposedFields,
  SubmissionRecord,
  WaitlistSubscriber,
} from './src/shared/types.ts';
import {
  DEFAULT_OPPORTUNITY_CATEGORIES,
  normalizeOpportunityCategory,
} from './src/shared/types.ts';
import {
  assertSafePublicUrl,
  enrichMissingOpportunityImages,
  fetchImageFromSourcePage,
  inspectSingleSource,
  runScheduledDiscoveryCycle,
  runVerificationChecks,
  scoutOpportunitiesWithSearch,
} from './src/server/discoveryEngine.ts';
import { runDigestDispatchCycle } from './src/server/digestEngine.ts';
import {
  buildBroadcastEmailHtml,
  buildNewsletterConfirmationEmailHtml,
  buildWaitlistWelcomeEmailHtml,
} from './src/server/emailTemplates.ts';
import { getEmailDeliveryConfig, sendTransactionalEmail } from './src/server/mailer.ts';
import {
  computeCategoryAndPillarCounts,
  deriveOpportunityFacets,
  filterOpportunitiesList,
  sortOpportunitiesList,
} from './src/lib/opportunityIntelligence.ts';
import {
  ALL_STANDARD_INTERESTS,
  INSTITUTIONS_CATALOG,
  buildPersonalizedDashboard,
  deduplicateInterests,
  findInstitutionByNameOrId,
  resolveLocationFromCoords,
  searchInstitutions,
} from './src/lib/personalisation.ts';
import { computeAdminAnalytics } from './src/lib/adminAnalytics.ts';
import {
  adminOpportunityPatchSchema,
  adminSubscriberPatchSchema,
  adminTestEmailSchema,
  aiExplainSchema,
  channelConfigSchema,
  contributorLoginSchema,
  contributorRegisterSchema,
  curatedContentSchema,
  cvParseSchema,
  discoveryDecisionSchema,
  ingestionPreviewSchema,
  liveScoutSchema,
  newsletterSchema,
  newsletterUpdateSchema,
  reportSchema,
  seasonalConfigSchema,
  sourceRegistryPatchSchema,
  sourceRegistrySchema,
  studentLoginSchema,
  studentProfileUpdateSchema,
  studentRegisterSchema,
  submissionSchema,
  waitlistBroadcastSchema,
  waitlistSignupSchema,
} from './src/shared/validation.ts';
import { getKnowledgeSegmentText } from './src/data/knowledgeArticles.ts';

dotenv.config();

const IS_VERCEL = Boolean(process.env.VERCEL);

function getWritableDataDir(...segments: string[]): string {
  const base = IS_VERCEL ? path.resolve(os.tmpdir(), 'btc-data') : path.resolve(process.cwd(), 'data');
  return path.resolve(base, ...segments);
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '150kb' }));

// Baseline HTTP security headers
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  next();
});

// Simple bounded in-memory rate limiter for public write & AI endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      'unknown';
    const now = Date.now();
    if (rateBuckets.size > 4000) {
      for (const [key, entry] of rateBuckets.entries()) {
        if (entry.resetAt <= now) rateBuckets.delete(key);
      }
      if (rateBuckets.size > 5000) {
        rateBuckets.clear();
      }
    }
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
  studentUser?: StoredStudentUser;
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

function requireStudentUser(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Student sign-in required.' });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const userId = verifyStudentToken(token);
  if (!userId) {
    return res.status(401).json({ error: 'Invalid or expired student session.' });
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) {
    return res.status(401).json({ error: 'Student account not found.' });
  }
  req.studentUser = user;
  return next();
}

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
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

function getFirebasePublicMetadata(): {
  projectId: string | null;
  firestoreDatabaseId: string | null;
} {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return { projectId: null, firestoreDatabaseId: null };
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    const pid =
      parsed.projectId && parsed.projectId !== 'remixed-project-id'
        ? parsed.projectId
        : null;
    const dbId =
      parsed.firestoreDatabaseId &&
      parsed.firestoreDatabaseId !== 'remixed-firestore-database-id'
        ? parsed.firestoreDatabaseId
        : null;
    return { projectId: pid, firestoreDatabaseId: dbId };
  } catch {
    return { projectId: null, firestoreDatabaseId: null };
  }
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, timezone: 'Africa/Lagos (WAT, UTC+1)' });
});

// Public runtime configuration status (exposes zero secrets; reveals public WhatsApp & X links only)
app.get('/api/config/public', (_req: Request, res: Response) => {
  const store = getStore();
  const channels = getEffectiveChannelConfig(store);
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const mailCfg = getEmailDeliveryConfig();
  const fbMeta = getFirebasePublicMetadata();

  const payload: PublicConfigResponse = {
    whatsappConfigured: Boolean(channels.whatsapp_digits || channels.whatsapp_channel_url),
    whatsappDigits: channels.whatsapp_digits || null,
    whatsappChannelUrl: channels.whatsapp_channel_url || null,
    xConfigured: Boolean(channels.x_handle || channels.x_url),
    xHandle: channels.x_handle || null,
    xUrl: channels.x_url || null,
    communityTagline: channels.community_tagline || null,
    emailServiceConfigured: mailCfg.configured,
    emailProvider: mailCfg.provider,
    emailSandboxMode: mailCfg.sandboxMode,
    aiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
    firebaseProjectId: fbMeta.projectId,
    firebaseDatabaseId: fbMeta.firestoreDatabaseId,
  };
  res.json(payload);
});

// Public Sourcing & Verification Transparency summary (exposes zero secrets or private notes)
app.get('/api/discovery/transparency', (_req: Request, res: Response) => {
  const store = getStore();
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const publishedOpps = store.opportunities.filter((o) => o.status === 'published');
  const activeFeeds = (store.source_registry || []).filter(
    (s) => s.active && s.access_method !== 'manual_submission'
  );
  const categorySet = new Set(publishedOpps.map((o) => o.category));

  res.json({
    activeFeedsCount: activeFeeds.length,
    totalSourcesCount: (store.source_registry || []).length,
    verifiedPublishedCount: publishedOpps.length,
    activeCategoriesCount: categorySet.size,
    aiScoutEnabled: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
    lastDiscoveryRunAt: store.discovery_runs?.[0]?.completed_at || null,
    feedSources: activeFeeds.map((s) => ({
      name: s.name,
      organisation: s.organisation,
      source_category: s.source_category,
      access_method: s.access_method,
    })),
    verificationPipeline: [
      {
        step: 'Official Portal & SSRF Guard',
        detail: 'Rejects unverified hosts and confirms direct https:// official sources.',
      },
      {
        step: 'Live Link Reachability',
        detail: 'Follows redirects safely and probes target portals before publishing.',
      },
      {
        step: 'Deadline & Rollover Sanity',
        detail: 'Flags expired windows automatically and keeps rolling cycles honest.',
      },
      {
        step: 'Anti-Scam Heuristic Screen',
        detail: 'Blocks suspicious upfront-payment or personal-account traps automatically.',
      },
      {
        step: 'Multi-Factor Deduplication',
        detail: 'Matches canonical URLs and title tokens so feeds stay sharp and clutter-free.',
      },
    ],
  });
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
const BUNDLED_BRAND_AUDIO_PATH = path.resolve(process.cwd(), 'data', 'brand-intro.wav');
const BRAND_AUDIO_PATH = getWritableDataDir('brand-intro.wav');
const PUBLIC_AUDIO_PATH = path.resolve(process.cwd(), 'public', 'brand-intro.wav');

app.get('/api/brand-audio', async (_req: Request, res: Response) => {
  try {
    if (!brandAudioCache && fs.existsSync(BRAND_AUDIO_PATH)) {
      brandAudioCache = fs.readFileSync(BRAND_AUDIO_PATH);
    }
    if (!brandAudioCache && fs.existsSync(BUNDLED_BRAND_AUDIO_PATH)) {
      brandAudioCache = fs.readFileSync(BUNDLED_BRAND_AUDIO_PATH);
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

    try {
      const dataDir = path.dirname(BRAND_AUDIO_PATH);
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      fs.writeFileSync(BRAND_AUDIO_PATH, wavBuffer);
    } catch {
      // Non-fatal on read-only serverless filesystems; memory cache still holds audio
    }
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
  '4': 'Understand eligibility early, prepare thoughtfully, and apply with genuine confidence.',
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

    const diskPath = getWritableDataDir(`intro-voice-act-${act}.wav`);
    const bundledDiskPath = path.resolve(process.cwd(), 'data', `intro-voice-act-${act}.wav`);
    const readableDiskPath = fs.existsSync(diskPath)
      ? diskPath
      : fs.existsSync(bundledDiskPath)
        ? bundledDiskPath
        : null;
    if (readableDiskPath) {
      const diskBuf = fs.readFileSync(readableDiskPath);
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
        try {
          const dataDir = path.dirname(diskPath);
          if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
          }
          fs.writeFileSync(diskPath, wavBuffer);
        } catch {
          // Non-fatal on read-only serverless filesystems
        }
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

    const ttsDir = getWritableDataDir('knowledge-tts');
    const diskPath = path.resolve(ttsDir, `${cacheKey}.wav`);
    const bundledDiskPath = path.resolve(process.cwd(), 'data', 'knowledge-tts', `${cacheKey}.wav`);
    const readableDiskPath = fs.existsSync(diskPath)
      ? diskPath
      : fs.existsSync(bundledDiskPath)
        ? bundledDiskPath
        : null;
    if (readableDiskPath) {
      const diskBuf = fs.readFileSync(readableDiskPath);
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
        try {
          if (!fs.existsSync(ttsDir)) {
            fs.mkdirSync(ttsDir, { recursive: true });
          }
          fs.writeFileSync(diskPath, wavBuffer);
        } catch {
          // Non-fatal on read-only serverless filesystems
        }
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

// Public GET seasonal showcase configuration + real Santa's Picks & December events
app.get('/api/seasonal', (_req: Request, res: Response) => {
  const store = getStore();
  const publishedOpps = store.opportunities.filter((o) => o.status === 'published');
  const santasPicks = publishedOpps
    .filter((o) => Boolean(o.is_santas_pick || o.featured))
    .slice(0, 6)
    .map(sanitizePublicOpportunity);

  const decemberEvents = publishedOpps
    .filter((o) => {
      const checkDate = (iso: string | null) => {
        if (!iso) return false;
        const d = new Date(iso);
        return !Number.isNaN(d.getTime()) && d.getUTCMonth() === 11;
      };
      return checkDate(o.start_at) || checkDate(o.deadline_at);
    })
    .slice(0, 6)
    .map(sanitizePublicOpportunity);

  res.json({
    config: store.seasonal_config,
    santasPicks,
    decemberEvents,
  });
});

// Public GET curated editorial articles/events/resources/announcements (kept cleanly separated from opportunities)
app.get('/api/content', (_req: Request, res: Response) => {
  const store = getStore();
  const announcements = store.announcements
    .filter((a) => a.active)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const curated = (store.curated_content || []).filter((item) => item.active);
  res.json({
    announcements,
    articles: curated.filter((c) => c.kind === 'article'),
    events: curated.filter((c) => c.kind === 'event'),
    resources: curated.filter((c) => c.kind === 'resource'),
    editorialAnnouncements: curated.filter((c) => c.kind === 'announcement'),
  });
});

// Public GET opportunities with rich search, A–G filtering, 6-mode sorting, facet counts & pagination
app.get('/api/opportunities', (req: Request, res: Response) => {
  const store = getStore();
  const strParam = (name: string) =>
    typeof req.query[name] === 'string' ? (req.query[name] as string).trim() : '';

  const q = strParam('q');
  const pillar = strParam('pillar');
  const category = strParam('category');
  const mode = strParam('mode');
  const tag = strParam('tag');
  const timeframe = strParam('timeframe');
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
    pillar,
    category,
    mode,
    tag,
    timeframe,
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

  // Compute open category counts, pillar counts, and active facet availability from live public opportunities
  const publicPool = store.opportunities.filter((o) =>
    includeClosed
      ? o.status === 'published' || o.status === 'expired' || o.status === 'cancelled'
      : o.status === 'published'
  );

  const { categoryCounts, pillarCounts } = computeCategoryAndPillarCounts(publicPool);
  const facetCounts = {
    locationGroups: {} as Record<string, number>,
    academicLevels: {} as Record<string, number>,
    institutionTypes: {} as Record<string, number>,
    eligibilityGroups: {} as Record<string, number>,
    fundingTypes: {} as Record<string, number>,
    experienceLevels: {} as Record<string, number>,
  };

  for (const item of publicPool) {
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
    pillarCounts,
    facetCounts,
  });
});

// Personalized Opportunity Discovery Endpoint (must sit BEFORE /api/opportunities/:slug)
app.get('/api/opportunities/personalized', (req: Request, res: Response) => {
  const store = getStore();
  const authHeader = req.headers.authorization;
  let authedUser: StoredStudentUser | undefined;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const uid = verifyStudentToken(authHeader.slice('Bearer '.length).trim());
    if (uid) authedUser = store.users.find((u) => u.id === uid);
  }

  const splitParam = (val: unknown): string[] =>
    typeof val === 'string' && val.trim()
      ? val
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

  const qInterests = splitParam(req.query.interests);
  const qCustom = splitParam(req.query.customInterests);
  const latNum = typeof req.query.lat === 'string' ? Number(req.query.lat) : Number.NaN;
  const lngNum = typeof req.query.lng === 'string' ? Number(req.query.lng) : Number.NaN;
  const radiusNum = typeof req.query.radiusKm === 'string' ? Number(req.query.radiusKm) : 80;

  const hasValidCoords =
    !Number.isNaN(latNum) &&
    !Number.isNaN(lngNum) &&
    latNum >= -90 &&
    latNum <= 90 &&
    lngNum >= -180 &&
    lngNum <= 180;

  const nearestCityFromCoords = hasValidCoords
    ? resolveLocationFromCoords(latNum, lngNum)
    : null;

  const p = authedUser?.profile;
  const input = {
    interests: qInterests.length > 0 ? qInterests : p?.interests || [],
    customInterests: qCustom.length > 0 ? qCustom : p?.custom_interests || [],
    institution:
      (typeof req.query.institution === 'string' && req.query.institution.trim()) ||
      p?.institution ||
      '',
    institutionCountry: p?.institution_country || '',
    institutionState: p?.institution_state || '',
    institutionCity: p?.institution_city || '',
    country:
      (typeof req.query.country === 'string' && req.query.country.trim()) ||
      p?.location_country ||
      nearestCityFromCoords?.country ||
      '',
    state:
      (typeof req.query.state === 'string' && req.query.state.trim()) ||
      p?.location_state ||
      nearestCityFromCoords?.state ||
      '',
    city:
      (typeof req.query.city === 'string' && req.query.city.trim()) ||
      p?.location_city ||
      nearestCityFromCoords?.city ||
      '',
    userLat: hasValidCoords ? latNum : null,
    userLng: hasValidCoords ? lngNum : null,
    radiusKm: !Number.isNaN(radiusNum) && radiusNum > 0 ? Math.min(radiusNum, 500) : 80,
  };

  const openList = filterOpportunitiesList(store.opportunities, { includeClosed: false });
  const buckets = buildPersonalizedDashboard(openList, input);

  res.json({
    buckets: {
      recommendedForYou: buckets.recommendedForYou.map((item) => ({
        ...item,
        opportunity: sanitizePublicOpportunity(item.opportunity),
      })),
      byInterests: buckets.byInterests.map((item) => ({
        ...item,
        opportunity: sanitizePublicOpportunity(item.opportunity),
      })),
      nearby: buckets.nearby.map((item) => ({
        ...item,
        opportunity: sanitizePublicOpportunity(item.opportunity),
      })),
      forInstitution: buckets.forInstitution.map((item) => ({
        ...item,
        opportunity: sanitizePublicOpportunity(item.opportunity),
      })),
      remote: buckets.remote.map((item) => ({
        ...item,
        opportunity: sanitizePublicOpportunity(item.opportunity),
      })),
    },
    activeContext: {
      interestsCount: deduplicateInterests([...input.interests, ...input.customInterests]).length,
      institution: input.institution,
      country: input.country,
      state: input.state,
      city: input.city,
      usedDeviceLocation: hasValidCoords,
    },
  });
});

const liveScoutCache = new Map<
  string,
  {
    expiresAt: number;
    configured: boolean;
    scoutedCount: number;
    autoPublishedCount: number;
    groundSources: { title: string; url: string }[];
  }
>();

// Public Google-like Live Web Opportunity Scout (rate-limited + cached 15 min)
app.post('/api/opportunities/live-scout', rateLimit(12, 10 * 60 * 1000), async (req: Request, res: Response) => {
  const parsed = liveScoutSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Enter a valid search query.',
    });
  }

  const rawQuery = parsed.data.query.trim();
  const locationHint = parsed.data.location.trim();
  const categoryHint = parsed.data.category && parsed.data.category !== 'All'
    ? normalizeOpportunityCategory(parsed.data.category)
    : undefined;

  const store = getStore();
  const localMatches = sortOpportunitiesList(
    filterOpportunitiesList(store.opportunities, {
      q: rawQuery,
      location: locationHint || undefined,
      category: categoryHint || undefined,
      includeClosed: false,
    }),
    'relevance',
    rawQuery
  );

  const cacheKey = `${rawQuery.toLowerCase()}|${locationHint.toLowerCase()}|${(categoryHint || '').toLowerCase()}`;
  const now = Date.now();
  const cached = liveScoutCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return res.json({
      configured: cached.configured,
      cached: true,
      query: rawQuery,
      scoutedCount: cached.scoutedCount,
      autoPublishedCount: cached.autoPublishedCount,
      matchedOpportunities: localMatches.slice(0, 12).map(sanitizePublicOpportunity),
      groundSources: cached.groundSources,
      message:
        localMatches.length > 0
          ? `Showing ${localMatches.length} verified matches across BTC and live web index.`
          : 'No live web matches cached for this search.',
    });
  }

  const enrichedQuery = [
    rawQuery,
    locationHint ? `in ${locationHint}` : '',
    categoryHint ? `${categoryHint}` : '',
    'student opportunity UNILAG or global open portal 2026 2027',
  ]
    .filter(Boolean)
    .join(' ');

  try {
    const scoutRes = await scoutOpportunitiesWithSearch(enrichedQuery, store, {
      categoryHint,
      maxResults: 5,
      autoPublish: true,
    });

    const refreshedMatches = sortOpportunitiesList(
      filterOpportunitiesList(store.opportunities, {
        q: rawQuery,
        location: locationHint || undefined,
        category: categoryHint || undefined,
        includeClosed: false,
      }),
      'relevance',
      rawQuery
    );

    liveScoutCache.set(cacheKey, {
      expiresAt: now + 15 * 60 * 1000,
      configured: scoutRes.configured,
      scoutedCount: scoutRes.scoutedCount,
      autoPublishedCount: scoutRes.autoPublishedCount,
      groundSources: scoutRes.groundSources.slice(0, 8),
    });

    if (liveScoutCache.size > 120) {
      const oldestKey = liveScoutCache.keys().next().value;
      if (oldestKey) liveScoutCache.delete(oldestKey);
    }

    return res.json({
      configured: scoutRes.configured,
      cached: false,
      query: rawQuery,
      scoutedCount: scoutRes.scoutedCount,
      autoPublishedCount: scoutRes.autoPublishedCount,
      matchedOpportunities: refreshedMatches.slice(0, 14).map(sanitizePublicOpportunity),
      groundSources: scoutRes.groundSources.slice(0, 8),
      message: !scoutRes.configured
        ? `Showing ${refreshedMatches.length} verified catalog matches. Add GEMINI_API_KEY in server secrets for live Google web scouting.`
        : scoutRes.autoPublishedCount > 0
          ? `Discovered & verified ${scoutRes.autoPublishedCount} new live listing(s) from the web for "${rawQuery}".`
          : `Searched the live web and matched ${refreshedMatches.length} verified opportunity(ies).`,
    });
  } catch (err) {
    return res.json({
      configured: true,
      cached: false,
      query: rawQuery,
      scoutedCount: 0,
      autoPublishedCount: 0,
      matchedOpportunities: localMatches.slice(0, 12).map(sanitizePublicOpportunity),
      groundSources: [],
      message:
        err instanceof Error
          ? `Live web scout paused briefly; showing ${localMatches.length} local verified matches.`
          : 'Showing verified local catalog matches.',
    });
  }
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

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function selectWaitlistMatchedOpportunities(
  subscriber: WaitlistSubscriber,
  opportunities: Opportunity[]
): Opportunity[] {
  const nowMs = Date.now();
  const openPool = opportunities.filter(
    (o) =>
      o.status === 'published' &&
      (!o.deadline_at ||
        Number.isNaN(Date.parse(o.deadline_at)) ||
        Date.parse(o.deadline_at) >= nowMs)
  );
  const wantCategories = new Set(
    (subscriber.categories || []).map((c) => normalizeOpportunityCategory(c).toLowerCase())
  );
  const wantRawEvents = (subscriber.categories || []).some(
    (c) => c.trim().toLowerCase() === 'events'
  );
  const wantInterests = (subscriber.interests || [])
    .map((i) => i.trim().toLowerCase())
    .filter(Boolean);
  const locTokens = [subscriber.city, subscriber.state, subscriber.country]
    .map((s) => (s || '').trim().toLowerCase())
    .filter((s) => s.length >= 3);

  const scored = openPool.map((opp) => {
    let score = opp.is_santas_pick ? 2 : opp.featured ? 1 : 0;
    const catLower = normalizeOpportunityCategory(opp.category).toLowerCase();
    const rawLower = opp.category.trim().toLowerCase();
    if (wantCategories.has(catLower)) score += 6;
    if (
      wantRawEvents &&
      (catLower === 'student events' || catLower === 'conferences' || rawLower === 'events')
    ) {
      score += 6;
    }
    const haystack = `${opp.title} ${opp.summary} ${(opp.interest_tags || []).join(' ')}`.toLowerCase();
    for (const interest of wantInterests) {
      if (haystack.includes(interest)) score += 4;
    }
    const locStr = `${opp.location} ${opp.institution} ${opp.mode}`.toLowerCase();
    for (const loc of locTokens) {
      if (locStr.includes(loc)) score += 3;
    }
    if (opp.mode === 'Online') score += 1;
    return { opp, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.opp);
}


async function dispatchWaitlistWelcomeEmail(
  subscriber: WaitlistSubscriber,
  req: Request,
  options?: { matchedOpportunities?: Opportunity[]; unsubscribeToken?: string }
): Promise<boolean> {
  const mailCfg = getEmailDeliveryConfig();
  if (!mailCfg.configured) return false;
  const appUrl =
    process.env.APP_URL?.trim()?.replace(/\/+$/, '') ||
    `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
  const firstName = subscriber.full_name.split(/\s+/)[0] || subscriber.full_name;
  const matched = (options?.matchedOpportunities || []).slice(0, 3);
  const unsubscribeUrl = options?.unsubscribeToken
    ? `${appUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(options.unsubscribeToken)}`
    : undefined;

  const html = buildWaitlistWelcomeEmailHtml({
    firstName,
    fullName: subscriber.full_name,
    institution: subscriber.institution,
    categories: subscriber.categories,
    interests: subscriber.interests,
    matchedOpportunities: matched,
    marketingConsent: subscriber.marketing_consent,
    unsubscribeUrl,
    appUrl,
  });

  const matchedText =
    matched.length > 0
      ? [
          '',
          'Top opportunities matched for your track:',
          ...matched.map(
            (o) => `- ${o.title} (${o.category}) — ${appUrl}/opportunities/${o.slug}`
          ),
        ]
      : [];

  const result = await sendTransactionalEmail({
    to: subscriber.email,
    subject: `You're on the Beyond the Classroom waitlist, ${firstName}!`,
    html,
    text: [
      `You're on the list, ${firstName}!`,
      '',
      `Hi ${subscriber.full_name},`,
      "We've saved your preferences and lined up verified opportunities on Beyond the Classroom.",
      subscriber.institution ? `Institution saved: ${subscriber.institution}` : '',
      ...matchedText,
      '',
      `Explore opportunities: ${appUrl}/opportunities`,
      `Update your interests: ${appUrl}/interests`,
      '',
      subscriber.marketing_consent
        ? 'Newsletter preference: Opted in to personalised alerts & announcements.'
        : 'Newsletter preference: Waitlist-only (no promotional emails).',
      unsubscribeUrl ? `Unsubscribe: ${unsubscribeUrl}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  });
  return result.ok;
}

async function dispatchNewsletterEmail(
  sub: NewsletterSubscription,
  req: Request
): Promise<boolean> {
  const mailCfg = getEmailDeliveryConfig();
  if (!mailCfg.configured) return false;
  const appUrl =
    process.env.APP_URL?.trim()?.replace(/\/+$/, '') ||
    `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
  const verifyLink = sub.verification_token
    ? `${appUrl}/api/newsletter/verify?token=${encodeURIComponent(sub.verification_token)}`
    : appUrl;
  const preferencesUrl = `${appUrl}/notifications#newsletter-card-section`;
  const unsubLink = sub.unsubscribe_token
    ? `${appUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(sub.unsubscribe_token)}`
    : preferencesUrl;
  const categorySummary =
    sub.categories.length > 0 ? sub.categories.join(', ') : 'All verified categories';

  const html = buildNewsletterConfirmationEmailHtml({
    firstName: sub.first_name,
    frequency: sub.frequency,
    categories: sub.categories,
    location: sub.location,
    verifyUrl: verifyLink,
    preferencesUrl,
    unsubscribeUrl: unsubLink,
    appUrl,
  });

  const result = await sendTransactionalEmail({
    to: sub.email,
    subject: 'Confirm your Beyond the Classroom opportunity updates',
    html,
    text: [
      `Hi ${sub.first_name},`,
      '',
      'Thank you for subscribing to Beyond the Classroom opportunity alerts.',
      `Frequency: ${sub.frequency}`,
      `Selected categories: ${categorySummary}`,
      sub.location ? `Location focus: ${sub.location}` : '',
      '',
      `Verify your email preferences here: ${verifyLink}`,
      `Unsubscribe anytime: ${unsubLink}`,
    ]
      .filter(Boolean)
      .join('\n'),
  });
  return result.ok;
}

function serializeSubscriptionSummary(sub: NewsletterSubscription) {
  return {
    first_name: sub.first_name,
    email: sub.email,
    categories: sub.categories,
    interests: sub.interests || [],
    location: sub.location || '',
    frequency: sub.frequency,
    notify_matching_opportunities: sub.notify_matching_opportunities !== false,
    notify_deadlines: sub.notify_deadlines !== false,
    notify_events: sub.notify_events !== false,
    notify_saved_updates: sub.notify_saved_updates !== false,
    notify_weekly_digest: sub.notify_weekly_digest !== false,
    verified: sub.verified,
    subscribed_at: sub.subscribed_at,
    updated_at: sub.updated_at || sub.subscribed_at,
  };
}

// Newsletter subscription, status, verification, preference updates & 1-click unsubscribe (Part 11)
app.get('/api/newsletter/status', (req: Request, res: Response) => {
  const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
  if (!email) {
    return res.status(400).json({ error: 'Provide an email query parameter.' });
  }
  const store = getStore();
  const sub = store.newsletter.find((n) => n.email.toLowerCase() === email && n.consent);
  if (!sub) {
    return res.json({ subscribed: false, subscription: null });
  }
  return res.json({
    subscribed: true,
    subscription: serializeSubscriptionSummary(sub),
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

app.get('/api/newsletter/unsubscribe', (req: Request, res: Response) => {
  const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  if (!token) {
    return res.status(400).send('Unsubscribe token is missing.');
  }
  const store = getStore();
  const sub = store.newsletter.find((n) => n.unsubscribe_token === token);
  if (!sub) {
    return res.status(404).send('Unsubscribe link is invalid or expired.');
  }

  const nowIso = new Date().toISOString();
  sub.consent = false;
  sub.updated_at = nowIso;

  const waitlistMatch = store.waitlist_subscribers.find(
    (w) => w.email.toLowerCase() === sub.email.toLowerCase()
  );
  if (waitlistMatch) {
    waitlistMatch.marketing_consent = false;
    waitlistMatch.updated_at = nowIso;
  }

  saveStore(store);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Unsubscribed — Beyond the Classroom</title></head>
<body style="font-family:system-ui,sans-serif;background:#FBF6EE;color:#0E2F23;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px;">
  <div style="max-width:460px;background:#fff;border:1px solid #DFD7C8;border-radius:18px;padding:30px;text-align:center;">
    <h1 style="font-size:20px;margin:0 0 10px;">You have been unsubscribed</h1>
    <p style="font-size:14px;color:#475569;margin:0 0 20px;line-height:1.5;">
      <strong>${escapeHtml(sub.email)}</strong> will no longer receive Beyond the Classroom opportunity digest emails. You can update or resume preferences anytime.
    </p>
    <a href="/notifications#newsletter-card-section" style="display:inline-block;background:#0F766E;color:#fff;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:10px;margin-right:8px;">Manage preferences</a>
    <a href="/home" style="display:inline-block;border:1px solid #CBD5E1;color:#0E2F23;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:10px;">Return to BTC</a>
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
  const emailServiceConfigured = getEmailDeliveryConfig().configured;
  const existing = store.newsletter.find((n) => n.email.toLowerCase() === emailLower);

  if (existing) {
    existing.first_name = parsed.data.first_name;
    existing.consent = true;
    existing.categories = parsed.data.categories;
    existing.interests = parsed.data.interests;
    existing.location = parsed.data.location;
    existing.frequency = parsed.data.frequency as EmailFrequency;
    existing.notify_matching_opportunities = parsed.data.notify_matching_opportunities;
    existing.notify_deadlines = parsed.data.notify_deadlines;
    existing.notify_events = parsed.data.notify_events;
    existing.notify_saved_updates = parsed.data.notify_saved_updates;
    existing.notify_weekly_digest = parsed.data.notify_weekly_digest;
    if (!existing.verified && !existing.verification_token) {
      existing.verification_token = crypto.randomBytes(20).toString('hex');
    }
    if (!existing.unsubscribe_token) {
      existing.unsubscribe_token = crypto.randomBytes(18).toString('hex');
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
      interests: existing.interests || [],
      location: existing.location || '',
      frequency: existing.frequency,
      verified: existing.verified,
      subscription: serializeSubscriptionSummary(existing),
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
    interests: parsed.data.interests,
    location: parsed.data.location,
    frequency: parsed.data.frequency as EmailFrequency,
    notify_matching_opportunities: parsed.data.notify_matching_opportunities,
    notify_deadlines: parsed.data.notify_deadlines,
    notify_events: parsed.data.notify_events,
    notify_saved_updates: parsed.data.notify_saved_updates,
    notify_weekly_digest: parsed.data.notify_weekly_digest,
    verified: false,
    verification_token: crypto.randomBytes(20).toString('hex'),
    unsubscribe_token: crypto.randomBytes(18).toString('hex'),
    last_digest_sent_at: null,
    sent_opportunity_ids: [],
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
    interests: sub.interests || [],
    location: sub.location || '',
    frequency: sub.frequency,
    verified: sub.verified,
    subscription: serializeSubscriptionSummary(sub),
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
  if (parsed.data.interests !== undefined) existing.interests = parsed.data.interests;
  if (parsed.data.location !== undefined) existing.location = parsed.data.location;
  if (parsed.data.frequency !== undefined) existing.frequency = parsed.data.frequency as EmailFrequency;
  if (parsed.data.notify_matching_opportunities !== undefined) {
    existing.notify_matching_opportunities = parsed.data.notify_matching_opportunities;
  }
  if (parsed.data.notify_deadlines !== undefined) {
    existing.notify_deadlines = parsed.data.notify_deadlines;
  }
  if (parsed.data.notify_events !== undefined) {
    existing.notify_events = parsed.data.notify_events;
  }
  if (parsed.data.notify_saved_updates !== undefined) {
    existing.notify_saved_updates = parsed.data.notify_saved_updates;
  }
  if (parsed.data.notify_weekly_digest !== undefined) {
    existing.notify_weekly_digest = parsed.data.notify_weekly_digest;
  }
  existing.consent = true;
  existing.updated_at = new Date().toISOString();
  saveStore(store);

  return res.json({
    ok: true,
    subscription: serializeSubscriptionSummary(existing),
    message: 'Email alert preferences updated.',
  });
});

app.delete('/api/newsletter', rateLimit(15, 10 * 60 * 1000), (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email) {
    return res.status(400).json({ error: 'Provide the email address to unsubscribe.' });
  }
  const store = getStore();
  const sub = store.newsletter.find((n) => n.email.toLowerCase() === email);
  if (!sub) {
    return res.status(404).json({ error: 'Email not found on the digest list.' });
  }
  const nowIso = new Date().toISOString();
  sub.consent = false;
  sub.updated_at = nowIso;

  const wl = store.waitlist_subscribers.find((w) => w.email.toLowerCase() === email);
  if (wl) {
    wl.marketing_consent = false;
    wl.updated_at = nowIso;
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
    waitlistCount: store.waitlist_subscribers.length,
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
  if (patch.is_santas_pick !== undefined) opp.is_santas_pick = patch.is_santas_pick;
  if (patch.official_website !== undefined) opp.official_website = patch.official_website;
  if (patch.eligible_countries !== undefined) opp.eligible_countries = patch.eligible_countries;
  if (patch.academic_level !== undefined) opp.academic_level = patch.academic_level;
  if (patch.eligible_courses !== undefined) opp.eligible_courses = patch.eligible_courses;
  if (patch.age_requirements !== undefined) opp.age_requirements = patch.age_requirements;
  if (patch.benefits_coverage !== undefined) opp.benefits_coverage = patch.benefits_coverage;
  if (patch.event_duration !== undefined) opp.event_duration = patch.event_duration;
  if (patch.verification_status !== undefined) opp.verification_status = patch.verification_status;
  if (patch.rejection_reason !== undefined) opp.rejection_reason = patch.rejection_reason;

  if (patch.status !== undefined) {
    opp.status = patch.status;
    if (patch.status === 'published') {
      opp.is_sample = false;
      opp.verified_at = opp.verified_at || nowIso;
      opp.published_at = opp.published_at || nowIso;
      opp.verification_status = opp.verification_status || 'verified';
      opp.rejection_reason = null;
    } else if (patch.status === 'expired') {
      opp.verification_status = 'expired';
    }
  }

  if (patch.mark_verified) {
    opp.is_sample = false;
    opp.verified_at = nowIso;
    opp.verification_status = 'verified';
    opp.verification_history = [
      ...(opp.verification_history || []).slice(-11),
      {
        timestamp: nowIso,
        status: 'verified',
        note: 'Verified manually by moderator.',
        actor: 'Moderator',
      },
    ];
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
    note: `Status: ${opp.status}${opp.featured ? ' · Featured' : ''}${opp.is_santas_pick ? " · Santa's Pick" : ''}`,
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

// ============================================================
// PHASE 1: WAITLIST, SUBSCRIBERS, STUDENT AUTH & PERSONALISATION
// ============================================================

// Public waitlist signup (keeps waitlist membership separate from marketing consent)
app.post('/api/waitlist', rateLimit(15, 10 * 60 * 1000), async (req: Request, res: Response) => {
  const parsed = waitlistSignupSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please check your waitlist details.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const data = parsed.data;
  const normalizedEmail = data.email.trim().toLowerCase();
  const store = getStore();

  const existing = store.waitlist_subscribers.find(
    (s) => s.email.toLowerCase() === normalizedEmail
  );
  if (existing) {
    return res.status(409).json({
      error: 'This email address is already on the Beyond the Classroom waitlist.',
      duplicate: true,
    });
  }

  const nowIso = new Date().toISOString();
  const subscriber: WaitlistSubscriber = {
    id: `wl-${crypto.randomUUID()}`,
    full_name: data.full_name.trim(),
    email: normalizedEmail,
    institution: data.institution.trim(),
    country: data.country.trim(),
    state: data.state.trim(),
    city: data.city.trim(),
    categories: Array.from(new Set((data.categories || []).map((c) => c.trim()).filter(Boolean))),
    interests: Array.from(new Set((data.interests || []).map((i) => i.trim()).filter(Boolean))),
    marketing_consent: Boolean(data.marketing_consent),
    status: 'active',
    source: data.source.trim() || 'landing_waitlist',
    created_at: nowIso,
    updated_at: nowIso,
  };

  store.waitlist_subscribers.unshift(subscriber);

  let unsubscribeToken: string | undefined;
  // Only add a separate newsletter consent record when the user explicitly opted in
  if (subscriber.marketing_consent) {
    const locationSummary = [subscriber.city, subscriber.state, subscriber.country]
      .filter(Boolean)
      .join(', ');
    const existingNl = store.newsletter.find(
      (n) => n.email.toLowerCase() === normalizedEmail
    );
    if (!existingNl) {
      unsubscribeToken = crypto.randomBytes(18).toString('hex');
      store.newsletter.unshift({
        id: `nl-${crypto.randomUUID()}`,
        first_name: subscriber.full_name.split(/\s+/)[0] || subscriber.full_name,
        email: normalizedEmail,
        consent: true,
        categories: subscriber.categories || [],
        interests: subscriber.interests || [],
        location: locationSummary,
        frequency: 'weekly',
        notify_matching_opportunities: true,
        notify_deadlines: true,
        notify_events: true,
        notify_saved_updates: true,
        notify_weekly_digest: true,
        verified: false,
        unsubscribe_token: unsubscribeToken,
        last_digest_sent_at: null,
        sent_opportunity_ids: [],
        source: 'waitlist_opt_in',
        subscribed_at: nowIso,
        updated_at: nowIso,
      });
    } else {
      existingNl.consent = true;
      if (subscriber.categories?.length) existingNl.categories = subscriber.categories;
      if (subscriber.interests?.length) existingNl.interests = subscriber.interests;
      if (locationSummary) existingNl.location = locationSummary;
      if (!existingNl.unsubscribe_token) {
        existingNl.unsubscribe_token = crypto.randomBytes(18).toString('hex');
      }
      unsubscribeToken = existingNl.unsubscribe_token;
      existingNl.updated_at = nowIso;
    }
  }

  saveStore(store);

  const matchedOpportunities = selectWaitlistMatchedOpportunities(subscriber, store.opportunities);
  const emailServiceConfigured = getEmailDeliveryConfig().configured;
  const emailDispatched = await dispatchWaitlistWelcomeEmail(subscriber, req, {
    matchedOpportunities,
    unsubscribeToken,
  });

  return res.status(201).json({
    ok: true,
    subscriber: {
      id: subscriber.id,
      full_name: subscriber.full_name,
      email: subscriber.email,
      institution: subscriber.institution,
      categories: subscriber.categories,
      interests: subscriber.interests,
      marketing_consent: subscriber.marketing_consent,
      status: subscriber.status,
      created_at: subscriber.created_at,
    },
    matchedOpportunitiesCount: matchedOpportunities.length,
    emailServiceConfigured,
    emailDispatched,
    message:
      "You're on the list! We've saved your preferences and lined up verified opportunities for you.",
  });
});

// Admin-protected Subscriber Management (students can never view subscriber records)
app.get('/api/admin/subscribers', requireAdmin, (req: Request, res: Response) => {
  const store = getStore();
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : 'all';
  const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate.trim() : '';
  const toDate = typeof req.query.toDate === 'string' ? req.query.toDate.trim() : '';

  const fromMs = fromDate ? Date.parse(fromDate) : Number.NaN;
  const toMs = toDate ? Date.parse(`${toDate}T23:59:59.999Z`) : Number.NaN;

  // Detect duplicate or malformed emails across waitlist records for moderation review
  const emailCounts = new Map<string, number>();
  const invalidIds = new Set<string>();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  for (const sub of store.waitlist_subscribers) {
    const em = sub.email.toLowerCase();
    emailCounts.set(em, (emailCounts.get(em) || 0) + 1);
    if (!emailRegex.test(em) || !sub.full_name.trim()) {
      invalidIds.add(sub.id);
    }
  }
  const duplicateEmails = Array.from(emailCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([email]) => email);

  const filteredWaitlist = store.waitlist_subscribers.filter((sub) => {
    if (statusFilter !== 'all' && sub.status !== statusFilter) return false;
    const createdMs = Date.parse(sub.created_at);
    if (!Number.isNaN(fromMs) && !Number.isNaN(createdMs) && createdMs < fromMs) return false;
    if (!Number.isNaN(toMs) && !Number.isNaN(createdMs) && createdMs > toMs) return false;
    if (!q) return true;
    return (
      sub.full_name.toLowerCase().includes(q) ||
      sub.email.toLowerCase().includes(q) ||
      (sub.institution || '').toLowerCase().includes(q) ||
      (sub.source || '').toLowerCase().includes(q)
    );
  });

  const filteredNewsletter = store.newsletter
    .filter((nl) => {
      if (!q) return true;
      return (
        nl.first_name.toLowerCase().includes(q) ||
        nl.email.toLowerCase().includes(q) ||
        (nl.source || '').toLowerCase().includes(q)
      );
    })
    .map((nl) => ({
      id: nl.id,
      first_name: nl.first_name,
      email: nl.email,
      consent: nl.consent,
      categories: nl.categories,
      frequency: nl.frequency,
      verified: nl.verified,
      source: nl.source || 'newsletter_card',
      subscribed_at: nl.subscribed_at,
    }));

  res.json({
    counts: {
      waitlistTotal: store.waitlist_subscribers.length,
      activeWaitlist: store.waitlist_subscribers.filter((w) => w.status === 'active').length,
      marketingOptInWaitlist: store.waitlist_subscribers.filter((w) => w.marketing_consent).length,
      newsletterTotal: store.newsletter.length,
    },
    waitlist: filteredWaitlist,
    newsletter: filteredNewsletter,
    duplicateEmails,
    invalidIds: Array.from(invalidIds),
  });
});

app.patch('/api/admin/subscribers/:id', requireAdmin, (req: Request, res: Response) => {
  const parsed = adminSubscriberPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid subscriber status.' });
  }
  const store = getStore();
  const sub = store.waitlist_subscribers.find((s) => s.id === req.params.id);
  if (!sub) {
    return res.status(404).json({ error: 'Subscriber not found.' });
  }
  sub.status = parsed.data.status;
  sub.updated_at = new Date().toISOString();
  appendAuditLog(store, {
    action: 'waitlist_status_updated',
    target_type: 'subscriber',
    target_id: sub.id,
    target_label: sub.email,
    note: `Status set to ${sub.status}`,
    actor: 'Moderator',
  });
  saveStore(store);
  return res.json({ subscriber: sub });
});

app.get('/api/admin/subscribers/export', requireAdmin, (req: Request, res: Response) => {
  const store = getStore();
  const exportType = req.query.type === 'newsletter' ? 'newsletter' : 'waitlist';

  if (exportType === 'newsletter') {
    const headers = ['ID', 'First Name', 'Email', 'Consent', 'Frequency', 'Categories', 'Verified', 'Source', 'Subscribed At'];
    const rows = store.newsletter.map((n) => [
      escapeCsvCell(n.id),
      escapeCsvCell(n.first_name),
      escapeCsvCell(n.email),
      escapeCsvCell(n.consent ? 'yes' : 'no'),
      escapeCsvCell(n.frequency),
      escapeCsvCell((n.categories || []).join('; ')),
      escapeCsvCell(n.verified ? 'yes' : 'no'),
      escapeCsvCell(n.source || 'newsletter_card'),
      escapeCsvCell(n.subscribed_at),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="btc-newsletter-subscribers.csv"');
    return res.send(csv);
  }

  const headers = [
    'ID',
    'Full Name',
    'Email',
    'Institution',
    'Country',
    'State',
    'City',
    'Marketing Consent',
    'Status',
    'Source',
    'Signup Date',
  ];
  const rows = store.waitlist_subscribers.map((s) => [
    escapeCsvCell(s.id),
    escapeCsvCell(s.full_name),
    escapeCsvCell(s.email),
    escapeCsvCell(s.institution),
    escapeCsvCell(s.country || ''),
    escapeCsvCell(s.state || ''),
    escapeCsvCell(s.city || ''),
    escapeCsvCell(s.marketing_consent ? 'yes' : 'no'),
    escapeCsvCell(s.status),
    escapeCsvCell(s.source),
    escapeCsvCell(s.created_at),
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="btc-waitlist-subscribers.csv"');
  return res.send(csv);
});

app.get('/api/admin/analytics', requireAdmin, (_req: Request, res: Response) => {
  const store = getStore();
  return res.json(computeAdminAnalytics(store));
});

app.post('/api/admin/waitlist/broadcast', requireAdmin, async (req: Request, res: Response) => {
  const parsed = waitlistBroadcastSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Check your announcement details.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }

  const store = getStore();
  const {
    subject,
    headline,
    message,
    ctaLabel,
    ctaUrl,
    audience,
    festiveTheme,
    extraRecipients,
  } = parsed.data;
  const appUrl =
    process.env.APP_URL?.trim()?.replace(/\/+$/, '') ||
    `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
  const resolvedCtaUrl = ctaUrl || `${appUrl}/opportunities`;

  const unsubscribedEmails = new Set(
    store.waitlist_subscribers
      .filter((w) => w.status === 'unsubscribed')
      .map((w) => w.email.toLowerCase())
  );

  // Deduplicate consenting recipients across local waitlist, newsletter & Cloud Firestore records
  const recipients = new Map<string, { email: string; name: string; unsubscribeUrl?: string }>();
  for (const w of store.waitlist_subscribers) {
    const email = w.email.trim().toLowerCase();
    if (!email || w.status === 'unsubscribed') continue;
    if (audience === 'opted_in' && !w.marketing_consent) continue;
    recipients.set(email, {
      email,
      name: w.full_name.split(/\s+/)[0] || w.full_name || 'Student',
    });
  }
  for (const nl of store.newsletter) {
    const email = nl.email.trim().toLowerCase();
    if (!email || !nl.consent || unsubscribedEmails.has(email)) continue;
    const unsubUrl = nl.unsubscribe_token
      ? `${appUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(nl.unsubscribe_token)}`
      : `${appUrl}/notifications`;
    const existing = recipients.get(email);
    recipients.set(email, {
      email,
      name: existing?.name || nl.first_name || 'Student',
      unsubscribeUrl: unsubUrl,
    });
  }
  for (const extra of extraRecipients || []) {
    const email = extra.email.trim().toLowerCase();
    if (!email || unsubscribedEmails.has(email)) continue;
    if (audience === 'opted_in' && extra.marketing_consent === false) continue;
    if (!recipients.has(email)) {
      recipients.set(email, {
        email,
        name: extra.name?.trim().split(/\s+/)[0] || 'Student',
      });
    }
  }

  const targetList = Array.from(recipients.values());
  const mailCfg = getEmailDeliveryConfig();

  let sentCount = 0;
  let failedCount = 0;
  const errorsSample: string[] = [];
  const emailServiceConfigured = mailCfg.configured;

  if (emailServiceConfigured && targetList.length > 0) {
    for (const recipient of targetList) {
      const html = buildBroadcastEmailHtml({
        recipientName: recipient.name,
        headline,
        message,
        ctaLabel,
        ctaUrl: resolvedCtaUrl,
        festiveTheme,
        unsubscribeUrl: recipient.unsubscribeUrl,
        appUrl,
      });
      const sendRes = await sendTransactionalEmail({
        to: recipient.email,
        subject,
        html,
        text: [
          headline,
          '',
          `Hi ${recipient.name},`,
          '',
          message,
          '',
          `${ctaLabel}: ${resolvedCtaUrl}`,
          recipient.unsubscribeUrl ? `Unsubscribe: ${recipient.unsubscribeUrl}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      });
      if (sendRes.ok) {
        sentCount += 1;
      } else {
        failedCount += 1;
        if (errorsSample.length < 4) {
          errorsSample.push(`${recipient.email}: ${sendRes.error || 'Delivery error'}`);
        }
      }
    }
  }

  appendAuditLog(store, {
    action: 'waitlist_broadcast_sent',
    target_type: 'subscriber',
    target_id: 'broadcast',
    target_label: subject,
    note: emailServiceConfigured
      ? `Targeted ${targetList.length} recipients via ${mailCfg.provider} (${sentCount} sent, ${failedCount} failed).`
      : `Previewed for ${targetList.length} recipients (no email credentials configured).`,
    actor: 'Moderator',
  });
  saveStore(store);

  return res.json({
    ok: true,
    emailServiceConfigured,
    dryRun: !emailServiceConfigured,
    totalTargets: targetList.length,
    sentCount,
    failedCount,
    errorsSample,
  });
});

// ============================================================
// COMMUNITY CHANNELS (WHATSAPP + X), SYSTEM STATUS & TEST EMAIL
// ============================================================

app.get('/api/admin/channels', requireAdmin, (_req: Request, res: Response) => {
  const store = getStore();
  return res.json({ channel_config: getEffectiveChannelConfig(store) });
});

app.put('/api/admin/channels', requireAdmin, (req: Request, res: Response) => {
  const parsed = channelConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Check your channel details.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }
  const store = getStore();
  const nextXUrl =
    parsed.data.x_url ||
    (parsed.data.x_handle ? `https://x.com/${parsed.data.x_handle.slice(1)}` : '');
  const updated = normalizeChannelConfig({
    whatsapp_digits: parsed.data.whatsapp_digits,
    whatsapp_channel_url: parsed.data.whatsapp_channel_url,
    x_handle: parsed.data.x_handle,
    x_url: nextXUrl,
    community_tagline:
      parsed.data.community_tagline ||
      'Daily verified student opportunities, deadlines & campus highlights on WhatsApp and X.',
    updated_at: new Date().toISOString(),
    updated_by: 'Moderator',
  });
  store.channel_config = updated;
  appendAuditLog(store, {
    action: 'channel_config_updated',
    target_type: 'channel',
    target_id: 'public',
    target_label: 'WhatsApp & X Channels',
    note: `WA: ${updated.whatsapp_digits || updated.whatsapp_channel_url || 'unset'} | X: ${updated.x_handle || 'unset'}`,
    actor: 'Moderator',
  });
  saveStore(store);
  return res.json({ ok: true, channel_config: updated });
});

app.get('/api/admin/system-status', requireAdmin, (req: Request, res: Response) => {
  const store = getStore();
  const fbMeta = getFirebasePublicMetadata();
  const mailCfg = getEmailDeliveryConfig();
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const channels = getEffectiveChannelConfig(store);

  return res.json({
    isVercel: Boolean(process.env.VERCEL),
    appUrl:
      process.env.APP_URL?.trim()?.replace(/\/+$/, '') ||
      `${req.protocol}://${req.get('host') || 'localhost:3000'}`,
    firebaseConfigured: Boolean(fbMeta.projectId && fbMeta.firestoreDatabaseId),
    firebaseProjectId: fbMeta.projectId,
    firebaseDatabaseId: fbMeta.firestoreDatabaseId,
    emailServiceConfigured: mailCfg.configured,
    emailProvider: mailCfg.provider,
    gmailConfigured: mailCfg.gmailConfigured,
    resendConfigured: mailCfg.resendConfigured,
    fromEmail: mailCfg.fromEmail,
    emailSandboxMode: mailCfg.sandboxMode,
    aiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
    adminPasscodeEnvConfigured: Boolean(process.env.ADMIN_PASSCODE?.trim()),
    cronSecretConfigured: Boolean(process.env.CRON_SECRET?.trim()),
    whatsappConfigured: Boolean(channels.whatsapp_digits || channels.whatsapp_channel_url),
    xConfigured: Boolean(channels.x_handle || channels.x_url),
    storeCounts: {
      opportunities: store.opportunities.length,
      publishedOpportunities: store.opportunities.filter((o) => o.status === 'published').length,
      waitlist: store.waitlist_subscribers.length,
      newsletter: store.newsletter.length,
      users: store.users.length,
      sources: store.source_registry.length,
    },
  });
});

app.post('/api/admin/email/test', requireAdmin, async (req: Request, res: Response) => {
  const parsed = adminTestEmailSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Enter a valid recipient email.',
    });
  }

  const mailCfg = getEmailDeliveryConfig();
  if (!mailCfg.configured) {
    return res.status(400).json({
      ok: false,
      provider: 'none',
      error:
        'No email sender configured yet. Add free GMAIL_USER + GMAIL_APP_PASSWORD (no domain needed) or RESEND_API_KEY in AI Studio Secrets.',
    });
  }

  const appUrl =
    process.env.APP_URL?.trim()?.replace(/\/+$/, '') ||
    `${req.protocol}://${req.get('host') || 'localhost:3000'}`;

  const html = buildBroadcastEmailHtml({
    recipientName: parsed.data.recipientName || 'Admin',
    headline: 'Beyond the Classroom Email Delivery Test',
    message:
      mailCfg.provider === 'gmail'
        ? 'Your free Gmail SMTP delivery pipeline is connected and can send emails to ANY student Gmail/Yahoo/university address without buying a domain!'
        : 'Your Resend email pipeline is connected and rendering the BTC editorial email layout properly.\n\nIf you are using onboarding@resend.dev, switch to free GMAIL_USER + GMAIL_APP_PASSWORD in Secrets to email any student without purchasing a domain.',
    ctaLabel: 'Open BTC Admin Dashboard',
    ctaUrl: `${appUrl}/admin`,
    festiveTheme: false,
    appUrl,
  });

  const sendRes = await sendTransactionalEmail({
    to: parsed.data.to,
    subject: 'Beyond the Classroom — Live Email Delivery Test',
    html,
    text: `Beyond the Classroom email delivery test succeeded via ${mailCfg.provider.toUpperCase()}.\nFrom: ${mailCfg.fromEmail}\nDashboard: ${appUrl}/admin`,
  });

  if (!sendRes.ok) {
    return res.status(sendRes.status && sendRes.status >= 400 ? sendRes.status : 502).json({
      ok: false,
      provider: sendRes.provider,
      from: sendRes.from,
      sandboxMode: sendRes.sandboxMode,
      error: sendRes.error || 'Email test failed.',
    });
  }

  const store = getStore();
  appendAuditLog(store, {
    action: 'test_email_sent',
    target_type: 'email',
    target_id: sendRes.id || 'test-email',
    target_label: parsed.data.to,
    note: `Sent via ${sendRes.provider} (${sendRes.from})`,
    actor: 'Moderator',
  });
  saveStore(store);

  return res.json({
    ok: true,
    id: sendRes.id || null,
    provider: sendRes.provider,
    to: parsed.data.to,
    from: sendRes.from,
    sandboxMode: sendRes.sandboxMode,
  });
});

// ============================================================
// DISCOVERY ENGINE, SOURCE REGISTRY, SEASONAL & CURATED CONTENT
// ============================================================

app.get('/api/admin/discovery', requireAdmin, (_req: Request, res: Response) => {
  const store = getStore();
  return res.json({
    sources: store.source_registry,
    discoveries: store.raw_discoveries || [],
    runs: (store.discovery_runs || []).slice(0, 20),
    seasonal_config: store.seasonal_config,
    curated_content: store.curated_content || [],
  });
});

app.post('/api/admin/sources', requireAdmin, async (req: Request, res: Response) => {
  const parsed = sourceRegistrySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Check source details.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }
  try {
    await assertSafePublicUrl(parsed.data.url);
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Source URL failed security validation.',
    });
  }

  const store = getStore();
  const entry: SourceRegistryEntry = {
    id: `src-${crypto.randomUUID().slice(0, 8)}`,
    name: parsed.data.name,
    url: parsed.data.url,
    source_category: parsed.data.source_category,
    organisation: parsed.data.organisation,
    access_method: parsed.data.access_method,
    reliability: parsed.data.reliability,
    frequency_hours: parsed.data.frequency_hours,
    last_checked_at: null,
    last_success_at: null,
    status:
      parsed.data.access_method === 'manual_submission'
        ? 'restricted'
        : parsed.data.active
          ? 'active'
          : 'paused',
    last_error: null,
    active: parsed.data.access_method === 'manual_submission' ? false : parsed.data.active,
    notes: parsed.data.notes,
  };

  store.source_registry.unshift(entry);
  appendAuditLog(store, {
    action: 'source_added',
    target_type: 'source',
    target_id: entry.id,
    target_label: entry.name,
    note: `${entry.access_method} · ${entry.url}`,
    actor: 'Moderator',
  });
  saveStore(store);
  return res.status(201).json({ source: entry });
});

app.patch('/api/admin/sources/:id', requireAdmin, async (req: Request, res: Response) => {
  const parsed = sourceRegistryPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid source update payload.' });
  }
  if (parsed.data.url) {
    try {
      await assertSafePublicUrl(parsed.data.url);
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Source URL failed security validation.',
      });
    }
  }

  const store = getStore();
  const source = store.source_registry.find((s) => s.id === req.params.id);
  if (!source) {
    return res.status(404).json({ error: 'Discovery source not found.' });
  }

  const p = parsed.data;
  if (p.name !== undefined) source.name = p.name;
  if (p.url !== undefined) source.url = p.url;
  if (p.source_category !== undefined) source.source_category = p.source_category;
  if (p.organisation !== undefined) source.organisation = p.organisation;
  if (p.access_method !== undefined) source.access_method = p.access_method;
  if (p.reliability !== undefined) source.reliability = p.reliability;
  if (p.frequency_hours !== undefined) source.frequency_hours = p.frequency_hours;
  if (p.notes !== undefined) source.notes = p.notes;
  if (p.active !== undefined) {
    source.active = source.access_method === 'manual_submission' ? false : p.active;
    source.status =
      source.access_method === 'manual_submission'
        ? 'restricted'
        : source.active
          ? 'active'
          : 'paused';
  }
  if (p.status !== undefined) source.status = p.status;

  appendAuditLog(store, {
    action: 'source_updated',
    target_type: 'source',
    target_id: source.id,
    target_label: source.name,
    note: `Status: ${source.status} · Active: ${source.active}`,
    actor: 'Moderator',
  });
  saveStore(store);
  return res.json({ source });
});

app.delete('/api/admin/sources/:id', requireAdmin, (req: Request, res: Response) => {
  const store = getStore();
  const idx = store.source_registry.findIndex((s) => s.id === req.params.id);
  if (idx < 0) {
    return res.status(404).json({ error: 'Discovery source not found.' });
  }
  const [removed] = store.source_registry.splice(idx, 1);
  appendAuditLog(store, {
    action: 'source_deleted',
    target_type: 'source',
    target_id: removed.id,
    target_label: removed.name,
    note: 'Removed from source registry',
    actor: 'Moderator',
  });
  saveStore(store);
  return res.json({ ok: true });
});

app.post('/api/admin/sources/:id/check', requireAdmin, async (req: Request, res: Response) => {
  const store = getStore();
  const source = store.source_registry.find((s) => s.id === req.params.id);
  if (!source) {
    return res.status(404).json({ error: 'Discovery source not found.' });
  }
  const result = await inspectSingleSource(source, store);
  appendAuditLog(store, {
    action: 'source_checked',
    target_type: 'source',
    target_id: source.id,
    target_label: source.name,
    note:
      result.error ||
      `${result.newDiscoveries} discovered, ${result.autoPublished} auto-published, ${result.duplicatesSkipped} skipped`,
    actor: 'Moderator',
  });
  saveStore(store);
  return res.json({ source, result });
});

app.post('/api/admin/discovery/run', requireAdmin, async (_req: Request, res: Response) => {
  try {
    const store = getStore();
    const run = await runScheduledDiscoveryCycle(store, 'manual_admin', { forceAll: true });
    appendAuditLog(store, {
      action: 'discovery_cycle_run',
      target_type: 'discovery',
      target_id: run.id,
      target_label: `Checked ${run.sources_checked} sources`,
      note: `${run.new_discoveries} discovered · ${run.auto_published || 0} auto-published · ${run.expired_marked} expired`,
      actor: 'Moderator',
    });
    saveStore(store);
    return res.json({ run });
  } catch (err) {
    return res.status(409).json({
      error: err instanceof Error ? err.message : 'Discovery run could not start.',
    });
  }
});

app.post('/api/admin/discovery/scout', requireAdmin, async (req: Request, res: Response) => {
  const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
  const categoryHint =
    typeof req.body?.categoryHint === 'string' && req.body.categoryHint.trim()
      ? req.body.categoryHint.trim()
      : undefined;
  const autoPublish = Boolean(req.body?.autoPublish);

  if (rawQuery.length < 3 || rawQuery.length > 220) {
    return res.status(400).json({
      error: 'Enter a discovery scout query between 3 and 220 characters.',
    });
  }

  try {
    const store = getStore();
    const result = await scoutOpportunitiesWithSearch(rawQuery, store, {
      categoryHint,
      autoPublish,
      maxResults: 6,
    });
    if (!result.configured) {
      return res.status(503).json({
        error: result.errors[0] || 'GEMINI_API_KEY is not configured on the server.',
      });
    }
    appendAuditLog(store, {
      action: 'ai_web_scout_run',
      target_type: 'discovery',
      target_id: 'web-scout',
      target_label: rawQuery.slice(0, 80),
      note: `${result.scoutedCount} discovered · ${result.autoPublishedCount} auto-published · ${result.duplicatesSkipped} skipped`,
      actor: 'Moderator',
    });
    saveStore(store);
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Live web scout failed.',
    });
  }
});

app.post(
  '/api/admin/discoveries/:id/decision',
  requireAdmin,
  async (req: Request, res: Response) => {
    const parsed = discoveryDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid discovery decision payload.' });
    }
    const store = getStore();
    const disc = store.raw_discoveries.find((d) => d.id === req.params.id);
    if (!disc) {
      return res.status(404).json({ error: 'Discovered item not found.' });
    }

    const nowIso = new Date().toISOString();
    const { action, review_note, featured, is_santas_pick, edited_fields } = parsed.data;

    if (edited_fields) {
      disc.extracted_fields = {
        ...disc.extracted_fields,
        ...edited_fields,
      };
    }

    if (action === 'reject' || action === 'suspend') {
      disc.pipeline_status = action === 'reject' ? 'rejected' : 'suspended';
      disc.review_note = review_note || `Marked ${disc.pipeline_status} by moderator.`;
      disc.updated_at = nowIso;
      if (disc.opportunity_id) {
        const linked = store.opportunities.find((o) => o.id === disc.opportunity_id);
        if (linked) {
          linked.status = 'archived';
          linked.verification_status = 'suspended';
          linked.updated_at = nowIso;
        }
      }
      appendAuditLog(store, {
        action: `discovery_${disc.pipeline_status}`,
        target_type: 'discovery',
        target_id: disc.id,
        target_label: disc.extracted_fields.title || disc.raw_title,
        note: disc.review_note,
        actor: 'Moderator',
      });
      saveStore(store);
      return res.json({ discovery: disc });
    }

    // Re-run verification checks before verifying/publishing
    const verification = await runVerificationChecks(
      {
        title: disc.extracted_fields.title || disc.raw_title,
        organiser: disc.extracted_fields.organiser,
        raw_url: disc.extracted_fields.source_url || disc.raw_url,
        registration_url: disc.extracted_fields.registration_url || disc.raw_url,
        summary: disc.extracted_fields.summary,
        description: disc.extracted_fields.description,
        deadline_at: disc.extracted_fields.deadline_at ?? null,
        fee: disc.extracted_fields.fee,
        raw_text: disc.raw_excerpt,
      },
      store,
      { checkNetwork: false, excludeDiscoveryId: disc.id }
    );
    disc.verification_checks = verification.checks;
    disc.confidence_score = verification.confidenceScore;

    if (action === 'verify') {
      disc.pipeline_status = 'verified';
      disc.review_note = review_note || 'Verified by moderator; ready to publish.';
      disc.updated_at = nowIso;
      appendAuditLog(store, {
        action: 'discovery_verified',
        target_type: 'discovery',
        target_id: disc.id,
        target_label: disc.extracted_fields.title || disc.raw_title,
        note: disc.review_note,
        actor: 'Moderator',
      });
      saveStore(store);
      return res.json({ discovery: disc });
    }

    // Publish into live catalog (enrich real source image if missing)
    const ef = disc.extracted_fields;
    let resolvedBanner = ef.banner_url || '';
    if (!resolvedBanner || resolvedBanner.startsWith('/src/assets/images/')) {
      resolvedBanner =
        (await fetchImageFromSourcePage(ef.source_url || disc.raw_url, [
          ef.registration_url,
          ef.official_website,
        ])) || '';
      ef.banner_url = resolvedBanner;
    }
    const existingSlugs = new Set(store.opportunities.map((o) => o.slug));
    const title = (ef.title || disc.raw_title || 'Student Opportunity').trim();
    const opp: Opportunity = {
      id: disc.opportunity_id || `opp-${crypto.randomUUID()}`,
      slug: makeUniqueSlug(title, existingSlugs),
      title,
      summary: ef.summary || `${title} — curated from ${disc.source_name}.`,
      description: ef.description || disc.raw_excerpt || title,
      category: normalizeOpportunityCategory(ef.category),
      organiser: ef.organiser || disc.source_name,
      institution: ef.institution || 'Multi-institution / Open',
      banner_url: resolvedBanner,
      source_url: ef.source_url || disc.raw_url,
      registration_url: ef.registration_url || disc.raw_url,
      official_website: ef.official_website,
      eligibility: ef.eligibility || 'Check official source eligibility criteria',
      eligible_countries: ef.eligible_countries,
      academic_level: ef.academic_level,
      eligible_courses: ef.eligible_courses,
      age_requirements: ef.age_requirements,
      benefits_coverage: ef.benefits_coverage,
      event_duration: ef.event_duration,
      qualifications: ef.qualifications || [],
      required_skills: ef.required_skills || [],
      required_documents: ef.required_documents || [],
      benefits: ef.benefits || [],
      application_instructions: ef.application_instructions || '',
      contact_info: ef.contact_info || '',
      opening_at: ef.opening_at ?? null,
      start_at: ef.start_at ?? null,
      deadline_at: ef.deadline_at ?? null,
      location: ef.location || 'Online / Remote',
      mode: ef.mode || 'Online',
      fee: ef.fee || 'Free / Not specified',
      interest_tags: (ef.interest_tags || []) as InterestTag[],
      status: 'published',
      is_sample: false,
      featured: Boolean(featured),
      is_santas_pick: Boolean(is_santas_pick),
      discovered_at: disc.discovered_at,
      verification_status: 'verified',
      evidence_urls: disc.evidence_urls,
      verification_history: [
        {
          timestamp: nowIso,
          status: 'verified',
          note: review_note || `Published from discovery source ${disc.source_name}`,
          actor: 'Moderator',
        },
      ],
      source_registry_id: disc.source_id,
      contributor_id: null,
      rejection_reason: null,
      verified_at: nowIso,
      published_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const existingIdx = store.opportunities.findIndex((o) => o.id === opp.id);
    if (existingIdx >= 0) {
      store.opportunities[existingIdx] = opp;
    } else {
      store.opportunities.unshift(opp);
    }

    disc.pipeline_status = 'published';
    disc.opportunity_id = opp.id;
    disc.review_note = review_note || 'Published to live BTC feed.';
    disc.updated_at = nowIso;

    appendAuditLog(store, {
      action: 'discovery_published',
      target_type: 'discovery',
      target_id: disc.id,
      target_label: opp.title,
      note: `Published from ${disc.source_name}`,
      actor: 'Moderator',
    });
    saveStore(store);
    return res.json({ discovery: disc, opportunity: opp });
  }
);

app.post('/api/admin/opportunities/refresh-images', requireAdmin, async (_req: Request, res: Response) => {
  const store = getStore();
  const result = await enrichMissingOpportunityImages(store, { maxPerRun: 30, save: true });
  appendAuditLog(store, {
    action: 'opportunity_images_refreshed',
    target_type: 'opportunity',
    target_id: 'batch',
    target_label: `Checked ${result.checked} sites · updated ${result.updated} images`,
    note: 'Fetched real source website images (og:image / twitter:image)',
    actor: 'Moderator',
  });
  saveStore(store);
  return res.json(result);
});

app.patch('/api/admin/seasonal', requireAdmin, (req: Request, res: Response) => {
  const parsed = seasonalConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid seasonal configuration.' });
  }
  const store = getStore();
  store.seasonal_config = {
    ...store.seasonal_config,
    ...parsed.data,
    updated_at: new Date().toISOString(),
    updated_by: 'Moderator',
  };
  appendAuditLog(store, {
    action: 'seasonal_config_updated',
    target_type: 'seasonal',
    target_id: 'december',
    target_label: store.seasonal_config.december_mode_enabled ? 'December Mode ON' : 'December Mode OFF',
    note: `Countdown: ${store.seasonal_config.show_countdown} · Santa Picks: ${store.seasonal_config.show_santas_picks}`,
    actor: 'Moderator',
  });
  saveStore(store);
  return res.json({ config: store.seasonal_config });
});

app.get('/api/admin/content', requireAdmin, (_req: Request, res: Response) => {
  const store = getStore();
  return res.json({ items: store.curated_content || [] });
});

app.post('/api/admin/content', requireAdmin, (req: Request, res: Response) => {
  const parsed = curatedContentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Check curated content fields.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }
  const store = getStore();
  const nowIso = new Date().toISOString();
  const item: CuratedContentRecord = {
    id: `cnt-${crypto.randomUUID().slice(0, 8)}`,
    kind: parsed.data.kind,
    title: parsed.data.title,
    summary: parsed.data.summary,
    url: parsed.data.url,
    tag: parsed.data.tag || 'Student Guide',
    published_date: parsed.data.published_date ?? nowIso,
    active: parsed.data.active,
    created_at: nowIso,
    updated_at: nowIso,
  };
  if (!Array.isArray(store.curated_content)) store.curated_content = [];
  store.curated_content.unshift(item);
  appendAuditLog(store, {
    action: 'curated_content_created',
    target_type: 'content',
    target_id: item.id,
    target_label: item.title,
    note: `${item.kind} · ${item.tag}`,
    actor: 'Moderator',
  });
  saveStore(store);
  return res.status(201).json({ item });
});

app.patch('/api/admin/content/:id', requireAdmin, (req: Request, res: Response) => {
  const store = getStore();
  const item = (store.curated_content || []).find((c) => c.id === req.params.id);
  if (!item) {
    return res.status(404).json({ error: 'Content item not found.' });
  }
  const parsed = curatedContentSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid content update payload.' });
  }
  Object.assign(item, parsed.data, { updated_at: new Date().toISOString() });
  saveStore(store);
  return res.json({ item });
});

app.delete('/api/admin/content/:id', requireAdmin, (req: Request, res: Response) => {
  const store = getStore();
  const list = store.curated_content || [];
  const idx = list.findIndex((c) => c.id === req.params.id);
  if (idx < 0) {
    return res.status(404).json({ error: 'Content item not found.' });
  }
  list.splice(idx, 1);
  store.curated_content = list;
  saveStore(store);
  return res.json({ ok: true });
});

// Protected Digest Preview & Dispatch Endpoints (Part 11)
function resolveAppBaseUrl(req: Request): string {
  const configured = process.env.APP_URL?.trim()?.replace(/\/+$/, '');
  if (configured && configured !== 'MY_APP_URL') {
    return configured;
  }
  const forwardedHost = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim();
  const forwardedProto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim();
  if (forwardedHost) {
    return `${forwardedProto || 'https'}://${forwardedHost}`;
  }
  const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }
  return `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
}

function hasValidCronAuthorization(req: Request): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) return false;
  const authHeader = req.headers.authorization || '';
  const expected = `Bearer ${cronSecret}`;
  const a = crypto.createHash('sha256').update(authHeader).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

app.get('/api/admin/digest/preview', requireAdmin, async (req: Request, res: Response) => {
  const store = getStore();
  const ignoreCooldown = req.query.ignoreCooldown === 'true';
  const summary = await runDigestDispatchCycle(store, resolveAppBaseUrl(req), {
    dryRun: true,
    ignoreCooldown,
  });
  return res.json(summary);
});

app.post('/api/admin/digest/send', requireAdmin, async (req: Request, res: Response) => {
  const store = getStore();
  const ignoreCooldown = Boolean(req.body?.ignoreCooldown);
  const summary = await runDigestDispatchCycle(store, resolveAppBaseUrl(req), {
    dryRun: false,
    ignoreCooldown,
  });
  appendAuditLog(store, {
    action: 'digest_dispatch_run',
    target_type: 'subscriber',
    target_id: 'digest',
    target_label: `${summary.sentCount} digest emails sent (${summary.eligibleCount} eligible)`,
    note: summary.emailServiceConfigured
      ? `Cooldown skipped: ${summary.skippedCooldown} · Empty skipped: ${summary.skippedEmpty}`
      : 'Email credentials not configured (dry/awaiting credentials)',
    actor: 'Moderator',
  });
  saveStore(store);
  return res.json(summary);
});

async function handleCronDigest(req: Request, res: Response) {
  if (hasValidCronAuthorization(req)) {
    const store = getStore();
    const summary = await runDigestDispatchCycle(store, resolveAppBaseUrl(req), {
      dryRun: false,
    });
    return res.json({ ok: true, ...summary });
  }
  return requireAdmin(req, res, async () => {
    const store = getStore();
    const summary = await runDigestDispatchCycle(store, resolveAppBaseUrl(req), {
      dryRun: false,
    });
    return res.json({ ok: true, ...summary });
  });
}

app.get('/api/cron/digest', handleCronDigest);
app.post('/api/cron/digest', handleCronDigest);

// Protected Cron endpoint (can be called by Cloud Scheduler / Vercel Cron / GitHub Actions with CRON_SECRET)
async function handleCronDiscovery(req: Request, res: Response) {
  const execute = async () => {
    try {
      const store = getStore();
      const run = await runScheduledDiscoveryCycle(store, 'cron_api');
      return res.json({ ok: true, run });
    } catch (err) {
      return res.status(409).json({
        error: err instanceof Error ? err.message : 'Discovery cycle busy.',
      });
    }
  };
  if (hasValidCronAuthorization(req)) {
    return execute();
  }
  return requireAdmin(req, res, execute);
}

app.get('/api/cron/discovery', handleCronDiscovery);
app.post('/api/cron/discovery', handleCronDiscovery);

// Student Account Registration & Login + Backend Personalisation Persistence
app.post('/api/auth/register', rateLimit(12, 10 * 60 * 1000), (req: Request, res: Response) => {
  const parsed = studentRegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid registration details.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }
  const data = parsed.data;
  const email = data.email.trim().toLowerCase();
  const store = getStore();
  if (store.users.some((u) => u.email.toLowerCase() === email)) {
    return res.status(409).json({
      error: 'An account with this email already exists. Please sign in instead.',
    });
  }

  const nowIso = new Date().toISOString();
  const instMatch = data.institution ? findInstitutionByNameOrId(data.institution) : null;
  const cleanStandard = deduplicateInterests(data.interests || []);
  const cleanCustom = deduplicateInterests(data.custom_interests || []).filter(
    (item) =>
      !ALL_STANDARD_INTERESTS.some((std) => std.toLowerCase() === item.toLowerCase()) &&
      !cleanStandard.some((std) => std.toLowerCase() === item.toLowerCase())
  );

  const account: StoredStudentUser = {
    id: `usr-${crypto.randomUUID()}`,
    full_name: data.full_name.trim(),
    email,
    password_hash: hashPassword(data.password),
    role: 'student',
    profile: createEmptyStudentAccountProfile({
      interests: cleanStandard,
      custom_interests: cleanCustom,
      institution: instMatch?.name || data.institution.trim(),
      institution_id: data.institution_id || instMatch?.id || '',
      institution_country: data.institution_country || instMatch?.country || '',
      institution_state: data.institution_state || instMatch?.state || '',
      institution_city: data.institution_city || instMatch?.city || '',
      location_country: data.location_country || data.institution_country || instMatch?.country || '',
      location_state: data.location_state || data.institution_state || instMatch?.state || '',
      location_city: data.location_city || data.institution_city || instMatch?.city || '',
      marketing_consent: Boolean(data.marketing_consent),
      onboarding_completed: Boolean(data.onboarding_completed),
      onboarding_step: data.onboarding_step || 1,
      updated_at: nowIso,
    }),
    created_at: nowIso,
    updated_at: nowIso,
  };

  store.users.push(account);
  saveStore(store);

  const token = issueStudentToken(account.id);
  return res.status(201).json({
    token,
    user: sanitizePublicStudentUser(account),
  });
});

app.post('/api/auth/login', rateLimit(20, 10 * 60 * 1000), (req: Request, res: Response) => {
  const parsed = studentLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Enter your email and password.' });
  }
  const email = parsed.data.email.trim().toLowerCase();
  const store = getStore();
  const account = store.users.find((u) => u.email.toLowerCase() === email);
  if (!account || !verifyPasswordHash(parsed.data.password, account.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  const token = issueStudentToken(account.id);
  return res.json({
    token,
    user: sanitizePublicStudentUser(account),
  });
});

app.get('/api/auth/me', requireStudentUser, (req: AuthedRequest, res: Response) => {
  return res.json({ user: sanitizePublicStudentUser(req.studentUser!) });
});

function handleStudentProfileUpdate(req: AuthedRequest, res: Response) {
  const parsed = studentProfileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Check your profile fields.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
  }
  const store = getStore();
  const user = store.users.find((u) => u.id === req.studentUser!.id);
  if (!user) {
    return res.status(404).json({ error: 'Student account not found.' });
  }

  const patch = parsed.data;
  const nowIso = new Date().toISOString();

  if (patch.full_name !== undefined) {
    user.full_name = patch.full_name.trim();
  }
  if (patch.interests !== undefined) {
    user.profile.interests = deduplicateInterests(patch.interests);
  }
  if (patch.custom_interests !== undefined) {
    const standardSet = new Set(
      [...ALL_STANDARD_INTERESTS, ...user.profile.interests].map((s) => s.toLowerCase())
    );
    user.profile.custom_interests = deduplicateInterests(patch.custom_interests).filter(
      (item) => !standardSet.has(item.toLowerCase())
    );
  }
  if (patch.institution !== undefined) {
    const matched = patch.institution ? findInstitutionByNameOrId(patch.institution) : null;
    user.profile.institution = matched?.name || patch.institution.trim();
    user.profile.institution_id = patch.institution_id ?? matched?.id ?? '';
    user.profile.institution_country =
      patch.institution_country ?? matched?.country ?? user.profile.institution_country;
    user.profile.institution_state =
      patch.institution_state ?? matched?.state ?? user.profile.institution_state;
    user.profile.institution_city =
      patch.institution_city ?? matched?.city ?? user.profile.institution_city;
  } else {
    if (patch.institution_id !== undefined) user.profile.institution_id = patch.institution_id;
    if (patch.institution_country !== undefined) {
      user.profile.institution_country = patch.institution_country;
    }
    if (patch.institution_state !== undefined) {
      user.profile.institution_state = patch.institution_state;
    }
    if (patch.institution_city !== undefined) {
      user.profile.institution_city = patch.institution_city;
    }
  }

  if (patch.location_country !== undefined) user.profile.location_country = patch.location_country;
  if (patch.location_state !== undefined) user.profile.location_state = patch.location_state;
  if (patch.location_city !== undefined) user.profile.location_city = patch.location_city;
  if (patch.course !== undefined) user.profile.course = patch.course;
  if (patch.academic_level !== undefined) user.profile.academic_level = patch.academic_level;
  if (patch.skills !== undefined) user.profile.skills = deduplicateInterests(patch.skills);
  if (patch.career_interests !== undefined) user.profile.career_interests = patch.career_interests;
  if (patch.marketing_consent !== undefined) {
    user.profile.marketing_consent = patch.marketing_consent;
  }
  if (patch.onboarding_completed !== undefined) {
    user.profile.onboarding_completed = patch.onboarding_completed;
  }
  if (patch.onboarding_step !== undefined) {
    user.profile.onboarding_step = patch.onboarding_step;
  }

  user.profile.updated_at = nowIso;
  user.updated_at = nowIso;
  saveStore(store);

  return res.json({
    ok: true,
    user: sanitizePublicStudentUser(user),
  });
}

app.patch('/api/users/me/profile', requireStudentUser, handleStudentProfileUpdate);
app.put('/api/users/me/onboarding', requireStudentUser, handleStudentProfileUpdate);

// Searchable Institution Catalog (International + Nigeria + live approved community institutions)
app.get('/api/institutions', (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  const country = typeof req.query.country === 'string' ? req.query.country : '';
  const catalogMatches = searchInstitutions(q, country);

  const store = getStore();
  const seen = new Set(INSTITUTIONS_CATALOG.map((i) => i.name.toLowerCase()));
  const extras = store.opportunities
    .filter((o) => o.status === 'published' && o.institution)
    .map((o) => o.institution.trim())
    .filter((name) => {
      const lower = name.toLowerCase();
      if (
        seen.has(lower) ||
        lower.includes('multi-institution') ||
        lower.includes('all accredited') ||
        lower.includes('open') ||
        lower.includes('& partner')
      ) {
        return false;
      }
      if (q && !lower.includes(q.trim().toLowerCase())) return false;
      seen.add(lower);
      return true;
    })
    .map((name, idx) => ({
      id: `community-inst-${idx}`,
      name,
      country: '',
      state: '',
      city: '',
      kind: 'university' as const,
    }));

  res.json({ institutions: [...catalogMatches, ...extras].slice(0, 45) });
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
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

  if (process.env.NODE_ENV !== 'test' && process.env.BTC_DISABLE_SCHEDULER !== 'true') {
    const imageStartupTimer = setTimeout(() => {
      void enrichMissingOpportunityImages(getStore(), { maxPerRun: 25, save: true }).catch((err) => {
        console.error('Startup image enrichment failed:', err instanceof Error ? err.message : err);
      });
    }, 2_500);
    if (typeof imageStartupTimer.unref === 'function') {
      imageStartupTimer.unref();
    }

    const startupTimer = setTimeout(() => {
      void runScheduledDiscoveryCycle(getStore(), 'scheduled').catch((err) => {
        console.error('Initial background discovery cycle failed:', err instanceof Error ? err.message : err);
      });
    }, 20_000);
    if (typeof startupTimer.unref === 'function') {
      startupTimer.unref();
    }

    const intervalMs = 30 * 60 * 1000;
    const timer = setInterval(() => {
      void runScheduledDiscoveryCycle(getStore(), 'scheduled').catch((err) => {
        console.error('Background discovery cycle failed:', err instanceof Error ? err.message : err);
      });
    }, intervalMs);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
  }
}

if (!IS_VERCEL && process.env.NODE_ENV !== 'test') {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default app;
