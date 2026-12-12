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
  type Opportunity,
  type ParticipationMode,
  type RawDiscoveryRecord,
  type SourceAccessMethod,
  type SourceRegistryEntry,
  type VerificationCheckDetail,
} from '../shared/types.ts';
import { makeUniqueSlug, saveStore, type StoreData } from './store.ts';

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

function decodeBasicHtmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim();
}

export function sanitizeExtractedImageUrl(
  rawUrl: string | null | undefined,
  baseUrl: string
): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = decodeBasicHtmlEntities(rawUrl);
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('javascript:')) return null;
  if (trimmed.includes('/src/assets/images/')) return null;

  try {
    const abs = new URL(trimmed, baseUrl);
    if (abs.protocol !== 'http:' && abs.protocol !== 'https:') return null;
    const host = abs.hostname.replace(/^\[|\]$/g, '').toLowerCase();
    if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith('.local') || host.endsWith('.internal')) {
      return null;
    }
    if (net.isIP(host) && isPrivateOrReservedIp(host)) {
      return null;
    }
    const lowerUrl = abs.toString().toLowerCase();
    if (
      /(\/1x1\.|\/pixel\.|\/spacer\.|doubleclick\.net|facebook\.com\/tr|googletagmanager\.com|favicon\.ico)/i.test(
        lowerUrl
      )
    ) {
      return null;
    }
    return abs.toString();
  } catch {
    return null;
  }
}

function getAttr(tag: string, attrName: string): string {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = tag.match(re);
  return m ? (m[1] ?? m[2] ?? m[3] ?? '').trim() : '';
}

export function extractImageFromHtml(html: string, baseUrl: string): string | null {
  if (!html) return null;

  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
  const metaMatches: Record<string, string> = {};
  for (const tag of metaTags) {
    const prop = (getAttr(tag, 'property') || getAttr(tag, 'name') || getAttr(tag, 'itemprop')).toLowerCase();
    const content = getAttr(tag, 'content');
    if (prop && content && !metaMatches[prop]) {
      metaMatches[prop] = content;
    }
  }

  const priorityMetaKeys = [
    'og:image:secure_url',
    'og:image:url',
    'og:image',
    'twitter:image:src',
    'twitter:image',
    'image',
  ];
  for (const key of priorityMetaKeys) {
    const candidate = sanitizeExtractedImageUrl(metaMatches[key], baseUrl);
    if (candidate) return candidate;
  }

  const linkTags = html.match(/<link\b[^>]*>/gi) || [];
  for (const tag of linkTags) {
    const rel = getAttr(tag, 'rel').toLowerCase();
    if (rel === 'image_src') {
      const candidate = sanitizeExtractedImageUrl(getAttr(tag, 'href'), baseUrl);
      if (candidate) return candidate;
    }
  }

  // Fallback to first substantial content image on the source page
  const imgTags = html.match(/<img\b[^>]*>/gi) || [];
  for (const tag of imgTags.slice(0, 25)) {
    const src = getAttr(tag, 'src') || getAttr(tag, 'data-src');
    const alt = getAttr(tag, 'alt').toLowerCase();
    const candidate = sanitizeExtractedImageUrl(src, baseUrl);
    if (!candidate) continue;
    const lower = candidate.toLowerCase();
    if (
      lower.endsWith('.svg') ||
      /(spinner|loader|avatar|gravatar|emoji|badge|flag|sprite|pixel)/i.test(lower) ||
      /(spinner|loader|avatar|emoji)/i.test(alt)
    ) {
      continue;
    }
    const w = Number.parseInt(getAttr(tag, 'width') || '0', 10);
    const h = Number.parseInt(getAttr(tag, 'height') || '0', 10);
    if ((w > 0 && w < 80) || (h > 0 && h < 80)) continue;
    return candidate;
  }

  // Last-resort crisp high-res apple-touch-icon / large icon from official site
  for (const tag of linkTags) {
    const rel = getAttr(tag, 'rel').toLowerCase();
    if (rel.includes('apple-touch-icon')) {
      const candidate = sanitizeExtractedImageUrl(getAttr(tag, 'href'), baseUrl);
      if (candidate) return candidate;
    }
  }

  return null;
}

export async function fetchImageFromSourcePage(
  pageUrl: string,
  fallbackUrls: Array<string | undefined | null> = []
): Promise<string | null> {
  const seen = new Set<string>();
  const candidates: string[] = [];

  for (const raw of [pageUrl, ...fallbackUrls]) {
    if (!raw || typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const canon = canonicalizeUrl(trimmed);
    if (!seen.has(canon)) {
      seen.add(canon);
      candidates.push(trimmed);
    }
  }

  // Also include root origin as fallback if deep link blocks or lacks og:image
  try {
    const origin = new URL(pageUrl).origin;
    const originCanon = canonicalizeUrl(origin);
    if (!seen.has(originCanon)) {
      seen.add(originCanon);
      candidates.push(origin);
    }
  } catch {
    // Ignore invalid origin
  }

  for (const target of candidates.slice(0, 3)) {
    const resp = await safeFetchPublicUrl(target, {
      method: 'GET',
      timeoutMs: 6500,
      maxBytes: 420_000,
    });
    if (!resp.ok || !resp.body) continue;
    const extracted = extractImageFromHtml(resp.body, resp.finalUrl || target);
    if (!extracted) continue;
    try {
      await assertSafePublicUrl(extracted);
      return extracted;
    } catch {
      // Skip unsafe or private image targets
    }
  }

  return null;
}

export interface ParsedSourceItem {
  title: string;
  url: string;
  excerpt: string;
  publishedAt: string | null;
  imageUrl?: string | null;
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
          image?: string;
          banner_image?: string;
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
            const imgCandidate = sanitizeExtractedImageUrl(item.banner_image || item.image, abs);
            items.push({
              title: stripTagsAndEntities(item.title).slice(0, 180),
              url: abs,
              excerpt: stripTagsAndEntities(item.summary || item.content_text || '').slice(0, 1200),
              publishedAt: item.date_published || null,
              imageUrl: imgCandidate,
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

  const extractBlockImage = (block: string, itemBaseUrl: string): string | null => {
    const mediaTag =
      block.match(/<media:(?:content|thumbnail)\b[^>]*>/i)?.[0] ||
      block.match(/<itunes:image\b[^>]*>/i)?.[0] ||
      '';
    if (mediaTag) {
      const mediaUrl = sanitizeExtractedImageUrl(
        getAttr(mediaTag, 'url') || getAttr(mediaTag, 'href'),
        itemBaseUrl
      );
      if (mediaUrl) return mediaUrl;
    }
    const encMatch = block.match(/<enclosure\b[^>]*>/i)?.[0];
    if (encMatch && /image\//i.test(getAttr(encMatch, 'type'))) {
      const encUrl = sanitizeExtractedImageUrl(getAttr(encMatch, 'url'), itemBaseUrl);
      if (encUrl) return encUrl;
    }
    const htmlImg = block.match(/<img\b[^>]*src=["']([^"']+)["']/i)?.[1];
    return sanitizeExtractedImageUrl(htmlImg, itemBaseUrl);
  };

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
          imageUrl: extractBlockImage(block, abs),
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
          imageUrl: extractBlockImage(block, abs),
        });
      } catch {
        // Ignore invalid URL
      }
    }
    if (items.length > 0) return items;
  }

  // Public HTML anchor scan (looks for relevant opportunity links)
  const relevantKeywords = /(scholarship|grant|micro-grant|fellowship|internship|siwes|hackathon|competition|conference|workshop|bootcamp|volunteer|leadership|entrepreneur|training|exchange|study abroad|summer school|research|award|summit|bursary|apply|creative arts|photography|film|music|writing|essay|debate|model un|sports|athletics|esports|tournament|concert|festival|showcase|residency|open source)/i;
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
        imageUrl: null,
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
  else if (lower.includes('grant') || lower.includes('micro-grant')) category = 'Grants';
  else if (lower.includes('fellowship')) category = 'Fellowships';
  else if (lower.includes('internship') || lower.includes('siwes') || lower.includes('open source')) category = 'Internships';
  else if (lower.includes('graduate trainee') || lower.includes('graduate programme')) {
    category = 'Graduate Trainee Programmes';
  } else if (lower.includes('hackathon')) category = 'Hackathons';
  else if (
    /\b(creative arts|film|music|photography|short story|writing|residency|theatre|dance|gallery|exhibition)\b/.test(
      lower
    )
  ) {
    category = 'Awards';
  } else if (
    /\b(competition|challenge|essay prize|debate|model un|mun|tournament|esports|olympiad|championship)\b/.test(
      lower
    )
  ) {
    category = 'Competitions';
  } else if (lower.includes('conference') || lower.includes('summit')) category = 'Conferences';
  else if (lower.includes('bootcamp')) category = 'Bootcamps';
  else if (lower.includes('workshop')) category = 'Workshops';
  else if (lower.includes('mentorship') || lower.includes('mentor cohort')) {
    category = 'Mentorship Programmes';
  } else if (lower.includes('accelerator')) category = 'Accelerator Programmes';
  else if (lower.includes('training programme') || lower.includes('training')) {
    category = 'Training Programmes';
  } else if (lower.includes('volunteer')) category = 'Volunteering';
  else if (lower.includes('leadership') || /\b(sports|athletics|ambassador)\b/.test(lower)) {
    category = 'Leadership Programmes';
  } else if (lower.includes('entrepreneur')) category = 'Entrepreneurship Programmes';
  else if (lower.includes('exchange') || lower.includes('study abroad') || lower.includes('summer school')) {
    category = 'Exchange Programmes';
  } else if (lower.includes('research')) category = 'Research Opportunities';
  else if (
    /\b(student event|meetup|party|concert|festival|hangout|mixer|devfest|showcase|gala|carnival)\b/.test(
      lower
    )
  ) {
    category = 'Student Events';
  }

  let mode: ParticipationMode = 'Online';
  if (lower.includes('hybrid')) mode = 'Hybrid';
  else if (
    lower.includes('campus') ||
    lower.includes('auditorium') ||
    lower.includes('hall') ||
    lower.includes('in-person') ||
    lower.includes('in person')
  ) {
    mode = 'Physical';
  }

  // Try to parse an explicit ISO or recognizable date if stated cleanly
  let deadlineAt: string | null = null;
  let startAt: string | null = null;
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

  const eventDateMatch = cleanText.match(
    /(?:event date|date|when|starts?|held on)[:\s-]*(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+202[5-9]|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+202[5-9])/i
  );
  if (eventDateMatch) {
    const parsedStart = Date.parse(eventDateMatch[1]);
    if (!Number.isNaN(parsedStart)) startAt = new Date(parsedStart).toISOString();
  }

  const venueMatch = cleanText.match(/(?:venue|location|held at)[:\s-]+([^.\n;|]{4,90})/i);
  const extractedVenue = venueMatch ? venueMatch[1].trim() : '';

  const tags: InterestTag[] = [];
  if (/(tech|software|code|ai|data|hack|cloud|open source)/i.test(lower)) tags.push('Technology');
  if (/(business|finance|startup|entrepreneur|market)/i.test(lower)) tags.push('Business');
  if (/(design|ui|ux|product|fashion)/i.test(lower)) tags.push('Design');
  if (/(research|lab|journal|fellow|academic|essay|study abroad|summer school)/i.test(lower)) tags.push('Research');
  if (/(leader|fellow|youth|civic|sdg|debate|model un)/i.test(lower)) tags.push('Leadership');
  if (/(volunteer|community|impact)/i.test(lower)) tags.push('Community Development');
  if (/(engineer|stem|hardware)/i.test(lower)) tags.push('Engineering');
  if (/(concert|music|creative|art|film|showcase|party|photography|writing|festival|theatre|media|journalism|podcast)/i.test(lower)) {
    tags.push('Creative Arts');
  }
  if (/(sport|athletic|health|wellness|esport)/i.test(lower) && !tags.includes('Community Development')) {
    tags.push('Community Development');
  }

  const missing: string[] = [];
  if (!deadlineAt && !startAt) missing.push('deadline_at');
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
      location:
        extractedVenue || (mode === 'Online' ? 'Online / Remote' : 'Verify location from source'),
      mode,
      eligibility: 'Check official source eligibility criteria',
      fee: lower.includes('free') ? 'Free' : '',
      start_at: startAt,
      deadline_at: deadlineAt,
      opportunity_location: extractedVenue
        ? { venue: extractedVenue, city: '', state: '', country: '' }
        : null,
      interest_tags: tags.slice(0, 4),
      interest_keywords: [],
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
            start_iso: { type: Type.STRING },
            deadline_iso: { type: Type.STRING },
            venue: { type: Type.STRING },
            city: { type: Type.STRING },
            country: { type: Type.STRING },
            event_duration: { type: Type.STRING },
            required_documents: { type: Type.ARRAY, items: { type: Type.STRING } },
            application_instructions: { type: Type.STRING },
            interest_tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            interest_keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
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

    const startStr = typeof parsed.start_iso === 'string' ? parsed.start_iso.trim() : '';
    const validStart =
      startStr && !Number.isNaN(Date.parse(startStr))
        ? new Date(startStr).toISOString()
        : heuristic.start_at ?? null;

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

    const venue = typeof parsed.venue === 'string' ? parsed.venue.trim().slice(0, 120) : '';
    const city = typeof parsed.city === 'string' ? parsed.city.trim().slice(0, 80) : '';
    const country = typeof parsed.country === 'string' ? parsed.country.trim().slice(0, 80) : '';
    const oppLocation =
      venue || city || country
        ? {
            city: city || '',
            state: '',
            country: country || '',
            ...(venue ? { venue } : {}),
          }
        : heuristic.opportunity_location ?? null;

    const interestKeywords = Array.isArray(parsed.interest_keywords)
      ? parsed.interest_keywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 8)
      : heuristic.interest_keywords || [];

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
        start_at: validStart,
        deadline_at: validDeadline,
        opportunity_location: oppLocation,
        event_duration: typeof parsed.event_duration === 'string' ? parsed.event_duration : undefined,
        required_documents: Array.isArray(parsed.required_documents)
          ? parsed.required_documents.map((x) => String(x)).filter(Boolean).slice(0, 12)
          : undefined,
        application_instructions:
          typeof parsed.application_instructions === 'string' ? parsed.application_instructions : undefined,
        interest_tags: validTags,
        interest_keywords: interestKeywords,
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
  autoPublished: number;
  error?: string;
}> {
  const nowIso = new Date().toISOString();
  source.last_checked_at = nowIso;

  if (source.access_method === 'manual_submission') {
    source.status = 'restricted';
    source.last_error = 'Restricted social/messaging source — use manual submission inbox instead of scraping.';
    return { newDiscoveries: 0, duplicatesSkipped: 0, autoPublished: 0 };
  }

  const resp = await safeFetchPublicUrl(source.url, { method: 'GET', timeoutMs: 9000 });
  if (!resp.ok || !resp.body) {
    source.status = 'error';
    source.last_error = resp.error || `HTTP ${resp.status}`;
    return {
      newDiscoveries: 0,
      duplicatesSkipped: 0,
      autoPublished: 0,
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
  let autoPublished = 0;
  const existingSlugs = new Set(store.opportunities.map((o) => o.slug));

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

    const initialVerification = await runVerificationChecks(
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

    if (initialVerification.duplicates.some((d) => d.score >= 0.92)) {
      duplicatesSkipped += 1;
      continue;
    }

    // Live-verify link reachability when initial quality & duplicate checks look strong
    let verification = initialVerification;
    const preCheckErrors = initialVerification.checks.some(
      (c) => c.severity === 'error' && !c.passed
    );
    if (
      !preCheckErrors &&
      initialVerification.confidenceScore >= 85 &&
      initialVerification.duplicates.length === 0
    ) {
      verification = await runVerificationChecks(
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
        { checkNetwork: true }
      );
    }

    const hasErrorFlag = verification.checks.some((c) => c.severity === 'error' && !c.passed);
    const urlCheck = verification.checks.find((c) => c.check === 'link_reachability');
    const urlLiveReachable = urlCheck ? urlCheck.passed : false;

    const qualifiesForAutoPublish =
      verification.recommendedStatus === 'verified' &&
      verification.confidenceScore >= 85 &&
      verification.duplicates.length === 0 &&
      !hasErrorFlag &&
      urlLiveReachable &&
      (source.reliability === 'high' || verification.confidenceScore >= 90);

    const discId = `disc-${crypto.randomUUID().slice(0, 10)}`;
    const ef = extraction.extracted;
    if (!ef.banner_url || ef.banner_url.startsWith('/src/assets/images/')) {
      const fetchedImg =
        item.imageUrl ||
        (!hasErrorFlag
          ? await fetchImageFromSourcePage(ef.source_url || item.url, [
              ef.registration_url,
              ef.official_website,
            ])
          : null);
      ef.banner_url = fetchedImg || '';
    }
    const oppTitle = (ef.title || item.title || 'Student Opportunity').trim();
    let linkedOppId: string | null = null;
    let pipelineStatus: RawDiscoveryRecord['pipeline_status'] = verification.recommendedStatus;
    let reviewNote =
      source.reliability === 'high' && verification.recommendedStatus === 'verified'
        ? 'High-reliability source checks passed; ready for moderator review.'
        : 'Awaiting human moderator review.';

    if (qualifiesForAutoPublish) {
      const slug = makeUniqueSlug(oppTitle, existingSlugs);
      existingSlugs.add(slug);
      const newOpp: Opportunity = {
        id: `opp-${crypto.randomUUID()}`,
        slug,
        title: oppTitle,
        summary: ef.summary || `${oppTitle} — verified from ${source.name}.`,
        description: ef.description || item.excerpt || oppTitle,
        category: normalizeOpportunityCategory(ef.category),
        organiser: ef.organiser || source.organisation || source.name,
        institution: ef.institution || 'Multi-institution / Open',
        banner_url: ef.banner_url || '',
        source_url: ef.source_url || item.url,
        registration_url: ef.registration_url || item.url,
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
        opportunity_location: ef.opportunity_location ?? null,
        interest_keywords: ef.interest_keywords || [],
        status: 'published',
        is_sample: false,
        featured: false,
        is_santas_pick: false,
        discovered_at: nowIso,
        verification_status: 'verified',
        evidence_urls: [item.url, source.url],
        verification_history: [
          {
            timestamp: nowIso,
            status: 'verified',
            note: `Auto-verified (${verification.confidenceScore}% confidence) and published from ${source.name}.`,
            actor: 'DiscoveryEngine',
          },
        ],
        source_registry_id: source.id,
        contributor_id: null,
        rejection_reason: null,
        verified_at: nowIso,
        published_at: nowIso,
        created_at: nowIso,
        updated_at: nowIso,
      };
      store.opportunities.unshift(newOpp);
      linkedOppId = newOpp.id;
      pipelineStatus = 'published';
      reviewNote = `Auto-verified (${verification.confidenceScore}%) and published automatically.`;
      autoPublished += 1;
    } else if (pipelineStatus === 'verified') {
      // Hold unverified-network or borderline candidates in under_review queue
      pipelineStatus = 'under_review';
    }

    const record: RawDiscoveryRecord = {
      id: discId,
      source_id: source.id,
      source_name: source.name,
      raw_url: item.url,
      canonical_url: canon,
      raw_title: item.title,
      raw_excerpt: item.excerpt.slice(0, 1000),
      discovered_at: nowIso,
      pipeline_status: pipelineStatus,
      extractor_mode: extraction.mode,
      extracted_fields: extraction.extracted,
      verification_checks: verification.checks,
      duplicate_matches: verification.duplicates,
      evidence_urls: [item.url, source.url],
      confidence_score: verification.confidenceScore,
      review_note: reviewNote,
      opportunity_id: linkedOppId,
      updated_at: nowIso,
    };

    store.raw_discoveries.unshift(record);
    newDiscoveries += 1;
  }

  // Cap stored discovery queue to keep store.json tidy
  if (store.raw_discoveries.length > 250) {
    store.raw_discoveries = store.raw_discoveries.slice(0, 250);
  }

  return { newDiscoveries, duplicatesSkipped, autoPublished };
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
  let autoPublished = 0;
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
      autoPublished += result.autoPublished;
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
      auto_published: autoPublished,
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

    await enrichMissingOpportunityImages(store, { maxPerRun: 12, save: false });

    saveStore(store);
    return runRecord;
  } finally {
    isCycleRunning = false;
  }
}

export async function enrichMissingOpportunityImages(
  store: StoreData,
  opts?: { maxPerRun?: number; save?: boolean }
): Promise<{ checked: number; updated: number }> {
  const maxPerRun = Math.max(1, opts?.maxPerRun ?? 20);
  let cleanedLegacy = false;

  for (const opp of store.opportunities) {
    if (opp.banner_url && opp.banner_url.startsWith('/src/assets/images/')) {
      opp.banner_url = '';
      cleanedLegacy = true;
    }
  }

  const candidates = store.opportunities
    .filter(
      (o) =>
        (o.status === 'published' || o.status === 'expired') &&
        !o.is_sample &&
        !o.banner_url &&
        Boolean(o.source_url || o.registration_url || o.official_website)
    )
    .slice(0, maxPerRun);

  let checked = 0;
  let updated = 0;
  const batchSize = 4;

  for (let i = 0; i < candidates.length; i += batchSize) {
    const batch = candidates.slice(i, i + batchSize);
    await Promise.allSettled(
      batch.map(async (opp) => {
        checked += 1;
        const primaryUrl = opp.source_url || opp.registration_url || opp.official_website || '';
        const imageUrl = await fetchImageFromSourcePage(primaryUrl, [
          opp.registration_url,
          opp.official_website,
        ]);
        if (imageUrl) {
          opp.banner_url = imageUrl;
          opp.updated_at = new Date().toISOString();
          updated += 1;
        }
      })
    );
  }

  if ((cleanedLegacy || updated > 0) && opts?.save !== false) {
    saveStore(store);
  }

  return { checked, updated };
}

export interface ScoutOpportunitiesResult {
  configured: boolean;
  query: string;
  scoutedCount: number;
  autoPublishedCount: number;
  duplicatesSkipped: number;
  discoveries: RawDiscoveryRecord[];
  groundSources: { title: string; url: string }[];
  errors: string[];
}

export async function scoutOpportunitiesWithSearch(
  query: string,
  store: StoreData,
  opts?: { categoryHint?: string; autoPublish?: boolean; maxResults?: number }
): Promise<ScoutOpportunitiesResult> {
  const cleanQuery = query.trim();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      configured: false,
      query: cleanQuery,
      scoutedCount: 0,
      autoPublishedCount: 0,
      duplicatesSkipped: 0,
      discoveries: [],
      groundSources: [],
      errors: ['GEMINI_API_KEY is required on the server to run live Google Search scouting.'],
    };
  }

  const maxResults = Math.max(1, Math.min(8, opts?.maxResults ?? 6));
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const prompt = [
    `Use Google Search to find up to ${maxResults} real, currently active or recurring official student opportunities matching this request:`,
    `QUERY: "${cleanQuery}"`,
    opts?.categoryHint ? `PREFERRED CATEGORY: ${opts.categoryHint}` : '',
    '',
    'Rules:',
    '1. Only include genuine opportunities, festivals, showcases, sports pathways, fellowships, scholarships, competitions, or student events from official or reputable public portals.',
    '2. Provide exact official https:// URLs returned by search results—never guess or fabricate URLs.',
    '3. Return a JSON array inside markdown or plain text with objects containing:',
    '   { "title": string, "url": string, "organiser": string, "category": string, "location": string, "deadline_note": string, "summary": string }',
  ]
    .filter(Boolean)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const rawText = response.text || '';
  const chunks = (response.candidates?.[0]?.groundingMetadata?.groundingChunks || []) as Array<{
    web?: { uri?: string; title?: string };
  }>;

  const groundSources: { title: string; url: string }[] = [];
  for (const ch of chunks) {
    const uri = ch.web?.uri?.trim();
    if (!uri) continue;
    groundSources.push({
      title: (ch.web?.title || uri).slice(0, 140),
      url: uri,
    });
  }

  type ParsedScoutCandidate = {
    title: string;
    url: string;
    organiser?: string;
    category?: string;
    location?: string;
    deadline_note?: string;
    summary?: string;
  };

  const candidates: ParsedScoutCandidate[] = [];
  const jsonBlockMatch = rawText.match(/\[[\s\S]*\]/);
  if (jsonBlockMatch) {
    try {
      const parsed = JSON.parse(jsonBlockMatch[0]) as unknown;
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item === 'object') {
            const rec = item as Record<string, unknown>;
            const url = typeof rec.url === 'string' ? rec.url.trim() : '';
            const title = typeof rec.title === 'string' ? rec.title.trim() : '';
            if (url.startsWith('http') && title) {
              candidates.push({
                title: title.slice(0, 140),
                url,
                organiser: typeof rec.organiser === 'string' ? rec.organiser.trim() : '',
                category: typeof rec.category === 'string' ? rec.category.trim() : opts?.categoryHint,
                location: typeof rec.location === 'string' ? rec.location.trim() : '',
                deadline_note: typeof rec.deadline_note === 'string' ? rec.deadline_note.trim() : '',
                summary: typeof rec.summary === 'string' ? rec.summary.trim() : '',
              });
            }
          }
        }
      }
    } catch {
      // Fall back to grounding chunks below if response text wasn't valid JSON
    }
  }

  for (const gs of groundSources) {
    if (candidates.length >= maxResults) break;
    if (!candidates.some((c) => canonicalizeUrl(c.url) === canonicalizeUrl(gs.url))) {
      candidates.push({
        title: gs.title,
        url: gs.url,
        category: opts?.categoryHint,
        summary: `Grounded result for "${cleanQuery}" from ${gs.title}`,
      });
    }
  }

  const createdDiscoveries: RawDiscoveryRecord[] = [];
  const errors: string[] = [];
  let duplicatesSkipped = 0;
  let autoPublishedCount = 0;
  const existingSlugs = new Set(store.opportunities.map((o) => o.slug));
  const nowIso = new Date().toISOString();

  for (const cand of candidates.slice(0, maxResults)) {
    try {
      const fetched = await safeFetchPublicUrl(cand.url, {
        method: 'GET',
        timeoutMs: 8000,
        maxBytes: 250_000,
      });
      const resolvedUrl = fetched.finalUrl || cand.url;
      const canon = canonicalizeUrl(resolvedUrl);

      const urlAlreadySeen =
        store.raw_discoveries.some((r) => r.canonical_url === canon) ||
        store.opportunities.some(
          (o) =>
            canonicalizeUrl(o.source_url) === canon ||
            canonicalizeUrl(o.registration_url) === canon
        );

      if (urlAlreadySeen) {
        duplicatesSkipped += 1;
        continue;
      }

      const pageText = fetched.body ? stripTagsAndEntities(fetched.body).slice(0, 3500) : '';
      const rawText = [
        cand.title,
        cand.organiser ? `Organiser: ${cand.organiser}` : '',
        cand.location ? `Location: ${cand.location}` : '',
        cand.deadline_note ? `Deadline: ${cand.deadline_note}` : '',
        cand.summary || '',
        pageText,
      ]
        .filter(Boolean)
        .join('\n');

      const extraction = await extractOpportunityWithAIOrHeuristic(
        rawText,
        resolvedUrl,
        cand.organiser || 'BTC Web Scout',
        cand.category || opts?.categoryHint
      );

      const verification = await runVerificationChecks(
        {
          title: extraction.extracted.title || cand.title,
          organiser: extraction.extracted.organiser || cand.organiser,
          raw_url: resolvedUrl,
          registration_url: extraction.extracted.registration_url || resolvedUrl,
          summary: extraction.extracted.summary || cand.summary,
          description: extraction.extracted.description,
          deadline_at: extraction.extracted.deadline_at ?? null,
          fee: extraction.extracted.fee,
          raw_text: rawText,
        },
        store,
        { checkNetwork: !fetched.ok }
      );

      if (verification.duplicates.some((d) => d.score >= 0.9)) {
        duplicatesSkipped += 1;
        continue;
      }

      const ef = extraction.extracted;
      if (!ef.banner_url) {
        ef.banner_url =
          (await fetchImageFromSourcePage(resolvedUrl, [ef.registration_url, ef.official_website])) || '';
      }

      const hasErrors = verification.checks.some((c) => c.severity === 'error' && !c.passed);
      const shouldAutoPublish =
        Boolean(opts?.autoPublish) &&
        !hasErrors &&
        fetched.ok &&
        verification.confidenceScore >= 75 &&
        verification.duplicates.length === 0;

      let linkedOppId: string | null = null;
      let pipelineStatus: RawDiscoveryRecord['pipeline_status'] = verification.recommendedStatus;
      let reviewNote = 'Discovered via AI Web Scout — ready for moderator inspection.';

      if (shouldAutoPublish) {
        const oppTitle = (ef.title || cand.title).trim();
        const slug = makeUniqueSlug(oppTitle, existingSlugs);
        existingSlugs.add(slug);
        const newOpp: Opportunity = {
          id: `opp-${crypto.randomUUID()}`,
          slug,
          title: oppTitle,
          summary: ef.summary || cand.summary || `${oppTitle} — verified via BTC Web Scout.`,
          description: ef.description || cand.summary || oppTitle,
          category: normalizeOpportunityCategory(ef.category || cand.category),
          organiser: ef.organiser || cand.organiser || 'Verified Organiser',
          institution: ef.institution || 'Multi-institution / Open',
          banner_url: ef.banner_url || '',
          source_url: resolvedUrl,
          registration_url: ef.registration_url || resolvedUrl,
          official_website: ef.official_website || resolvedUrl,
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
          contact_info: ef.contact_info || resolvedUrl,
          opening_at: ef.opening_at ?? null,
          start_at: ef.start_at ?? null,
          deadline_at: ef.deadline_at ?? null,
          location: ef.location || cand.location || 'Online / Check Source',
          mode: ef.mode || 'Online',
          fee: ef.fee || 'Check Source',
          interest_tags: (ef.interest_tags || []) as InterestTag[],
          opportunity_location: ef.opportunity_location ?? null,
          interest_keywords: ef.interest_keywords || [],
          status: 'published',
          is_sample: false,
          featured: false,
          is_santas_pick: false,
          discovered_at: nowIso,
          verification_status: 'verified',
          evidence_urls: [resolvedUrl],
          verification_history: [
            {
              timestamp: nowIso,
              status: 'verified',
              note: `Scouted with Gemini Search Grounding for "${cleanQuery}" and published.`,
              actor: 'AIWebScout',
            },
          ],
          source_registry_id: 'src-gemini-web-scout',
          contributor_id: null,
          rejection_reason: null,
          verified_at: nowIso,
          published_at: nowIso,
          created_at: nowIso,
          updated_at: nowIso,
        };
        store.opportunities.unshift(newOpp);
        linkedOppId = newOpp.id;
        pipelineStatus = 'published';
        reviewNote = `Scouted & auto-published (${verification.confidenceScore}% confidence).`;
        autoPublishedCount += 1;
      } else if (pipelineStatus === 'verified') {
        pipelineStatus = 'under_review';
      }

      const record: RawDiscoveryRecord = {
        id: `disc-${crypto.randomUUID().slice(0, 10)}`,
        source_id: 'src-gemini-web-scout',
        source_name: `AI Web Scout · "${cleanQuery.slice(0, 48)}"`,
        raw_url: resolvedUrl,
        canonical_url: canon,
        raw_title: cand.title,
        raw_excerpt: (cand.summary || pageText).slice(0, 1000),
        discovered_at: nowIso,
        pipeline_status: pipelineStatus,
        extractor_mode: extraction.mode,
        extracted_fields: ef,
        verification_checks: verification.checks,
        duplicate_matches: verification.duplicates,
        evidence_urls: [resolvedUrl],
        confidence_score: verification.confidenceScore,
        review_note: reviewNote,
        opportunity_id: linkedOppId,
        updated_at: nowIso,
      };
      store.raw_discoveries.unshift(record);
      createdDiscoveries.push(record);
    } catch (err) {
      errors.push(`${cand.title}: ${err instanceof Error ? err.message : 'Verification skipped'}`);
    }
  }

  if (store.raw_discoveries.length > 250) {
    store.raw_discoveries = store.raw_discoveries.slice(0, 250);
  }
  saveStore(store);

  return {
    configured: true,
    query: cleanQuery,
    scoutedCount: createdDiscoveries.length,
    autoPublishedCount,
    duplicatesSkipped,
    discoveries: createdDiscoveries,
    groundSources: groundSources.slice(0, 10),
    errors,
  };
}

