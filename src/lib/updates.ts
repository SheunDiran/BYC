import type {
  Opportunity,
  PlatformAnnouncement,
  UserPreferences,
} from '../shared/types.ts';
import { daysUntil, formatWatDate } from './dates.ts';

export interface InAppUpdateItem {
  id: string;
  opportunityId: string;
  slug: string;
  title: string;
  body: string;
  kind: 'deadline' | 'match' | 'status' | 'new' | 'announcement';
  section: 'Today' | 'Earlier';
  timestamp: string;
}

export function deriveInAppUpdates(
  opportunities: Opportunity[],
  savedIds: string[],
  preferences: UserPreferences,
  announcements: PlatformAnnouncement[] = []
): InAppUpdateItem[] {
  const items: InAppUpdateItem[] = [];
  const nowMs = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;

  for (const ann of announcements) {
    if (!ann.active) continue;
    const ageMs = nowMs - Date.parse(ann.created_at);
    items.push({
      id: `upd-ann-${ann.id}`,
      opportunityId: ann.id,
      slug: '',
      title: ann.title,
      body: ann.body,
      kind: 'announcement',
      section: !Number.isNaN(ageMs) && ageMs <= oneDayMs ? 'Today' : 'Earlier',
      timestamp: ann.created_at,
    });
  }

  const interestTerms = [
    ...(preferences.interests || []),
    ...(preferences.customInterests || []),
  ]
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  for (const opp of opportunities) {
    const isSaved = savedIds.includes(opp.id);
    const haystack = [
      opp.title,
      opp.summary,
      opp.category,
      ...(opp.interest_tags || []),
      ...(opp.interest_keywords || []),
    ]
      .join(' ')
      .toLowerCase();

    const matchesInterest =
      preferences.categories.includes(opp.category) ||
      opp.interest_tags.some((t) => preferences.tags.includes(t)) ||
      interestTerms.some((term) => haystack.includes(term));

    // 1. Saved item cancelled or expired
    if (isSaved && (opp.status === 'cancelled' || opp.status === 'expired')) {
      const updatedMs = Date.parse(opp.updated_at);
      items.push({
        id: `upd-status-${opp.id}-${opp.status}`,
        opportunityId: opp.id,
        slug: opp.slug,
        title:
          opp.status === 'cancelled'
            ? `Saved listing cancelled: ${opp.title}`
            : `Saved listing closed: ${opp.title}`,
        body:
          opp.status === 'cancelled'
            ? `${opp.organiser} marked this listing as cancelled.`
            : `The deadline (${formatWatDate(opp.deadline_at)}) has passed.`,
        kind: 'status',
        section: nowMs - updatedMs <= oneDayMs ? 'Today' : 'Earlier',
        timestamp: opp.updated_at,
      });
      continue;
    }

    // 2. Saved item approaching deadline matching configured reminder intervals (7d / 3d / 1d)
    const activeIntervals =
      Array.isArray(preferences.reminderIntervals)
        ? preferences.reminderIntervals
        : [7, 3, 1];
    if (isSaved && opp.status === 'published' && opp.deadline_at && activeIntervals.length > 0) {
      const days = daysUntil(opp.deadline_at);
      if (days !== null && days >= 0) {
        const matchedWindow = activeIntervals
          .slice()
          .sort((a, b) => a - b)
          .find((win) => days <= win);
        if (matchedWindow !== undefined) {
          items.push({
            id: `upd-deadline-${opp.id}-w${matchedWindow}`,
            opportunityId: opp.id,
            slug: opp.slug,
            title:
              matchedWindow === 1
                ? `Final call (${days === 0 ? 'today' : '1 day left'}): ${opp.title}`
                : `Reminder (${matchedWindow}-day window): ${opp.title}`,
            body:
              days === 0
                ? 'Closes today (WAT). Open the listing to visit the official link.'
                : days === 1
                  ? 'Closes tomorrow (WAT). Saved is not applied.'
                  : `Closes in ${days} days (${formatWatDate(opp.deadline_at)}).`,
            kind: 'deadline',
            section: days <= 3 ? 'Today' : 'Earlier',
            timestamp: opp.updated_at,
          });
        }
      }
    }

    // 3. Upcoming event announcement (starts within 10 days, active published only)
    if (opp.status === 'published' && opp.start_at) {
      const daysToStart = daysUntil(opp.start_at);
      if (daysToStart !== null && daysToStart >= 0 && daysToStart <= 10) {
        items.push({
          id: `upd-event-${opp.id}`,
          opportunityId: opp.id,
          slug: opp.slug,
          title: `Upcoming programme: ${opp.title}`,
          body: `${opp.category} · Starts ${formatWatDate(opp.start_at)} · ${opp.location}`,
          kind: 'new',
          section: daysToStart <= 3 ? 'Today' : 'Earlier',
          timestamp: opp.published_at || opp.created_at,
        });
      }
    }

    // 4. Published listing matching selected interests (within 7 days)
    if (opp.status === 'published' && matchesInterest) {
      const pubIso = opp.published_at || opp.created_at;
      const ageMs = nowMs - Date.parse(pubIso);
      if (!Number.isNaN(ageMs) && ageMs <= 7 * oneDayMs) {
        items.push({
          id: `upd-match-${opp.id}`,
          opportunityId: opp.id,
          slug: opp.slug,
          title: `Matches your interests: ${opp.title}`,
          body: `${opp.category} · ${opp.organiser}${opp.is_sample ? ' (Sample Demo)' : ''}`,
          kind: 'match',
          section: ageMs <= oneDayMs ? 'Today' : 'Earlier',
          timestamp: pubIso,
        });
      }
    }
  }

  const seen = new Set<string>();
  return items
    .filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    })
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}
