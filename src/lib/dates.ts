import type { Opportunity } from '../shared/types.ts';

export function getTimeGreeting(date = new Date()): 'Good morning' | 'Good afternoon' | 'Good evening' {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatWatDate(iso: string | null): string {
  if (!iso) return 'Ongoing / TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Date TBA';
  return new Intl.DateTimeFormat('en-NG', {
    timeZone: 'Africa/Lagos',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatWatDateTime(iso: string | null): string {
  if (!iso) return 'Ongoing / TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Date TBA';
  const formatted = new Intl.DateTimeFormat('en-NG', {
    timeZone: 'Africa/Lagos',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
  return `${formatted} WAT`;
}

export function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const target = Date.parse(iso);
  if (Number.isNaN(target)) return null;
  return Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24));
}

export function formatDeadlineSummary(iso: string | null, status: string): string {
  if (status === 'cancelled') return 'Cancelled';
  if (status === 'expired') return `Closed ${formatWatDate(iso)}`;
  if (!iso) return 'Open / Rolling';
  const days = daysUntil(iso);
  if (days === null) return formatWatDate(iso);
  if (days < 0) return `Closed ${formatWatDate(iso)}`;
  if (days === 0) return 'Closes today (WAT)';
  if (days === 1) return 'Closes tomorrow';
  if (days <= 7) return `Closes in ${days} days · ${formatWatDate(iso)}`;
  return `Closes ${formatWatDate(iso)}`;
}

export function getVerifiedRemainingTime(
  iso: string | null,
  status: string,
  nowMs = Date.now()
): { label: string; urgent: boolean } | null {
  if (!iso || status === 'expired' || status === 'cancelled' || status === 'archived') {
    return null;
  }
  const targetMs = Date.parse(iso);
  if (Number.isNaN(targetMs)) return null;
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return null;

  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  if (hours < 24) {
    return {
      label: hours <= 1 ? 'Under 1 hour left' : `${hours} hours left`,
      urgent: true,
    };
  }
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (days === 1) return { label: '1 day left', urgent: true };
  if (days <= 7) return { label: `${days} days left`, urgent: true };
  return { label: `${days} days left`, urgent: false };
}

function toIcsUtc(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

export function downloadOpportunityIcs(opp: Opportunity): boolean {
  const targetIso = opp.deadline_at || opp.start_at;
  if (!targetIso) return false;
  const startMs = Date.parse(targetIso);
  if (Number.isNaN(startMs)) return false;
  const endIso = new Date(startMs + 60 * 60 * 1000).toISOString();

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Beyond the Classroom//Student Opportunity Companion//EN',
    'BEGIN:VEVENT',
    `UID:${opp.id}@beyondtheclassroom`,
    `DTSTAMP:${toIcsUtc(new Date().toISOString())}`,
    `DTSTART:${toIcsUtc(targetIso)}`,
    `DTEND:${toIcsUtc(endIso)}`,
    `SUMMARY:${escapeIcsText(opp.deadline_at ? `Deadline: ${opp.title}` : opp.title)}`,
    `DESCRIPTION:${escapeIcsText(`${opp.organiser} (${opp.institution}) — ${opp.summary}\nOfficial link: ${opp.registration_url}`)}`,
    `LOCATION:${escapeIcsText(opp.location)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  import('./iosExport.ts')
    .then(({ exportCalendarIcsFile }) => exportCalendarIcsFile(`${opp.slug}.ics`, lines))
    .catch(() => {
      const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${opp.slug}.ics`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    });
  return true;
}
