import type { Opportunity, UserPreferences } from '../shared/types.ts';
import { daysUntil, formatWatDate } from './dates.ts';

export interface InAppUpdateItem {
  id: string;
  opportunityId: string;
  slug: string;
  title: string;
  body: string;
  kind: 'deadline' | 'match' | 'status' | 'new';
  section: 'Today' | 'Earlier';
  timestamp: string;
}

export function deriveInAppUpdates(
  opportunities: Opportunity[],
  savedIds: string[],
  preferences: UserPreferences
): InAppUpdateItem[] {
  const items: InAppUpdateItem[] = [];
  const nowMs = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;

  for (const opp of opportunities) {
    const isSaved = savedIds.includes(opp.id);
    const matchesInterest =
      preferences.categories.includes(opp.category) ||
      opp.interest_tags.some((t) => preferences.tags.includes(t));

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

    // 2. Saved item approaching deadline (within 7 days)
    if (isSaved && opp.status === 'published' && opp.deadline_at) {
      const days = daysUntil(opp.deadline_at);
      if (days !== null && days >= 0 && days <= 7) {
        items.push({
          id: `upd-deadline-${opp.id}`,
          opportunityId: opp.id,
          slug: opp.slug,
          title: `Approaching deadline: ${opp.title}`,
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

    // 3. Published listing matching selected interests (within 7 days)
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

  return items.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}
