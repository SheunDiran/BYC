import type { Opportunity } from '../shared/types.ts';

export function sanitizeWhatsappDigits(raw: string | null | undefined): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 8 && digits.length <= 16) return digits;
  return '';
}

export function normalizeXHandle(raw: string | null | undefined): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^https?:\/\/(?:www\.)?(?:x\.com|twitter\.com)\//i, '')
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9_]/g, '')
    .slice(0, 30);
  return cleaned ? `@${cleaned}` : '';
}

export function resolveXProfileUrl(
  rawUrl: string | null | undefined,
  rawHandle: string | null | undefined
): string {
  const trimmedUrl = String(rawUrl || '').trim();
  if (/^https?:\/\//i.test(trimmedUrl)) {
    return trimmedUrl;
  }
  const handle = normalizeXHandle(rawHandle);
  if (handle) {
    return `https://x.com/${handle.slice(1)}`;
  }
  return '';
}

export function buildWhatsappDirectUrl(digits: string, message: string): string {
  const cleanDigits = sanitizeWhatsappDigits(digits);
  if (!cleanDigits) return '';
  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsappShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildXIntentUrl(text: string, url?: string): string {
  const params = new URLSearchParams();
  params.set('text', text);
  if (url && /^https?:\/\//i.test(url)) {
    params.set('url', url);
  }
  return `https://x.com/intent/tweet?${params.toString()}`;
}

export function formatOpportunityShareText(
  opp: Pick<
    Opportunity,
    'title' | 'category' | 'organiser' | 'location' | 'mode' | 'deadline_at' | 'slug'
  >,
  appOrigin: string
): {
  url: string;
  whatsappText: string;
  xText: string;
} {
  const cleanOrigin = appOrigin.replace(/\/+$/, '');
  const url = `${cleanOrigin}/opportunities/${encodeURIComponent(opp.slug)}`;
  const deadlineStr = opp.deadline_at
    ? new Date(opp.deadline_at).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Open / Rolling';

  const whatsappText = [
    `*${opp.title}*`,
    `Track: ${opp.category} · ${opp.mode}`,
    `Organiser: ${opp.organiser}`,
    `Location: ${opp.location}`,
    `Deadline: ${deadlineStr}`,
    '',
    `Verified details & link: ${url}`,
  ].join('\n');

  const baseTweet = `${opp.title} (${opp.category}) by ${opp.organiser} — Deadline: ${deadlineStr}. #BeyondTheClassroom`;
  const xText = baseTweet.length > 230 ? `${baseTweet.slice(0, 227)}...` : baseTweet;

  return { url, whatsappText, xText };
}

export function formatWhatsappBroadcastDigest(
  opportunities: Opportunity[],
  appOrigin: string,
  header = 'Beyond the Classroom — Verified Student Drops'
): string {
  const cleanOrigin = appOrigin.replace(/\/+$/, '');
  const picks = opportunities.slice(0, 5);
  const lines = [`*${header}*`, ''];
  if (picks.length === 0) {
    lines.push('Explore live verified scholarships, internships, hackathons, and events:');
    lines.push(`${cleanOrigin}/opportunities`);
    return lines.join('\n');
  }
  picks.forEach((opp, idx) => {
    const deadlineStr = opp.deadline_at
      ? new Date(opp.deadline_at).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : 'Rolling';
    lines.push(`${idx + 1}. *${opp.title}*`);
    lines.push(`   ${opp.category} · ${opp.organiser} · Deadline: ${deadlineStr}`);
    lines.push(`   ${cleanOrigin}/opportunities/${encodeURIComponent(opp.slug)}`);
    lines.push('');
  });
  lines.push(`Explore more: ${cleanOrigin}/opportunities`);
  return lines.join('\n');
}

export function formatXBroadcastPost(
  opportunities: Opportunity[],
  appOrigin: string,
  headline?: string
): string {
  const cleanOrigin = appOrigin.replace(/\/+$/, '');
  const top = opportunities[0];
  if (!top) {
    return `${headline || 'Verified student scholarships, internships, hackathons & campus events'} on Beyond the Classroom: ${cleanOrigin}/opportunities #BeyondTheClassroom`;
  }
  const url = `${cleanOrigin}/opportunities/${encodeURIComponent(top.slug)}`;
  const prefix = headline ? `${headline}: ` : '';
  const candidate = `${prefix}${top.title} (${top.category}) — by ${top.organiser}. Details: ${url} #BeyondTheClassroom`;
  if (candidate.length <= 275) return candidate;
  const maxTitleLen = Math.max(40, 275 - url.length - 52);
  const shortTitle =
    top.title.length > maxTitleLen ? `${top.title.slice(0, maxTitleLen - 3)}...` : top.title;
  return `${shortTitle} (${top.category}) ${url} #BeyondTheClassroom`;
}
