import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'crypto';
import { lookup } from 'dns/promises';
import net from 'net';
import {
  DEFAULT_OPPORTUNITY_CATEGORIES,
  INTEREST_TAGS,
  normalizeOpportunityCategory,
  type DiscoveryRunRecord,
  type InterestTag,
  type ParticipationMode,
  type RawDiscoveryRecord,
  type SourceAccessMethod,
  type SourceRegistryEntry,
  type VerificationCheckDetail,
} from '../shared/types.ts';
import { saveStore, type StoreData } from './store.ts';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  '169.254.169.254',
]);

const SCAM_KEYWORDS = [
  'send processing fee to personal account',
  'pay upfront fee to claim scholarship',
  'wire transfer registration fee',
  'guaranteed visa fee',
  'whatsapp agent for payment',
  'pay into opay account',
  'pay into palmpay',
];

function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return -1;
  }
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

function inCidr4(ipInt: number, baseIp: string, maskBits: number): boolean {
  const baseInt = ipv4ToInt(baseIp);
  if (ipInt < 0 || baseInt < 0) return false;
  const mask = maskBits === 0 ? 0 : (~((1 << (32 - maskBits)) - 1)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  if (!ip) return true;

  // Handle IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1
  if (ip.startsWith('::ffff:')) {
    const v4Part = ip.slice('::ffff:'.length);
    if (net.isIPv4(v4Part)) {
      return isPrivateOrReservedIp(v4Part);
    }
  }

  if (net.isIPv4(ip)) {
    const num = ipv4ToInt(ip);
    if (num < 0) return true;
    return (
      inCidr4(num, '0.0.0.0', 8) ||
      inCidr4(num, '10.0.0.0', 8) ||
      inCidr4(num, '100.64.0.0', 10) ||
      inCidr4(num, '127.0.0.0', 8) ||
      inCidr4(num, '169.254.0.0', 16) ||
      inCidr4(num, '172.16.0.0', 12) ||
      inCidr4(num, '192.0.0.0', 24) ||
      inCidr4(num, '192.0.2.0', 24) ||
      inCidr4(num, '192.168.0.0', 16) ||
      inCidr4(num, '198.18.0.0', 15) ||
      inCidr4(num, '198.51.100.0', 24) ||
      inCidr4(num, '203.0.113.0', 24) ||
      inCidr4(num, '224.0.0.0', 4) ||
      inCidr4(num, '240.0.0.0', 4)
    );
  }

  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fe80:') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true;
    }
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // Unique local address fc00::/7
    if (ip.startsWith('ff')) return true; // Multicast
    return false;
  }

  return true;
}

export async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Malformed URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are permitted.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('Credentials in URLs are not allowed.');
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost') ||
    host.endsWith('.arpa')
  ) {
    throw new Error('Blocked internal or reserved hostname.');
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error('Blocked private or loopback IP address.');
    }
    return parsed;
  }

  const records = await lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error(`DNS lookup returned no addresses for ${host}.`);
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error(`Hostname ${host} resolved to private/reserved IP address.`);
    }
  }

  return parsed;
}

export async function safeFetchPublicUrl(
  rawUrl: string,
  options?: { method?: 'GET' | 'HEAD'; timeoutMs?: number; maxBytes?: number }
): Promise<{
  ok: boolean;
  status: number;
  finalUrl: string;
  contentType: string;
  body: string;
  error?: string;
}> {
  let currentUrl = rawUrl.trim();
  const maxRedirects = 3;
  const timeoutMs = options?.timeoutMs ?? 9000;
  const maxBytes = options?.maxBytes ?? 1_200_000;
  const method = options?.method ?? 'GET';

  try {
    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      const safeParsed = await assertSafePublicUrl(currentUrl);
      const response = await fetch(safeParsed.toString(), {
        method,
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          'User-Agent': 'BeyondTheClassroomBot/1.0 (+https://beyondtheclassroom.app)',
          Accept: 'application/rss+xml, application/atom+xml, application/json, text/html, application/xml, text/plain;q=0.8',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || hop === maxRedirects) {
          return {
            ok: false,
            status: response.status,
            finalUrl: safeParsed.toString(),
            contentType: response.headers.get('content-type') || '',
            body: '',
            error: 'Redirect limit exceeded or missing redirect location.',
          };
        }
        currentUrl = new URL(location, safeParsed).toString();
        continue;
      }

      const contentType = response.headers.get('content-type') || '';
      if (method === 'HEAD') {
        return {
          ok: response.ok,
          status: response.status,
          finalUrl: safeParsed.toString(),
          contentType,
          body: '',
        };
      }

      const reader = response.body?.getReader();
      let body = '';
      if (reader) {
        const decoder = new TextDecoder('utf-8', { fatal: false });
        let bytesRead = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            bytesRead += value.byteLength;
            body += decoder.decode(value, { stream: true });
            if (bytesRead >= maxBytes) {
              await reader.cancel().catch(() => {});
              break;
            }
          }
        }
        body += decoder.decode();
      } else {
        body = (await response.text()).slice(0, maxBytes);
      }

      return {
        ok: response.ok,
        status: response.status,
        finalUrl: safeParsed.toString(),
        contentType,
        body,
        error: response.ok ? undefined : `HTTP ${response.status}`,
      };
    }

    return {
      ok: false,
      status: 0,
      finalUrl: currentUrl,
      contentType: '',
      body: '',
      error: 'Too many redirects.',
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      finalUrl: currentUrl,
      contentType: '',
      body: '',
      error: err instanceof Error ? err.message : 'Network fetch error',
    };
  }
}

export function canonicalizeUrl(raw: string): string {
  try {
    const parsed = new URL(raw.trim());
    const params = new URLSearchParams(parsed.search);
    for (const key of Array.from(params.keys())) {
      if (key.toLowerCase().startsWith('utm_') || key.toLowerCase() === 'ref' || key.toLowerCase() === 'fbclid') {
        params.delete(key);
      }
    }
    const qs = params.toString();
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    const path = parsed.pathname.replace(/\/+$/, '').toLowerCase();
    return `${host}${path}${qs ? `?${qs}` : ''}`;
  } catch {
    return raw.trim().toLowerCase();
  }
}

function stripTagsAndEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractXmlTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = block.match(re);
  return match ? stripTagsAndEntities(match[1]) : '';
}

export interface ParsedSourceItem {
  title: string;
  url: string;
  excerpt: string;
  publishedAt: string | null;
}

export function parseFeedOrHtmlLinks(
  body: string,
  baseUrl: string,
  contentType: string,
  accessMethod: SourceAccessMethod
): ParsedSourceItem[] {
  const items: ParsedSourceItem[] = [];
  const seenUrls = new Set<string>();
  const ctLower = contentType.toLowerCase();

  // JSON Feed
  if (accessMethod === 'json_feed' || ctLower.includes('application/json') || ctLower.includes('application/feed+json')) {
    try {
      const json = JSON.parse(body) as {
        items?: Array<{
          title?: string;
          url?: string;
          external_url?: string;
          summary?: string;
          content_text?: string;
          date_published?: string;
        }>;
      };
      if (Array.isArray(json.items)) {
        for (const item of json.items.slice(0, 25)) {
          const link = item.url || item.external_url;
          if (!link || !item.title) continue;
          try {
            const abs = new URL(link, baseUrl).toString();
            const canon = canonicalizeUrl(abs);
            if (seenUrls.has(canon)) continue;
            seenUrls.add(canon);
            items.push({
              title: stripTagsAndEntities(item.title).slice(0, 180),
              url: abs,
              excerpt: stripTagsAndEntities(item.summary || item.content_text || '').slice(0, 1200),
              publishedAt: item.date_published || null,
            });
          } catch {
            // Skip invalid item link
          }
        }
        return items;
      }
    } catch {
      // Fallback below
    }
  }

  // RSS 2.0 <item> or Atom <entry>
  const rssMatches = body.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  if (rssMatches.length > 0 || accessMethod === 'rss') {
    for (const block of rssMatches.slice(0, 25)) {
      const title = extractXmlTag(block, 'title');
      let link = extractXmlTag(block, 'link');
      if (!link) {
        const hrefMatch = block.match(/<link[^>]+href=["']([^"']+)["']/i);
        if (hrefMatch) link = hrefMatch[1];
      }
      if (!link) {
        const guid = extractXmlTag(block, 'guid');
        if (guid.startsWith('http')) link = guid;
      }
      const desc =
        extractXmlTag(block, 'content:encoded') ||
        extractXmlTag(block, 'description') ||
        extractXmlTag(block, 'summary');
      const pubDate = extractXmlTag(block, 'pubDate') || extractXmlTag(block, 'dc:date');

      if (!title || !link) continue;
      try {
        const abs = new URL(link, baseUrl).toString();
        const canon = canonicalizeUrl(abs);
        if (seenUrls.has(canon)) continue;
        seenUrls.add(canon);
        items.push({
          title: title.slice(0, 180),
          url: abs,
          excerpt: desc.slice(0, 1500),
          publishedAt: pubDate && !Number.isNaN(Date.parse(pubDate)) ? new Date(pubDate).toISOString() : null,
        });
      } catch {
        // Ignore invalid URL
      }
    }
    if (items.length > 0) return items;
  }

  const atomMatches = body.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  if (atomMatches.length > 0 || accessMethod === 'atom') {
    for (const block of atomMatches.slice(0, 25)) {
      const title = extractXmlTag(block, 'title');
      const linkMatch =
        block.match(/<link[^>]+rel=["']alternate["'][^>]+href=["']([^"']+)["']/i) ||
        block.match(/<link[^>]+href=["']([^"']+)["']/i);
      const link = linkMatch ? linkMatch[1] : '';
      const desc = extractXmlTag(block, 'summary') || extractXmlTag(block, 'content');
      const updated = extractXmlTag(block, 'published') || extractXmlTag(block, 'updated');
      if (!title || !link) continue;
      try {
        const abs = new URL(link, baseUrl).toString();
        const canon = canonicalizeUrl(abs);
        if (seenUrls.has(canon)) continue;
        seenUrls.add(canon);
        items.push({
          title: title.slice(0, 180),
          url: abs,
          excerpt: desc.slice(0, 1500),
          publishedAt: updated && !Number.isNaN(Date.parse(updated)) ? new Date(updated).toISOString() : null,
        });
      } catch {
        // Ignore invalid URL
      }
    }
    if (items.length > 0) return items;
  }

  // Public HTML anchor scan (looks for relevant opportunity links)
  const relevantKeywords = /(scholarship|grant|fellowship|internship|hackathon|competition|conference|workshop|bootcamp|volunteer|leadership|graduate|entrepreneur|training|exchange|research|award|summit|bursary|apply)/i;
  const anchorRegex = /<a\s+[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = anchorRegex.exec(body)) !== null && items.length < 20) {
    const href = match[1].trim();
    const anchorText = stripTagsAndEntities(match[2]);
    if (anchorText.length < 18 || anchorText.length > 180) continue;
    if (!relevantKeywords.test(anchorText) && !relevantKeywords.test(href)) continue;
    try {
      const abs = new URL(href, baseUrl).toString();
      if (!abs.startsWith('http://') && !abs.startsWith('https://')) continue;
      const canon = canonicalizeUrl(abs);
      if (seenUrls.has(canon) || canon === canonicalizeUrl(baseUrl)) continue;
      seenUrls.add(canon);
      items.push({
        title: anchorText,
        url: abs,
        excerpt: `${anchorText} — discovered on public page ${baseUrl}`,
        publishedAt: null,
      });
    } catch {
      // Skip invalid href
    }
  }

  return items;
}

const TOKEN_STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'this',
  'that',
  'into',
  'your',
  'students',
  'student',
  'programme',
  'program',
  'applications',
  'application',
  '2025',
  '2026',
  '2027',
  'open',
  'now',
]);

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !TOKEN_STOPWORDS.has(t))
  );
}

export function titleTokenSimilarity(a: string, b: string): number {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return union > 0 ? intersection / union : 0;
}

export function findMultiFactorDuplicates(
  candidate: {
    title: string;
    organiser?: string;
    raw_url?: string;
    registration_url?: string;
  },
  store: StoreData,
  excludeDiscoveryId?: string
): RawDiscoveryRecord['duplicate_matches'] {
  const matches: RawDiscoveryRecord['duplicate_matches'] = [];
  const candUrls = new Set(
    [candidate.raw_url, candidate.registration_url]
      .filter((u): u is string => Boolean(u && u.trim()))
      .map((u) => canonicalizeUrl(u))
  );
  const candTitle = candidate.title.trim();

  for (const opp of store.opportunities) {
    if (opp.status === 'archived') continue;
    const oppUrls = [opp.source_url, opp.registration_url, opp.official_website]
      .filter((u): u is string => Boolean(u))
      .map((u) => canonicalizeUrl(u));
    const urlExact = oppUrls.some((u) => candUrls.has(u));
    const sim = titleTokenSimilarity(candTitle, opp.title);
    const sameOrg =
      Boolean(candidate.organiser && opp.organiser) &&
      titleTokenSimilarity(candidate.organiser || '', opp.organiser) >= 0.6;

    if (urlExact || sim >= 0.72 || (sim >= 0.52 && sameOrg)) {
      matches.push({
        id: opp.id,
        kind: 'opportunity',
        title: opp.title,
        score: urlExact ? 1 : Number(sim.toFixed(2)),
      });
    }
  }

  for (const sub of store.submissions) {
    if (sub.status === 'rejected' || sub.status === 'published') continue;
    const pf = sub.proposed_fields;
    const subUrls = [pf.source_url, pf.registration_url]
      .filter(Boolean)
      .map((u) => canonicalizeUrl(u));
    const urlExact = subUrls.some((u) => candUrls.has(u));
    const sim = titleTokenSimilarity(candTitle, pf.title);
    if (urlExact || sim >= 0.75) {
      matches.push({
        id: sub.id,
        kind: 'submission',
        title: pf.title,
        score: urlExact ? 1 : Number(sim.toFixed(2)),
      });
    }
  }

  for (const raw of store.raw_discoveries) {
    if (raw.id === excludeDiscoveryId || raw.pipeline_status === 'rejected') continue;
    const urlExact =
      candUrls.has(canonicalizeUrl(raw.raw_url)) ||
      (raw.canonical_url && candUrls.has(raw.canonical_url));
    const sim = titleTokenSimilarity(candTitle, raw.extracted_fields.title || raw.raw_title);
    if (urlExact || sim >= 0.78) {
      matches.push({
        id: raw.id,
        kind: 'discovery',
        title: raw.extracted_fields.title || raw.raw_title,
        score: urlExact ? 1 : Number(sim.toFixed(2)),
      });
    }
  }

  return matches
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

function heuristicExtract(
  rawText: string,
  sourceUrl: string,
  sourceName: string,
  defaultCategory?: string
): {
  mode: 'heuristic-fallback';
  extracted: RawDiscoveryRecord['extracted_fields'];
} {
  const cleanText = stripTagsAndEntities(rawText);
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => stripTagsAndEntities(l))
    .filter(Boolean);
  const firstLine = (lines[0] || sourceName).slice(0, 130);
  const lower = cleanText.toLowerCase();

  let category = defaultCategory ? normalizeOpportunityCategory(defaultCategory) : 'Other Opportunities';
  if (lower.includes('scholarship') || lower.includes('bursary')) category = 'Scholarships';
  else if (lower.includes('grant')) category = 'Grants';
  else if (lower.includes('fellowship')) category = 'Fellowships';
  else if (lower.includes('internship') || lower.includes('siwes')) category = 'Internships';
  else if (lower.includes('graduate trainee') || lower.includes('graduate programme')) {
    category = 'Graduate Trainee Programmes';
  } else if (lower.includes('hackathon')) category = 'Hackathons';
  else if (lower.includes('competition') || lower.includes('challenge')) category = 'Competitions';
  else if (lower.includes('conference') || lower.includes('summit')) category = 'Conferences';
  else if (lower.includes('bootcamp')) category = 'Bootcamps';
  else if (lower.includes('workshop')) category = 'Workshops';
  else if (lower.includes('training programme') || lower.includes('training')) {
    category = 'Training Programmes';
  } else if (lower.includes('volunteer')) category = 'Volunteering';
  else if (lower.includes('leadership')) category = 'Leadership Programmes';
  else if (lower.includes('entrepreneur')) category = 'Entrepreneurship Programmes';
  else if (lower.includes('exchange')) category = 'Exchange Programmes';
  else if (lower.includes('research')) category = 'Research Opportunities';
  else if (lower.includes('student event') || lower.includes('meetup')) category = 'Student Events';

  let mode: ParticipationMode = 'Online';
  if (lower.includes('hybrid')) mode = 'Hybrid';
  else if (
    lower.includes('campus') ||
    lower.includes('auditorium') ||
    lower.includes('in-person') ||
    lower.includes('in person')
  ) {
    mode = 'Physical';
  }

  // Try to parse an explicit ISO or recognizable date if stated cleanly
  let deadlineAt: string | null = null;
  const isoMatch = cleanText.match(/\b(202[5-9]-\d{2}-\d{2})\b/);
  if (isoMatch) {
    const parsedMs = Date.parse(`${isoMatch[1]}T23:59:00+01:00`);
    if (!Number.isNaN(parsedMs)) deadlineAt = new Date(parsedMs).toISOString();
  } else {
    const monthMatch = cleanText.match(
      /(?:deadline|closes?|due|before|by)[:\s-]*(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+202[5-9]|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+202[5-9])/i
    );
    if (monthMatch) {
      const parsedMs = Date.parse(monthMatch[1]);
      if (!Number.isNaN(parsedMs)) deadlineAt = new Date(parsedMs).toISOString();
    }
  }

  const tags: InterestTag[] = [];
  if (/(tech|software|code|ai|data|hack|cloud)/i.test(lower)) tags.push('Technology');
  if (/(business|finance|startup|entrepreneur|market)/i.test(lower)) tags.push('Business');
  if (/(design|ui|ux|product)/i.test(lower)) tags.push('Design');
  if (/(research|lab|journal|fellow|academic)/i.test(lower)) tags.push('Research');
  if (/(leader|fellow|youth|civic|sdg)/i.test(lower)) tags.push('Leadership');
  if (/(volunteer|community|impact)/i.test(lower)) tags.push('Community Development');
  if (/(engineer|stem|hardware)/i.test(lower)) tags.push('Engineering');

  const missing: string[] = [];
  if (!deadlineAt) missing.push('deadline_at');
  if (!sourceUrl) missing.push('source_url');

  const summary = cleanText.slice(0, 230) || `${firstLine} — discovered via ${sourceName}.`;
  let officialWebsite = '';
  try {
    officialWebsite = new URL(sourceUrl).origin;
  } catch {
    officialWebsite = '';
  }

  return {
    mode: 'heuristic-fallback',
    extracted: {
      title: firstLine,
      category,
      organiser: sourceName,
      institution: 'Multi-institution / Open',
      summary,
      description: cleanText.slice(0, 2500),
      source_url: sourceUrl,
      registration_url: sourceUrl,
      official_website: officialWebsite,
      location: mode === 'Online' ? 'Online / Remote' : 'Verify location from source',
      mode,
      eligibility: 'Check official source eligibility criteria',
      fee: lower.includes('free') ? 'Free' : '',
      deadline_at: deadlineAt,
      interest_tags: tags.slice(0, 4),
      missing_fields: missing,
    },
  };
}

export async function extractOpportunityWithAIOrHeuristic(
  rawText: string,
  sourceUrl: string,
  sourceName: string,
  defaultCategory?: string
): Promise<{
  mode: 'gemini-structured' | 'heuristic-fallback';
  extracted: RawDiscoveryRecord['extracted_fields'];
}> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return heuristicExtract(rawText, sourceUrl, sourceName, defaultCategory);
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = [
      'Extract structured student opportunity details from the source announcement below.',
      'CRITICAL ANTI-HALLUCINATION RULES:',
      '1. NEVER invent deadlines, stipend amounts, locations, eligible countries, or requirements not clearly written in the text.',
      '2. Leave unknown strings empty "" and unknown dates empty "". List missing field names in missing_fields.',
      `3. category MUST be one of: ${DEFAULT_OPPORTUNITY_CATEGORIES.join(', ')}.`,
      '4. mode MUST be one of: Physical, Online, Hybrid.',
      `5. interest_tags MUST come only from: ${INTEREST_TAGS.join(', ')}.`,
      '',
      `SOURCE NAME: ${sourceName}`,
      `SOURCE URL: ${sourceUrl}`,
      `CONTENT:\n${rawText.slice(0, 5000)}`,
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
            summary: { type: Type.STRING },
            description: { type: Type.STRING },
            official_website: { type: Type.STRING },
            registration_url: { type: Type.STRING },
            location: { type: Type.STRING },
            mode: { type: Type.STRING },
            eligibility: { type: Type.STRING },
            eligible_countries: { type: Type.ARRAY, items: { type: Type.STRING } },
            academic_level: { type: Type.STRING },
            eligible_courses: { type: Type.ARRAY, items: { type: Type.STRING } },
            age_requirements: { type: Type.STRING },
            benefits_coverage: { type: Type.STRING },
            fee: { type: Type.STRING },
            deadline_iso: { type: Type.STRING },
            event_duration: { type: Type.STRING },
            required_documents: { type: Type.ARRAY, items: { type: Type.STRING } },
            application_instructions: { type: Type.STRING },
            interest_tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            missing_fields: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim()) as Record<string, unknown>;
    const heuristic = heuristicExtract(rawText, sourceUrl, sourceName, defaultCategory).extracted;

    const rawMode = String(parsed.mode || '');
    const mode: ParticipationMode =
      rawMode === 'Physical' || rawMode === 'Online' || rawMode === 'Hybrid'
        ? rawMode
        : (heuristic.mode || 'Online');

    const deadlineStr = typeof parsed.deadline_iso === 'string' ? parsed.deadline_iso.trim() : '';
    const validDeadline =
      deadlineStr && !Number.isNaN(Date.parse(deadlineStr))
        ? new Date(deadlineStr).toISOString()
        : heuristic.deadline_at ?? null;

    const validTags = Array.isArray(parsed.interest_tags)
      ? (parsed.interest_tags.filter((t) =>
          INTEREST_TAGS.includes(t as InterestTag)
        ) as InterestTag[])
      : (heuristic.interest_tags || []);

    return {
      mode: 'gemini-structured',
      extracted: {
        title: String(parsed.title || heuristic.title || sourceName).slice(0, 140),
        category: normalizeOpportunityCategory(parsed.category || heuristic.category),
        organiser: String(parsed.organiser || heuristic.organiser || sourceName).slice(0, 120),
        institution: String(parsed.institution || 'Multi-institution / Open').slice(0, 120),
        summary: String(parsed.summary || heuristic.summary || '').slice(0, 260),
        description: String(parsed.description || heuristic.description || '').slice(0, 3500),
        source_url: sourceUrl,
        registration_url:
          typeof parsed.registration_url === 'string' && parsed.registration_url.startsWith('http')
            ? parsed.registration_url
            : sourceUrl,
        official_website:
          typeof parsed.official_website === 'string' && parsed.official_website.startsWith('http')
            ? parsed.official_website
            : heuristic.official_website,
        location: String(parsed.location || heuristic.location || 'Online / Remote').slice(0, 140),
        mode,
        eligibility: String(parsed.eligibility || heuristic.eligibility || 'Open to eligible students').slice(0, 240),
        eligible_countries: Array.isArray(parsed.eligible_countries)
          ? parsed.eligible_countries.map((x) => String(x)).filter(Boolean).slice(0, 15)
          : undefined,
        academic_level: typeof parsed.academic_level === 'string' ? parsed.academic_level : undefined,
        eligible_courses: Array.isArray(parsed.eligible_courses)
          ? parsed.eligible_courses.map((x) => String(x)).filter(Boolean).slice(0, 15)
          : undefined,
        age_requirements: typeof parsed.age_requirements === 'string' ? parsed.age_requirements : undefined,
        benefits_coverage: typeof parsed.benefits_coverage === 'string' ? parsed.benefits_coverage : undefined,
        fee: String(parsed.fee || heuristic.fee || '').slice(0, 80),
        deadline_at: validDeadline,
        event_duration: typeof parsed.event_duration === 'string' ? parsed.event_duration : undefined,
        required_documents: Array.isArray(parsed.required_documents)
          ? parsed.required_documents.map((x) => String(x)).filter(Boolean).slice(0, 12)
          : undefined,
        application_instructions:
          typeof parsed.application_instructions === 'string' ? parsed.application_instructions : undefined,
        interest_tags: validTags,
        missing_fields: Array.isArray(parsed.missing_fields)
          ? parsed.missing_fields.map((x) => String(x)).filter(Boolean)
          : heuristic.missing_fields,
      },
    };
  } catch {
    return heuristicExtract(rawText, sourceUrl, sourceName, defaultCategory);
  }
}

export async function runVerificationChecks(
  candidate: {
    title: string;
    organiser?: string;
    raw_url: string;
    registration_url?: string;
    summary?: string;
    description?: string;
    deadline_at?: string | null;
    fee?: string;
    raw_text?: string;
  },
  store: StoreData,
  opts?: { checkNetwork?: boolean; excludeDiscoveryId?: string }
): Promise<{
  checks: VerificationCheckDetail[];
  confidenceScore: number;
  recommendedStatus: 'under_review' | 'verified' | 'expired';
  duplicates: RawDiscoveryRecord['duplicate_matches'];
}> {
  const checks: VerificationCheckDetail[] = [];
  let score = 50;

  // 1. Source URL security & format check
  let urlSafe = false;
  try {
    await assertSafePublicUrl(candidate.raw_url);
    urlSafe = true;
    score += 10;
    checks.push({
      check: 'url_ssrf_safety',
      passed: true,
      severity: 'info',
      detail: 'Source URL points to a public non-reserved host.',
    });
  } catch (err) {
    checks.push({
      check: 'url_ssrf_safety',
      passed: false,
      severity: 'error',
      detail: err instanceof Error ? err.message : 'Invalid or unsafe source URL.',
    });
    score -= 30;
  }

  // 2. Network reachability check (optional / live check)
  if (urlSafe && opts?.checkNetwork !== false) {
    const probe = await safeFetchPublicUrl(candidate.raw_url, { method: 'HEAD', timeoutMs: 6000 });
    const passed = probe.ok || (probe.status >= 200 && probe.status < 405);
    checks.push({
      check: 'link_reachability',
      passed,
      severity: passed ? 'info' : 'warning',
      detail: passed
        ? `Source responded cleanly (HTTP ${probe.status}).`
        : `Reachability check returned ${probe.error || `HTTP ${probe.status}`}.`,
    });
    score += passed ? 15 : -10;
  }

  // 3. Deadline sanity check
  let expired = false;
  if (candidate.deadline_at) {
    const ms = Date.parse(candidate.deadline_at);
    if (Number.isNaN(ms)) {
      checks.push({
        check: 'deadline_validity',
        passed: false,
        severity: 'warning',
        detail: 'Deadline format could not be parsed cleanly.',
      });
    } else if (ms < Date.now()) {
      expired = true;
      checks.push({
        check: 'deadline_validity',
        passed: false,
        severity: 'warning',
        detail: 'Stated application deadline has already passed.',
      });
      score -= 20;
    } else {
      checks.push({
        check: 'deadline_validity',
        passed: true,
        severity: 'info',
        detail: 'Application deadline is in the future.',
      });
      score += 15;
    }
  } else {
    checks.push({
      check: 'deadline_validity',
      passed: true,
      severity: 'info',
      detail: 'Deadline not explicitly stated; verify before publishing.',
    });
  }

  // 4. Scam / suspicious fee pattern check
  const combinedLower = `${candidate.title} ${candidate.summary || ''} ${candidate.description || ''} ${candidate.raw_text || ''} ${candidate.fee || ''}`.toLowerCase();
  const scamHit = SCAM_KEYWORDS.find((kw) => combinedLower.includes(kw));
  if (scamHit) {
    checks.push({
      check: 'scam_heuristic',
      passed: false,
      severity: 'error',
      detail: `Suspicious payment phrase detected ("${scamHit}"). Manual review required.`,
    });
    score -= 40;
  } else {
    checks.push({
      check: 'scam_heuristic',
      passed: true,
      severity: 'info',
      detail: 'No suspicious payment-trap phrases detected.',
    });
    score += 10;
  }

  // 5. Duplicate check
  const duplicates = findMultiFactorDuplicates(candidate, store, opts?.excludeDiscoveryId);
  if (duplicates.length > 0) {
    checks.push({
      check: 'duplicate_check',
      passed: false,
      severity: 'warning',
      detail: `Possible match (${Math.round(duplicates[0].score * 100)}%) with existing ${duplicates[0].kind}: "${duplicates[0].title}".`,
    });
    score -= 15;
  } else {
    checks.push({
      check: 'duplicate_check',
      passed: true,
      severity: 'info',
      detail: 'No duplicate match found in catalog or moderation queue.',
    });
    score += 10;
  }

  const clampedScore = Math.max(0, Math.min(100, score));
  const recommendedStatus: 'under_review' | 'verified' | 'expired' = expired
    ? 'expired'
    : clampedScore >= 85 && !scamHit && duplicates.length === 0
      ? 'verified'
      : 'under_review';

  return {
    checks,
    confidenceScore: clampedScore,
    recommendedStatus,
    duplicates,
  };
}

let isCycleRunning = false;

export async function inspectSingleSource(
  source: SourceRegistryEntry,
  store: StoreData
): Promise<{
  newDiscoveries: number;
  duplicatesSkipped: number;
  error?: string;
}> {
  const nowIso = new Date().toISOString();
  source.last_checked_at = nowIso;

  if (source.access_method === 'manual_submission') {
    source.status = 'restricted';
    source.last_error = 'Restricted social/messaging source — use manual submission inbox instead of scraping.';
    return { newDiscoveries: 0, duplicatesSkipped: 0 };
  }

  const resp = await safeFetchPublicUrl(source.url, { method: 'GET', timeoutMs: 9000 });
  if (!resp.ok || !resp.body) {
    source.status = 'error';
    source.last_error = resp.error || `HTTP ${resp.status}`;
    return {
      newDiscoveries: 0,
      duplicatesSkipped: 0,
      error: `${source.name}: ${source.last_error}`,
    };
  }

  const parsedItems = parseFeedOrHtmlLinks(
    resp.body,
    resp.finalUrl,
    resp.contentType,
    source.access_method
  );

  source.status = 'active';
  source.last_success_at = nowIso;
  source.last_error = null;

  let newDiscoveries = 0;
  let duplicatesSkipped = 0;

  for (const item of parsedItems.slice(0, 8)) {
    const canon = canonicalizeUrl(item.url);
    const alreadyExists =
      store.raw_discoveries.some((r) => r.canonical_url === canon) ||
      store.opportunities.some(
        (o) =>
          canonicalizeUrl(o.source_url) === canon || canonicalizeUrl(o.registration_url) === canon
      );

    if (alreadyExists) {
      duplicatesSkipped += 1;
      continue;
    }

    const rawText = `${item.title}\n${item.excerpt}\nSource: ${item.url}`;
    const extraction = await extractOpportunityWithAIOrHeuristic(
      rawText,
      item.url,
      source.organisation || source.name
    );

    const verification = await runVerificationChecks(
      {
        title: extraction.extracted.title || item.title,
        organiser: extraction.extracted.organiser || source.organisation,
        raw_url: item.url,
        registration_url: extraction.extracted.registration_url || item.url,
        summary: extraction.extracted.summary,
        description: extraction.extracted.description,
        deadline_at: extraction.extracted.deadline_at ?? null,
        fee: extraction.extracted.fee,
        raw_text: rawText,
      },
      store,
      { checkNetwork: false }
    );

    if (verification.duplicates.some((d) => d.score >= 0.92)) {
      duplicatesSkipped += 1;
      continue;
    }

    const record: RawDiscoveryRecord = {
      id: `disc-${crypto.randomUUID().slice(0, 10)}`,
      source_id: source.id,
      source_name: source.name,
      raw_url: item.url,
      canonical_url: canon,
      raw_title: item.title,
      raw_excerpt: item.excerpt.slice(0, 1000),
      discovered_at: nowIso,
      pipeline_status: verification.recommendedStatus,
      extractor_mode: extraction.mode,
      extracted_fields: extraction.extracted,
      verification_checks: verification.checks,
      duplicate_matches: verification.duplicates,
      evidence_urls: [item.url, source.url],
      confidence_score: verification.confidenceScore,
      review_note:
        source.reliability === 'high' && verification.recommendedStatus === 'verified'
          ? 'High-reliability source checks passed; ready for moderator publish.'
          : 'Awaiting human moderator review.',
      opportunity_id: null,
      updated_at: nowIso,
    };

    store.raw_discoveries.unshift(record);
    newDiscoveries += 1;
  }

  // Cap stored discovery queue to keep store.json tidy
  if (store.raw_discoveries.length > 250) {
    store.raw_discoveries = store.raw_discoveries.slice(0, 250);
  }

  return { newDiscoveries, duplicatesSkipped };
}

export async function runScheduledDiscoveryCycle(
  store: StoreData,
  trigger: 'scheduled' | 'manual_admin' | 'cron_api',
  opts?: { sourceId?: string; forceAll?: boolean }
): Promise<DiscoveryRunRecord> {
  if (isCycleRunning) {
    throw new Error('A discovery cycle is already in progress.');
  }

  isCycleRunning = true;
  const startedAt = new Date().toISOString();
  const errors: string[] = [];
  let sourcesChecked = 0;
  let newDiscoveries = 0;
  let duplicatesSkipped = 0;
  let expiredMarked = 0;

  try {
    const nowMs = Date.now();

    // 1. Mark published opportunities past deadline as expired
    for (const opp of store.opportunities) {
      if (opp.status === 'published' && opp.deadline_at) {
        const deadlineMs = Date.parse(opp.deadline_at);
        if (!Number.isNaN(deadlineMs) && deadlineMs < nowMs) {
          opp.status = 'expired';
          opp.verification_status = 'expired';
          opp.updated_at = startedAt;
          expiredMarked += 1;
        }
      }
    }

    // 2. Determine due sources
    const targets = store.source_registry.filter((src) => {
      if (opts?.sourceId) return src.id === opts.sourceId;
      if (!src.active || src.access_method === 'manual_submission') return false;
      if (opts?.forceAll || trigger === 'manual_admin') return true;
      if (!src.last_checked_at) return true;
      const elapsedHours = (nowMs - Date.parse(src.last_checked_at)) / 3_600_000;
      return Number.isNaN(elapsedHours) || elapsedHours >= (src.frequency_hours || 24);
    });

    for (const src of targets) {
      sourcesChecked += 1;
      const result = await inspectSingleSource(src, store);
      newDiscoveries += result.newDiscoveries;
      duplicatesSkipped += result.duplicatesSkipped;
      if (result.error) errors.push(result.error);
    }

    // 3. Re-verify up to 3 oldest published non-sample links on full cycles
    if (!opts?.sourceId) {
      const linkCandidates = store.opportunities
        .filter((o) => o.status === 'published' && !o.is_sample && Boolean(o.source_url))
        .slice(0, 3);
      for (const opp of linkCandidates) {
        const probe = await safeFetchPublicUrl(opp.source_url, { method: 'HEAD', timeoutMs: 5000 });
        if (!probe.ok && probe.status === 404) {
          opp.verification_status = 'under_review';
          opp.verification_history = [
            ...(opp.verification_history || []).slice(-9),
            {
              timestamp: startedAt,
              status: 'under_review',
              note: 'Scheduled monitor detected HTTP 404 on source link.',
              actor: 'DiscoveryMonitor',
            },
          ];
          opp.updated_at = startedAt;
        }
      }
    }

    const verifiedQueued = store.raw_discoveries.filter(
      (r) => r.pipeline_status === 'verified' || r.pipeline_status === 'under_review'
    ).length;

    const runRecord: DiscoveryRunRecord = {
      id: `run-${crypto.randomUUID().slice(0, 8)}`,
      trigger,
      started_at: startedAt,
      completed_at: new Date().toISOString(),
      sources_checked: sourcesChecked,
      new_discoveries: newDiscoveries,
      duplicates_skipped: duplicatesSkipped,
      verified_queued: verifiedQueued,
      expired_marked: expiredMarked,
      errors: errors.slice(0, 15),
    };

    if (!Array.isArray(store.discovery_runs)) {
      store.discovery_runs = [];
    }
    store.discovery_runs.unshift(runRecord);
    if (store.discovery_runs.length > 50) {
      store.discovery_runs = store.discovery_runs.slice(0, 50);
    }

    saveStore(store);
    return runRecord;
  } finally {
    isCycleRunning = false;
  }
}
