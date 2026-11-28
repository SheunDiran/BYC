import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  Opportunity,
  ReportRecord,
  SourceRegistryEntry,
  SubmissionRecord,
} from '../shared/types.ts';
import {
  INITIAL_SAMPLE_OPPORTUNITIES,
  INITIAL_SOURCE_REGISTRY,
} from './seedData.ts';

interface StoreData {
  opportunities: Opportunity[];
  submissions: SubmissionRecord[];
  reports: ReportRecord[];
  source_registry: SourceRegistryEntry[];
  admin_credential_hash: string | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

// Ephemeral fallback signing key when ADMIN_SESSION_SECRET isn't provided
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() ||
  crypto.randomBytes(32).toString('hex');

function ensureStoreFile(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreData = {
      opportunities: INITIAL_SAMPLE_OPPORTUNITIES,
      submissions: [],
      reports: [],
      source_registry: INITIAL_SOURCE_REGISTRY,
      admin_credential_hash: null,
    };
    writeStoreAtomic(initial);
    return initial;
  }
  const raw = fs.readFileSync(STORE_PATH, 'utf8');
  const parsed = JSON.parse(raw) as Partial<StoreData>;
  return {
    opportunities: Array.isArray(parsed.opportunities)
      ? parsed.opportunities
      : INITIAL_SAMPLE_OPPORTUNITIES,
    submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
    reports: Array.isArray(parsed.reports) ? parsed.reports : [],
    source_registry: Array.isArray(parsed.source_registry)
      ? parsed.source_registry
      : INITIAL_SOURCE_REGISTRY,
    admin_credential_hash:
      typeof parsed.admin_credential_hash === 'string'
        ? parsed.admin_credential_hash
        : null,
  };
}

function writeStoreAtomic(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

let storeCache: StoreData | null = null;

export function getStore(): StoreData {
  if (!storeCache) {
    storeCache = ensureStoreFile();
  }
  // Auto-mark published items whose deadline has passed as expired
  const now = Date.now();
  let changed = false;
  for (const opp of storeCache.opportunities) {
    if (opp.status === 'published' && opp.deadline_at) {
      const deadlineMs = Date.parse(opp.deadline_at);
      if (!Number.isNaN(deadlineMs) && deadlineMs < now) {
        opp.status = 'expired';
        opp.updated_at = new Date(now).toISOString();
        changed = true;
      }
    }
  }
  if (changed) {
    writeStoreAtomic(storeCache);
  }
  return storeCache;
}

export function saveStore(next: StoreData): void {
  storeCache = next;
  writeStoreAtomic(next);
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 64);
  return base || 'opportunity';
}

export function makeUniqueSlug(title: string, existingSlugs: Set<string>): string {
  const base = slugify(title);
  if (!existingSlugs.has(base)) return base;
  let counter = 2;
  while (existingSlugs.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export function hashPassword(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(passcode: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function verifyAdminPasscode(passcode: string): boolean {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && envPasscode.length > 0) {
    const a = crypto.createHash('sha256').update(passcode).digest();
    const b = crypto.createHash('sha256').update(envPasscode).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const store = getStore();
  if (!store.admin_credential_hash) {
    return false;
  }
  return verifyPasswordHash(passcode, store.admin_credential_hash);
}

export function getAdminAuthStatus(): {
  envConfigured: boolean;
  needsClaim: boolean;
} {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && envPasscode.length > 0) {
    return { envConfigured: true, needsClaim: false };
  }
  const store = getStore();
  return {
    envConfigured: false,
    needsClaim: !store.admin_credential_hash,
  };
}

export function claimInitialAdminPasscode(passcode: string): boolean {
  const status = getAdminAuthStatus();
  if (!status.needsClaim) {
    return false;
  }
  const store = getStore();
  store.admin_credential_hash = hashPassword(passcode);
  saveStore(store);
  return true;
}

export function issueAdminToken(): string {
  const exp = Date.now() + 12 * 60 * 60 * 1000; // 12 hours
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp, nonce: crypto.randomBytes(8).toString('hex') })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}
