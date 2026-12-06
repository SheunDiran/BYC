import crypto from 'crypto';
import type {
  NewsletterSubscription,
  Opportunity,
} from '../shared/types.ts';
import { normalizeOpportunityCategory } from '../shared/types.ts';
import type { StoreData } from './store.ts';
import { saveStore } from './store.ts';

const SIX_DAYS_MS = 6 * 24 * 60 * 60 * 1000;
const TWENTY_HOURS_MS = 20 * 60 * 60 * 1000;
const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export interface DigestSelectionResult {
  eligible: boolean;
  reason: string;
  opportunities: Opportunity[];
}

export interface DigestDispatchItemDetail {
  email: string;
  first_name: string;
  frequency: string;
  matchedCount: number;
  status: 'sent' | 'would_send' | 'skipped_cooldown' | 'skipped_empty' | 'skipped_consent' | 'send_failed' | 'awaiting_credentials';
  reason: string;
}

export interface DigestDispatchSummary {
  dryRun: boolean;
  emailServiceConfigured: boolean;
  totalSubscribers: number;
  eligibleCount: number;
  sentCount: number;
  skippedCooldown: number;
  skippedEmpty: number;
  skippedConsent: number;
  failedCount: number;
  details: DigestDispatchItemDetail[];
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatReadableDate(iso: string | null): string {
  if (!iso) return 'Rolling / Not specified';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Date TBA';
  return d.toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  });
}

function isEventCategory(cat: string): boolean {
  const lower = cat.toLowerCase();
  return (
    lower.includes('event') ||
    lower.includes('conference') ||
    lower.includes('hackathon') ||
    lower.includes('workshop')
  );
}

export function selectDigestItemsForSubscriber(
  sub: NewsletterSubscription,
  store: StoreData,
  nowMs = Date.now(),
  options?: { ignoreCooldown?: boolean }
): DigestSelectionResult {
  if (!sub.consent) {
    return { eligible: false, reason: 'Consent not active', opportunities: [] };
  }

  const wantMatching = sub.notify_matching_opportunities !== false;
  const wantDeadlines = sub.notify_deadlines !== false;
  const wantEvents = sub.notify_events !== false;
  const wantWeekly = sub.notify_weekly_digest !== false;

  if (!wantMatching && !wantDeadlines && !wantEvents && !wantWeekly) {
    return { eligible: false, reason: 'All email alert toggles disabled', opportunities: [] };
  }

  if (!options?.ignoreCooldown && sub.last_digest_sent_at) {
    const lastMs = Date.parse(sub.last_digest_sent_at);
    const cooldown = sub.frequency === 'weekly' ? SIX_DAYS_MS : TWENTY_HOURS_MS;
    if (!Number.isNaN(lastMs) && nowMs - lastMs < cooldown) {
      return {
        eligible: false,
        reason: `Cooldown active for ${sub.frequency} cadence`,
        opportunities: [],
      };
    }
  }

  const alreadySent = new Set(sub.sent_opportunity_ids || []);
  const subCategories = new Set(
    (sub.categories || []).map((c) => normalizeOpportunityCategory(c).toLowerCase())
  );
  const subInterests = (sub.interests || [])
    .map((i) => i.trim().toLowerCase())
    .filter(Boolean);
  const subLocationTokens = (sub.location || '')
    .toLowerCase()
    .split(/[\s,/]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3);

  const scored: { opp: Opportunity; score: number }[] = [];

  for (const opp of store.opportunities) {
    if (opp.status !== 'published') continue;
    if (alreadySent.has(opp.id)) continue;

    if (opp.deadline_at) {
      const deadMs = Date.parse(opp.deadline_at);
      if (!Number.isNaN(deadMs) && deadMs < nowMs) continue;
    }

    const deadMs = opp.deadline_at ? Date.parse(opp.deadline_at) : Number.NaN;
    const isClosingSoon =
      !Number.isNaN(deadMs) && deadMs >= nowMs && deadMs - nowMs <= FOURTEEN_DAYS_MS;

    const startMs = opp.start_at ? Date.parse(opp.start_at) : Number.NaN;
    const isUpcomingEvent =
      isEventCategory(opp.category) &&
      (!Number.isNaN(startMs) ? startMs >= nowMs && startMs - nowMs <= FOURTEEN_DAYS_MS : true);

    if (sub.frequency === 'deadlines' && !isClosingSoon) {
      continue;
    }

    const canonicalCat = normalizeOpportunityCategory(opp.category).toLowerCase();
    const categoryHit = subCategories.size === 0 || subCategories.has(canonicalCat);

    const oppHaystack = [
      opp.title,
      opp.summary,
      opp.category,
      opp.organiser,
      ...(opp.interest_tags || []),
      ...(opp.interest_keywords || []),
    ]
      .join(' ')
      .toLowerCase();

    const interestHit =
      subInterests.length === 0 || subInterests.some((term) => oppHaystack.includes(term));

    const locationText = [
      opp.location,
      opp.institution,
      opp.opportunity_location?.city || '',
      opp.opportunity_location?.state || '',
      opp.opportunity_location?.country || '',
      ...(opp.eligible_locations || []),
    ]
      .join(' ')
      .toLowerCase();

    const isRemoteAccessible =
      opp.mode === 'Online' ||
      opp.eligibility_scope === 'remote' ||
      opp.eligibility_scope === 'international' ||
      opp.eligibility_scope === 'national';

    const locationMatches =
      subLocationTokens.length === 0 ||
      isRemoteAccessible ||
      subLocationTokens.some((tok) => locationText.includes(tok));

    if (!locationMatches) continue;

    // Gate by user's enabled notification types
    const qualifiesByGeneral = (wantMatching || wantWeekly) && (categoryHit || interestHit);
    const qualifiesByDeadline = wantDeadlines && isClosingSoon;
    const qualifiesByEvent = wantEvents && isUpcomingEvent;

    if (!qualifiesByGeneral && !qualifiesByDeadline && !qualifiesByEvent) {
      continue;
    }
    if (subCategories.size > 0 && !categoryHit && !qualifiesByDeadline && !qualifiesByEvent) {
      continue;
    }

    let score = 0;
    if (subCategories.size > 0 && subCategories.has(canonicalCat)) score += 4;
    if (subInterests.length > 0 && subInterests.some((term) => oppHaystack.includes(term))) score += 3;
    if (subLocationTokens.length > 0 && subLocationTokens.some((tok) => locationText.includes(tok))) {
      score += 2;
    }
    if (isClosingSoon) score += 2;
    if (opp.featured || opp.is_santas_pick) score += 1;

    scored.push({ opp, score });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aDead = a.opp.deadline_at ? Date.parse(a.opp.deadline_at) : Number.MAX_SAFE_INTEGER;
    const bDead = b.opp.deadline_at ? Date.parse(b.opp.deadline_at) : Number.MAX_SAFE_INTEGER;
    return aDead - bDead;
  });

  const selected = scored.slice(0, 6).map((s) => s.opp);
  if (selected.length === 0) {
    return {
      eligible: false,
      reason: 'No unsent matching opportunities available',
      opportunities: [],
    };
  }

  return {
    eligible: true,
    reason: `Matched ${selected.length} verified ${selected.length === 1 ? 'opportunity' : 'opportunities'}`,
    opportunities: selected,
  };
}

export function buildDigestEmailHtml(
  sub: NewsletterSubscription,
  opportunities: Opportunity[],
  appUrl: string
): string {
  const safeName = escapeHtml(sub.first_name || 'Student');
  const cleanAppUrl = appUrl.replace(/\/+$/, '');
  const unsubToken = sub.unsubscribe_token || '';
  const unsubscribeUrl = unsubToken
    ? `${cleanAppUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(unsubToken)}`
    : `${cleanAppUrl}/notifications#newsletter-card-section`;
  const preferencesUrl = `${cleanAppUrl}/notifications#newsletter-card-section`;

  const cardsHtml = opportunities
    .map((opp) => {
      const oppUrl = `${cleanAppUrl}/opportunities/${encodeURIComponent(opp.slug)}`;
      const deadlineLabel = formatReadableDate(opp.deadline_at);
      return `
        <tr>
          <td style="padding:16px 20px;border:1px solid #E2E8F0;border-radius:16px;background-color:#FFFFFF;">
            <p style="margin:0 0 6px 0;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#0F766E;">
              ${escapeHtml(opp.category)} · ${escapeHtml(opp.mode)}
            </p>
            <h3 style="margin:0 0 6px 0;font-size:16px;line-height:1.35;color:#0E2F23;font-weight:700;">
              ${escapeHtml(opp.title)}
            </h3>
            <p style="margin:0 0 10px 0;font-size:13px;line-height:1.55;color:#475569;">
              ${escapeHtml(opp.summary)}
            </p>
            <p style="margin:0 0 12px 0;font-size:12px;color:#64748B;">
              <strong>Organiser:</strong> ${escapeHtml(opp.organiser)} &nbsp;|&nbsp;
              <strong>Location:</strong> ${escapeHtml(opp.location)} &nbsp;|&nbsp;
              <strong>Deadline:</strong> ${escapeHtml(deadlineLabel)}
            </p>
            <a href="${oppUrl}" style="display:inline-block;padding:9px 16px;border-radius:10px;background-color:#0F766E;color:#FFFFFF;font-size:12px;font-weight:600;text-decoration:none;">
              View Details &amp; Apply
            </a>
          </td>
        </tr>
        <tr><td style="height:12px;font-size:0;line-height:0;">&nbsp;</td></tr>
      `;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Your Beyond the Classroom Opportunity Digest</title>
</head>
<body style="margin:0;padding:0;background-color:#F8FAFC;color:#18181B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#FBF6EE;border-radius:24px;overflow:hidden;border:1px solid #DFD7C8;">
          <tr>
            <td style="background-color:#0E2F23;padding:28px 28px 24px 28px;text-align:left;">
              <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#5EEAD4;">
                Beyond the Classroom · Verified Digest
              </p>
              <h1 style="margin:0;font-size:22px;line-height:1.3;color:#FBF6EE;font-weight:700;">
                Hi ${safeName}, here are ${opportunities.length} verified ${opportunities.length === 1 ? 'opportunity' : 'opportunities'} for you
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:22px 24px 10px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                ${cardsHtml}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 24px 26px 24px;border-top:1px solid #E2E8F0;font-size:12px;color:#52525B;line-height:1.6;">
              <p style="margin:0 0 8px 0;">
                You received this email because you subscribed to Beyond the Classroom updates${sub.location ? ` (${escapeHtml(sub.location)})` : ''}.
              </p>
              <p style="margin:0;">
                <a href="${preferencesUrl}" style="color:#0F766E;font-weight:600;text-decoration:underline;">Manage categories &amp; alerts</a>
                &nbsp;·&nbsp;
                <a href="${unsubscribeUrl}" style="color:#64748B;text-decoration:underline;">Unsubscribe in one click</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildDigestEmailText(
  sub: NewsletterSubscription,
  opportunities: Opportunity[],
  appUrl: string
): string {
  const cleanAppUrl = appUrl.replace(/\/+$/, '');
  const unsubToken = sub.unsubscribe_token || '';
  const unsubscribeUrl = unsubToken
    ? `${cleanAppUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(unsubToken)}`
    : `${cleanAppUrl}/notifications#newsletter-card-section`;

  const lines = [
    `Hi ${sub.first_name || 'Student'},`,
    '',
    `Here are ${opportunities.length} verified opportunities matching your Beyond the Classroom preferences:`,
    '',
  ];

  for (const opp of opportunities) {
    lines.push(`- ${opp.title} (${opp.category} · ${opp.mode})`);
    lines.push(`  Organiser: ${opp.organiser} | Location: ${opp.location} | Deadline: ${formatReadableDate(opp.deadline_at)}`);
    lines.push(`  Link: ${cleanAppUrl}/opportunities/${encodeURIComponent(opp.slug)}`);
    lines.push('');
  }

  lines.push(`Manage preferences: ${cleanAppUrl}/notifications#newsletter-card-section`);
  lines.push(`Unsubscribe: ${unsubscribeUrl}`);
  return lines.join('\n');
}

export async function runDigestDispatchCycle(
  store: StoreData,
  appUrl: string,
  options?: { dryRun?: boolean; ignoreCooldown?: boolean }
): Promise<DigestDispatchSummary> {
  const dryRun = Boolean(options?.dryRun);
  const resendKey = process.env.RESEND_API_KEY?.trim() || '';
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    'Beyond the Classroom <onboarding@resend.dev>';
  const emailServiceConfigured = Boolean(resendKey);

  const summary: DigestDispatchSummary = {
    dryRun,
    emailServiceConfigured,
    totalSubscribers: store.newsletter.length,
    eligibleCount: 0,
    sentCount: 0,
    skippedCooldown: 0,
    skippedEmpty: 0,
    skippedConsent: 0,
    failedCount: 0,
    details: [],
  };

  const nowMs = Date.now();
  let storeModified = false;

  for (const sub of store.newsletter) {
    if (!sub.unsubscribe_token) {
      sub.unsubscribe_token = crypto.randomBytes(18).toString('hex');
      storeModified = true;
    }

    const selection = selectDigestItemsForSubscriber(sub, store, nowMs, {
      ignoreCooldown: options?.ignoreCooldown,
    });

    if (!selection.eligible) {
      if (selection.reason.includes('Consent') || selection.reason.includes('disabled')) {
        summary.skippedConsent += 1;
        summary.details.push({
          email: sub.email,
          first_name: sub.first_name,
          frequency: sub.frequency,
          matchedCount: 0,
          status: 'skipped_consent',
          reason: selection.reason,
        });
      } else if (selection.reason.includes('Cooldown')) {
        summary.skippedCooldown += 1;
        summary.details.push({
          email: sub.email,
          first_name: sub.first_name,
          frequency: sub.frequency,
          matchedCount: 0,
          status: 'skipped_cooldown',
          reason: selection.reason,
        });
      } else {
        summary.skippedEmpty += 1;
        summary.details.push({
          email: sub.email,
          first_name: sub.first_name,
          frequency: sub.frequency,
          matchedCount: 0,
          status: 'skipped_empty',
          reason: selection.reason,
        });
      }
      continue;
    }

    summary.eligibleCount += 1;

    if (dryRun) {
      summary.details.push({
        email: sub.email,
        first_name: sub.first_name,
        frequency: sub.frequency,
        matchedCount: selection.opportunities.length,
        status: 'would_send',
        reason: selection.reason,
      });
      continue;
    }

    if (!resendKey) {
      summary.details.push({
        email: sub.email,
        first_name: sub.first_name,
        frequency: sub.frequency,
        matchedCount: selection.opportunities.length,
        status: 'awaiting_credentials',
        reason: 'RESEND_API_KEY is not configured on the server',
      });
      continue;
    }

    try {
      const html = buildDigestEmailHtml(sub, selection.opportunities, appUrl);
      const text = buildDigestEmailText(sub, selection.opportunities, appUrl);
      const subject =
        sub.frequency === 'deadlines'
          ? `BTC Deadline Alert: ${selection.opportunities.length} closing opportunities`
          : `Beyond the Classroom: ${selection.opportunities.length} verified ${selection.opportunities.length === 1 ? 'opportunity' : 'opportunities'} for you`;

      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [sub.email],
          subject,
          html,
          text,
        }),
      });

      if (resp.ok) {
        summary.sentCount += 1;
        sub.last_digest_sent_at = new Date(nowMs).toISOString();
        const combined = new Set([
          ...(sub.sent_opportunity_ids || []),
          ...selection.opportunities.map((o) => o.id),
        ]);
        sub.sent_opportunity_ids = Array.from(combined).slice(-200);
        sub.updated_at = new Date(nowMs).toISOString();
        storeModified = true;
        summary.details.push({
          email: sub.email,
          first_name: sub.first_name,
          frequency: sub.frequency,
          matchedCount: selection.opportunities.length,
          status: 'sent',
          reason: 'Dispatched via Resend',
        });
      } else {
        summary.failedCount += 1;
        summary.details.push({
          email: sub.email,
          first_name: sub.first_name,
          frequency: sub.frequency,
          matchedCount: selection.opportunities.length,
          status: 'send_failed',
          reason: `Email provider returned HTTP ${resp.status}`,
        });
      }
    } catch {
      summary.failedCount += 1;
      summary.details.push({
        email: sub.email,
        first_name: sub.first_name,
        frequency: sub.frequency,
        matchedCount: selection.opportunities.length,
        status: 'send_failed',
        reason: 'Network error communicating with email provider',
      });
    }
  }

  if (storeModified) {
    saveStore(store);
  }

  return summary;
}
