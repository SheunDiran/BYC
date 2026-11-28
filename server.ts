import { GoogleGenAI } from '@google/genai';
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
  issueAdminToken,
  makeUniqueSlug,
  saveStore,
  verifyAdminPasscode,
  verifyAdminToken,
} from './src/server/store.ts';
import type {
  InterestTag,
  Opportunity,
  OpportunityCategory,
  ParticipationMode,
  ReportRecord,
  SubmissionRecord,
} from './src/shared/types.ts';
import {
  adminOpportunityPatchSchema,
  reportSchema,
  submissionSchema,
} from './src/shared/validation.ts';

dotenv.config();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

// Simple in-memory rate limiter for public write endpoints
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

function sanitizePublicOpportunity(opp: Opportunity): Omit<Opportunity, 'rejection_reason'> {
  const { rejection_reason: _omit, ...rest } = opp;
  return rest;
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, timezone: 'Africa/Lagos (WAT, UTC+1)' });
});

function wrapPcmAsWavIfNeeded(buf: Buffer, mimeType?: string): Buffer {
  // If already a valid RIFF/WAV file, return as-is
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF') {
    return buf;
  }
  // Parse sample rate from mimeType like "audio/L16;codec=pcm;rate=24000"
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
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(buf.length, 40);
  return Buffer.concat([header, buf]);
}

// Brand voiceover audio via Gemini TTS (cached in data/brand-intro.wav)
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
      'Beyond the Classroom. Discover opportunities, explore what interests you, and take your next step beyond lectures.';

    let ttsResponse;
    try {
      ttsResponse = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: scriptText,
                speechMetadata: {
                  style: 'Warm, resonant, inspiring editorial narrator',
                },
              },
            ],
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
    } catch (firstErr) {
      console.warn('Primary TTS call failed, retrying plain speechConfig:', firstErr);
      try {
        ttsResponse = await ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [{ text: `Say warmly: ${scriptText}` }],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        });
      } catch (secondErr) {
        console.warn('Secondary TTS call failed, retrying audio modality only:', secondErr);
        ttsResponse = await ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [{ text: scriptText }],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
          },
        });
      }
    }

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

// Public GET opportunities
app.get('/api/opportunities', (req: Request, res: Response) => {
  const store = getStore();
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const mode = typeof req.query.mode === 'string' ? req.query.mode.trim() : '';
  const tag = typeof req.query.tag === 'string' ? req.query.tag.trim() : '';
  const location =
    typeof req.query.location === 'string' ? req.query.location.trim().toLowerCase() : '';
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
  if (q) {
    list = list.filter((item) => {
      const haystack = [
        item.title,
        item.summary,
        item.organiser,
        item.location,
        item.category,
        item.eligibility,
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
    // closing_soon default: published open items with nearest deadline first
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

// Public POST opportunity (validates input, publishes live immediately, and keeps private contact & audit trail for moderators)
app.post('/api/submissions', rateLimit(12, 10 * 60 * 1000), (req: Request, res: Response) => {
  const parsed = submissionSchema.safeParse(req.body);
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
  const oppId = `opp-${crypto.randomUUID()}`;
  const existingSlugs = new Set(store.opportunities.map((o) => o.slug));
  const slug = makeUniqueSlug(data.title, existingSlugs);

  const publishedOpp: Opportunity = {
    id: oppId,
    slug,
    title: data.title,
    summary: data.summary,
    description: data.description,
    category: data.category as OpportunityCategory,
    organiser: data.organiser,
    banner_url: data.banner_url || '',
    source_url: data.source_url,
    registration_url: data.registration_url,
    eligibility: data.eligibility,
    required_skills: data.required_skills,
    start_at: data.start_at ?? null,
    deadline_at: data.deadline_at ?? null,
    location: data.location,
    mode: data.mode as ParticipationMode,
    fee: data.fee,
    interest_tags: data.interest_tags as InterestTag[],
    status: 'published',
    is_sample: false,
    featured: false,
    rejection_reason: null,
    verified_at: null,
    published_at: nowIso,
    created_at: nowIso,
    updated_at: nowIso,
  };

  const submission: SubmissionRecord = {
    id: submissionId,
    submitter_contact_private: data.contact_email,
    proposed_fields: {
      title: data.title,
      category: data.category as OpportunityCategory,
      organiser: data.organiser,
      summary: data.summary,
      description: data.description,
      start_at: data.start_at ?? null,
      deadline_at: data.deadline_at ?? null,
      location: data.location,
      mode: data.mode as ParticipationMode,
      eligibility: data.eligibility,
      required_skills: data.required_skills,
      fee: data.fee,
      source_url: data.source_url,
      registration_url: data.registration_url,
      banner_url: data.banner_url || '',
      interest_tags: data.interest_tags as InterestTag[],
    },
    status: 'approved',
    review_note: 'Published via community Post form',
    reviewer: 'Community Post',
    opportunity_id: oppId,
    created_at: nowIso,
    reviewed_at: nowIso,
  };

  store.opportunities.unshift(publishedOpp);
  store.submissions.unshift(submission);
  saveStore(store);

  return res.status(201).json({
    ok: true,
    id: submissionId,
    slug,
    status: 'published',
    opportunity: sanitizePublicOpportunity(publishedOpp),
    message: 'Opportunity posted! It is now live on Beyond the Classroom.',
  });
});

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

// Admin auth status (publicly reports whether passcode is configured or needs initial claim)
app.get('/api/admin/auth-status', (_req: Request, res: Response) => {
  res.json(getAdminAuthStatus());
});

// One-time inline admin passcode claim when ADMIN_PASSCODE env is unset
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

// Admin login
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

// Protected admin overview & full records
app.get('/api/admin/overview', requireAdmin, (_req: Request, res: Response) => {
  const store = getStore();
  const counts = {
    pending: store.opportunities.filter((o) => o.status === 'pending').length,
    published: store.opportunities.filter((o) => o.status === 'published').length,
    expired: store.opportunities.filter((o) => o.status === 'expired').length,
    cancelled: store.opportunities.filter((o) => o.status === 'cancelled').length,
    rejected: store.opportunities.filter((o) => o.status === 'rejected').length,
    archived: store.opportunities.filter((o) => o.status === 'archived').length,
    openReports: store.reports.filter((r) => r.status === 'open').length,
  };

  // Detect simple duplicate candidates (matching source_url or similar title)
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
    source_registry: store.source_registry,
    duplicateFlags,
  });
});

// Protected admin create verified listing directly (Route C)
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
    banner_url: data.banner_url || '',
    source_url: data.source_url,
    registration_url: data.registration_url,
    eligibility: data.eligibility,
    required_skills: data.required_skills,
    start_at: data.start_at ?? null,
    deadline_at: data.deadline_at ?? null,
    location: data.location,
    mode: data.mode as ParticipationMode,
    fee: data.fee,
    interest_tags: data.interest_tags as InterestTag[],
    status: 'published',
    is_sample: false,
    featured: Boolean(req.body?.featured),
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

// Protected admin update/moderate opportunity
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
  if (patch.banner_url !== undefined) opp.banner_url = patch.banner_url;
  if (patch.source_url !== undefined) opp.source_url = patch.source_url;
  if (patch.registration_url !== undefined) opp.registration_url = patch.registration_url;
  if (patch.eligibility !== undefined) opp.eligibility = patch.eligibility;
  if (patch.required_skills !== undefined) opp.required_skills = patch.required_skills;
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

  // Sync linked submission record if present
  const linkedSub = store.submissions.find((s) => s.opportunity_id === opp.id);
  if (linkedSub && (opp.status === 'published' || opp.status === 'rejected')) {
    linkedSub.status = opp.status === 'published' ? 'approved' : 'rejected';
    linkedSub.review_note = opp.rejection_reason || 'Reviewed by moderator';
    linkedSub.reviewer = 'Moderator';
    linkedSub.reviewed_at = nowIso;
  }

  saveStore(store);
  return res.json({ opportunity: opp });
});

// Protected admin resolve/dismiss report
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
