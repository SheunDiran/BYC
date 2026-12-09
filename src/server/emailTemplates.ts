import type { NewsletterSubscription, Opportunity } from '../shared/types.ts';

export function escapeEmailHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(raw: string | undefined | null, fallback = 'https://beyondtheclassroom.app'): string {
  const val = String(raw || '').trim();
  if (/^https?:\/\//i.test(val)) {
    return escapeEmailHtml(val);
  }
  return escapeEmailHtml(fallback);
}

function safeImageSrc(raw: string | undefined | null): string | null {
  const val = String(raw || '').trim();
  if (!/^https:\/\//i.test(val)) return null;
  if (val.includes('/src/assets/images/')) return null;
  return escapeEmailHtml(val);
}

export function formatEmailDeadline(iso: string | null | undefined): string {
  if (!iso) return 'Open / Rolling';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return 'Open / Rolling';
  return new Date(ms).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Lagos',
  });
}

function isClosingWithinDays(iso: string | null | undefined, days = 10): boolean {
  if (!iso) return false;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return false;
  const diff = ms - Date.now();
  return diff > 0 && diff <= days * 24 * 60 * 60 * 1000;
}

function renderOpportunityEmailCard(opp: Opportunity, cleanAppUrl: string): string {
  const oppUrl = `${cleanAppUrl}/opportunities/${encodeURIComponent(opp.slug)}`;
  const deadlineLabel = formatEmailDeadline(opp.deadline_at);
  const urgent = isClosingWithinDays(opp.deadline_at, 10);
  const imgSrc = safeImageSrc(opp.banner_url);

  const imageRow = imgSrc
    ? `<tr>
         <td style="padding:0;">
           <a href="${safeHref(oppUrl)}" style="display:block;text-decoration:none;">
             <img src="${imgSrc}" alt="${escapeEmailHtml(opp.title)}" width="540" style="display:block;width:100%;max-height:190px;object-fit:cover;border:0;border-bottom:1px solid #E7E2D8;" />
           </a>
         </td>
       </tr>`
    : '';

  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px 0;background-color:#FFFFFF;border:1px solid #E5DFD3;border-radius:16px;overflow:hidden;">
      ${imageRow}
      <tr>
        <td style="padding:18px 20px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 8px 0;">
            <tr>
              <td>
                <span style="display:inline-block;padding:3px 9px;border-radius:6px;background-color:#ECFDF5;border:1px solid #A7F3D0;color:#0F766E;font-size:10.5px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">
                  ${escapeEmailHtml(opp.category)}
                </span>
                <span style="display:inline-block;margin-left:6px;padding:3px 9px;border-radius:6px;background-color:#F8F6F1;border:1px solid #E5DFD3;color:#52525B;font-size:10.5px;font-weight:600;">
                  ${escapeEmailHtml(opp.mode)}
                </span>
              </td>
              ${
                urgent
                  ? `<td align="right">
                       <span style="display:inline-block;padding:3px 8px;border-radius:6px;background-color:#FEF2F2;border:1px solid #FECACA;color:#B91C1C;font-size:10.5px;font-weight:700;">
                         Closing Soon
                       </span>
                     </td>`
                  : ''
              }
            </tr>
          </table>

          <h3 style="margin:0 0 8px 0;font-family:Georgia,'Times New Roman',serif;font-size:18px;line-height:1.3;font-weight:700;color:#0B251D;">
            <a href="${safeHref(oppUrl)}" style="color:#0B251D;text-decoration:none;">
              ${escapeEmailHtml(opp.title)}
            </a>
          </h3>

          <p style="margin:0 0 14px 0;font-size:13.5px;line-height:1.58;color:#475569;">
            ${escapeEmailHtml(opp.summary)}
          </p>

          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 14px 0;background-color:#FAF8F4;border:1px solid #EFECE4;border-radius:10px;">
            <tr>
              <td style="padding:10px 12px;font-size:12px;line-height:1.65;color:#3F3F46;">
                <strong style="color:#18181B;">Organiser:</strong> ${escapeEmailHtml(opp.organiser)}<br/>
                <strong style="color:#18181B;">Location:</strong> ${escapeEmailHtml(opp.location)} &nbsp;&middot;&nbsp;
                <strong style="color:${urgent ? '#B91C1C' : '#0F766E'};">Deadline:</strong> ${escapeEmailHtml(deadlineLabel)}
              </td>
            </tr>
          </table>

          <a href="${safeHref(oppUrl)}" style="display:inline-block;padding:10px 18px;border-radius:10px;background-color:#0F766E;color:#FFFFFF;font-size:12.5px;font-weight:700;text-decoration:none;letter-spacing:0.01em;">
            View Details &amp; Apply &rarr;
          </a>
        </td>
      </tr>
    </table>
  `;
}

function renderEmailShell(params: {
  title: string;
  preheader: string;
  eyebrow: string;
  statusBadge?: string;
  headline: string;
  subheadline?: string;
  bodyHtml: string;
  footerReasonHtml: string;
  cleanAppUrl: string;
  festive?: boolean;
}): string {
  const accentStripe = params.festive
    ? '#C9A24D'
    : '#14B8A6';
  const headerBg = params.festive ? '#0D2E23' : '#09241C';
  const statusPillBg = params.festive ? '#B91C1C' : '#0F766E';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="x-apple-disable-message-reformatting" />
  <title>${escapeEmailHtml(params.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F3EFE6;color:#18181B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
    ${escapeEmailHtml(params.preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F3EFE6;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E2DDD2;border-radius:20px;overflow:hidden;">
          <!-- Gold / Teal Accent Bar -->
          <tr>
            <td style="height:4px;background-color:${accentStripe};font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Editorial Masthead -->
          <tr>
            <td style="background-color:${headerBg};padding:26px 28px 28px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px 0;">
                <tr>
                  <td valign="middle">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="width:32px;height:32px;border-radius:9px;background-color:#0F766E;border:1px solid #C9A24D;text-align:center;vertical-align:middle;font-family:Georgia,'Times New Roman',serif;font-size:12px;font-weight:700;color:#FBF6EE;letter-spacing:0.04em;">
                          BTC
                        </td>
                        <td style="padding-left:10px;">
                          <div style="font-size:12.5px;font-weight:700;color:#FBF6EE;letter-spacing:0.02em;">
                            Beyond the Classroom
                          </div>
                          <div style="font-size:10.5px;color:#A7F3D0;letter-spacing:0.05em;text-transform:uppercase;">
                            ${escapeEmailHtml(params.eyebrow)}
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  ${
                    params.statusBadge
                      ? `<td align="right" valign="middle">
                           <span style="display:inline-block;padding:5px 11px;border-radius:999px;background-color:${statusPillBg};color:#FFFFFF;font-size:10.5px;font-weight:700;letter-spacing:0.04em;white-space:nowrap;">
                             ${escapeEmailHtml(params.statusBadge)}
                           </span>
                         </td>`
                      : ''
                  }
                </tr>
              </table>

              <h1 style="margin:0 0 10px 0;font-family:Georgia,'Times New Roman',serif;font-size:27px;line-height:1.22;font-weight:700;color:#FBF6EE;letter-spacing:-0.01em;">
                ${escapeEmailHtml(params.headline)}
              </h1>
              ${
                params.subheadline
                  ? `<p style="margin:0;font-size:14.5px;line-height:1.58;color:#D1FAE5;">
                       ${escapeEmailHtml(params.subheadline)}
                     </p>`
                  : ''
              }
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:28px 28px 24px 28px;background-color:#FFFFFF;">
              ${params.bodyHtml}
            </td>
          </tr>

          <!-- Editorial Footer -->
          <tr>
            <td style="background-color:#FAF8F4;border-top:1px solid #EAE4D8;padding:20px 28px;text-align:left;">
              <p style="margin:0 0 10px 0;font-size:12px;line-height:1.6;color:#52525B;">
                ${params.footerReasonHtml}
              </p>
              <p style="margin:0;font-size:11.5px;color:#71717A;">
                <strong style="color:#0B251D;">Beyond the Classroom</strong> &middot;
                Discover opportunities. Go further. &middot;
                <a href="${safeHref(params.cleanAppUrl)}" style="color:#0F766E;text-decoration:underline;">Open App</a>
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

export function buildWaitlistWelcomeEmailHtml(params: {
  firstName: string;
  fullName: string;
  institution?: string;
  categories?: string[];
  interests?: string[];
  matchedOpportunities?: Opportunity[];
  marketingConsent: boolean;
  unsubscribeUrl?: string;
  appUrl: string;
}): string {
  const cleanAppUrl = params.appUrl.replace(/\/+$/, '');
  const safeFirst = escapeEmailHtml(params.firstName || 'Student');
  const safeFull = escapeEmailHtml(params.fullName || 'Student');
  const safeInstitution = params.institution ? escapeEmailHtml(params.institution) : '';
  const exploreUrl = `${cleanAppUrl}/opportunities`;
  const interestsUrl = `${cleanAppUrl}/interests`;
  const knowledgeUrl = `${cleanAppUrl}/knowledge`;

  const prefsCombined = Array.from(
    new Set([...(params.categories || []), ...(params.interests || [])].filter(Boolean))
  ).slice(0, 8);

  const prefsChipsHtml =
    prefsCombined.length > 0
      ? `<div style="margin:0 0 18px 0;">
           <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.07em;text-transform:uppercase;color:#71717A;">
             Your Selected Tracks
           </p>
           <div>
             ${prefsCombined
               .map(
                 (item) =>
                   `<span style="display:inline-block;margin:0 6px 6px 0;padding:5px 11px;border-radius:999px;background-color:#F0FDFA;border:1px solid #99F6E4;color:#0F766E;font-size:12px;font-weight:600;">${escapeEmailHtml(item)}</span>`
               )
               .join('')}
           </div>
         </div>`
      : '';

  const schoolBoxHtml = safeInstitution
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px 0;background-color:#FAF8F4;border-left:3px solid #C9A24D;border-radius:0 12px 12px 0;">
         <tr>
           <td style="padding:12px 16px;font-size:13px;line-height:1.5;color:#27272A;">
             <strong style="color:#0B251D;">Campus Track Saved:</strong> ${safeInstitution} — we'll surface scholarships, student events, and nearby fellowships relevant to you.
           </td>
         </tr>
       </table>`
    : '';

  const matched = (params.matchedOpportunities || []).slice(0, 3);
  const matchedSectionHtml =
    matched.length > 0
      ? `<div style="margin:6px 0 22px 0;">
           <p style="margin:0 0 12px 0;font-size:11.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#0F766E;">
             Live Verified Matches Waiting For You
           </p>
           ${matched.map((opp) => renderOpportunityEmailCard(opp, cleanAppUrl)).join('')}
         </div>`
      : '';

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.68;color:#27272A;">
      Hi <strong>${safeFull}</strong>, welcome to Beyond the Classroom — one calm, verified space for scholarships, hackathons, fellowships, internships, and December student events without digging through chaotic group chats.
    </p>
    ${prefsChipsHtml}
    ${schoolBoxHtml}
    ${matchedSectionHtml}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:6px 0 18px 0;">
      <tr>
        <td>
          <a href="${safeHref(exploreUrl)}" style="display:inline-block;margin:0 10px 10px 0;padding:13px 22px;border-radius:12px;background-color:#0F766E;color:#FFFFFF;font-size:14px;font-weight:700;text-decoration:none;">
            Explore Live Opportunities &rarr;
          </a>
          <a href="${safeHref(interestsUrl)}" style="display:inline-block;margin:0 10px 10px 0;padding:12px 18px;border-radius:12px;background-color:#FFFFFF;border:1px solid #D4CFC4;color:#18181B;font-size:13px;font-weight:600;text-decoration:none;">
            Update Preferences
          </a>
        </td>
      </tr>
    </table>
    <p style="margin:0;font-size:12.5px;line-height:1.6;color:#52525B;">
      Want deeper student guides? <a href="${safeHref(knowledgeUrl)}" style="color:#0F766E;font-weight:600;text-decoration:underline;">Read the Knowledge Hub &rarr;</a>
    </p>
  `;

  const unsubPart = params.unsubscribeUrl
    ? ` &middot; <a href="${safeHref(params.unsubscribeUrl)}" style="color:#0F766E;text-decoration:underline;">Unsubscribe</a>`
    : '';
  const footerReasonHtml = params.marketingConsent
    ? `You joined the Beyond the Classroom waitlist and opted in to personalised opportunity alerts and announcements.${unsubPart}`
    : `Waitlist-only membership saved — we won't send promotional newsletters unless you opt in.${unsubPart}`;

  return renderEmailShell({
    title: `You're on the list — Beyond the Classroom`,
    preheader: `Welcome ${params.firstName || 'Student'}! Your preferences are saved and verified student opportunities are ready.`,
    eyebrow: 'Early Access',
    statusBadge: 'Confirmed',
    headline: `You're on the list, ${safeFirst}.`,
    subheadline:
      'Your preferences are saved and live verified opportunities are already waiting for you.',
    bodyHtml,
    footerReasonHtml,
    cleanAppUrl,
    festive: true,
  });
}

export function buildNewsletterConfirmationEmailHtml(params: {
  firstName: string;
  frequency: string;
  categories: string[];
  location?: string;
  verifyUrl: string;
  preferencesUrl: string;
  unsubscribeUrl: string;
  appUrl: string;
}): string {
  const cleanAppUrl = params.appUrl.replace(/\/+$/, '');
  const safeName = escapeEmailHtml(params.firstName || 'Student');
  const cats = params.categories.length > 0 ? params.categories : ['All verified categories'];

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.68;color:#27272A;">
      Hi <strong>${safeName}</strong>, please confirm your email alert preferences so we only send opportunities that genuinely match your path.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px 0;background-color:#FAF8F4;border:1px solid #EAE4D8;border-radius:14px;">
      <tr>
        <td style="padding:16px 18px;font-size:13px;line-height:1.7;color:#27272A;">
          <strong>Cadence:</strong> ${escapeEmailHtml(params.frequency)}<br/>
          ${params.location ? `<strong>Location focus:</strong> ${escapeEmailHtml(params.location)}<br/>` : ''}
          <strong>Categories:</strong> ${cats.map((c) => escapeEmailHtml(c)).join(' &middot; ')}
        </td>
      </tr>
    </table>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px 0;">
      <tr>
        <td>
          <a href="${safeHref(params.verifyUrl)}" style="display:inline-block;margin:0 10px 10px 0;padding:13px 24px;border-radius:12px;background-color:#0F766E;color:#FFFFFF;font-size:14px;font-weight:700;text-decoration:none;">
            Confirm Opportunity Alerts &rarr;
          </a>
          <a href="${safeHref(params.preferencesUrl)}" style="display:inline-block;margin:0 10px 10px 0;padding:12px 18px;border-radius:12px;background-color:#FFFFFF;border:1px solid #D4CFC4;color:#18181B;font-size:13px;font-weight:600;text-decoration:none;">
            Edit Filters
          </a>
        </td>
      </tr>
    </table>
  `;

  const footerReasonHtml = `You requested verified student opportunity alerts from Beyond the Classroom. <a href="${safeHref(params.unsubscribeUrl)}" style="color:#0F766E;text-decoration:underline;">Unsubscribe in one click</a>.`;

  return renderEmailShell({
    title: 'Confirm your Beyond the Classroom alerts',
    preheader: 'One tap to confirm your personalised Beyond the Classroom opportunity updates.',
    eyebrow: 'Alert Verification',
    statusBadge: 'Action Needed',
    headline: 'Confirm your opportunity updates.',
    subheadline: 'Verified scholarships, hackathons, fellowships, and events — zero noise.',
    bodyHtml,
    footerReasonHtml,
    cleanAppUrl,
  });
}

export function buildBroadcastEmailHtml(params: {
  recipientName: string;
  headline: string;
  message: string;
  ctaLabel: string;
  ctaUrl: string;
  festiveTheme: boolean;
  unsubscribeUrl?: string;
  appUrl?: string;
}): string {
  const safeName = escapeEmailHtml(params.recipientName || 'Student');
  const safeBody = escapeEmailHtml(params.message).replace(/\n/g, '<br/>');
  const cleanAppUrl = (params.appUrl || params.ctaUrl || 'https://beyondtheclassroom.app').replace(
    /\/+$/,
    ''
  );

  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:15px;line-height:1.68;color:#27272A;">
      Hi <strong>${safeName}</strong>,
    </p>
    <p style="margin:0 0 24px 0;font-size:15px;line-height:1.72;color:#3F3F46;">
      ${safeBody}
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 10px 0;">
      <tr>
        <td>
          <a href="${safeHref(params.ctaUrl)}" style="display:inline-block;padding:13px 24px;border-radius:12px;background-color:#0F766E;color:#FFFFFF;font-size:14px;font-weight:700;text-decoration:none;">
            ${escapeEmailHtml(params.ctaLabel)} &rarr;
          </a>
        </td>
      </tr>
    </table>
  `;

  const footerReasonHtml = params.unsubscribeUrl
    ? `You received this Beyond the Classroom update because you joined our student list. <a href="${safeHref(params.unsubscribeUrl)}" style="color:#0F766E;text-decoration:underline;">Unsubscribe here</a>.`
    : 'Sent to opted-in Beyond the Classroom students and waitlist members.';

  return renderEmailShell({
    title: params.headline,
    preheader: params.message.slice(0, 110),
    eyebrow: params.festiveTheme ? 'December Party Era' : 'Platform Update',
    statusBadge: params.festiveTheme ? 'Festive Edition' : 'Announcement',
    headline: params.headline,
    bodyHtml,
    footerReasonHtml,
    cleanAppUrl,
    festive: params.festiveTheme,
  });
}

export function buildDigestEmailHtmlTemplate(
  sub: NewsletterSubscription,
  opportunities: Opportunity[],
  appUrl: string
): string {
  const cleanAppUrl = appUrl.replace(/\/+$/, '');
  const safeName = escapeEmailHtml(sub.first_name || 'Student');
  const unsubToken = sub.unsubscribe_token || '';
  const unsubscribeUrl = unsubToken
    ? `${cleanAppUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(unsubToken)}`
    : `${cleanAppUrl}/notifications#newsletter-card-section`;
  const preferencesUrl = `${cleanAppUrl}/notifications#newsletter-card-section`;
  const count = opportunities.length;

  const cardsHtml = opportunities
    .map((opp) => renderOpportunityEmailCard(opp, cleanAppUrl))
    .join('');

  const bodyHtml = `
    <p style="margin:0 0 18px 0;font-size:15px;line-height:1.65;color:#27272A;">
      Hi <strong>${safeName}</strong>, we hand-matched <strong>${count}</strong> verified ${count === 1 ? 'opening' : 'openings'} to your saved categories${sub.location ? ` around <strong>${escapeEmailHtml(sub.location)}</strong>` : ''}.
    </p>
    ${cardsHtml}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 0 0;">
      <tr>
        <td>
          <a href="${safeHref(`${cleanAppUrl}/opportunities`)}" style="display:inline-block;padding:12px 20px;border-radius:12px;background-color:#0B251D;color:#FFFFFF;font-size:13px;font-weight:700;text-decoration:none;">
            Browse All Opportunities &rarr;
          </a>
        </td>
      </tr>
    </table>
  `;

  const footerReasonHtml = `You received this digest because you subscribed to Beyond the Classroom updates${sub.location ? ` (${escapeEmailHtml(sub.location)})` : ''}. <a href="${safeHref(preferencesUrl)}" style="color:#0F766E;font-weight:600;text-decoration:underline;">Manage categories &amp; alerts</a> &middot; <a href="${safeHref(unsubscribeUrl)}" style="color:#52525B;text-decoration:underline;">Unsubscribe in one click</a>.`;

  return renderEmailShell({
    title: 'Your Beyond the Classroom Opportunity Digest',
    preheader: `${count} verified ${count === 1 ? 'opportunity' : 'opportunities'} matched for you on Beyond the Classroom.`,
    eyebrow: 'Verified Digest',
    statusBadge: `${count} Matched`,
    headline: `Hi ${sub.first_name || 'Student'}, here ${count === 1 ? 'is 1 verified opportunity' : `are ${count} verified opportunities`} for you.`,
    subheadline: 'Reviewed links, clear eligibility, and verified WAT deadlines.',
    bodyHtml,
    footerReasonHtml,
    cleanAppUrl,
  });
}
