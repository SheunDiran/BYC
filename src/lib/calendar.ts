import type { Opportunity } from '../shared/types.ts';

function toIcsUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getUTCFullYear() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    'T' +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    'Z'
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function buildOpportunityIcs(opp: Opportunity): string {
  const anchorIso = opp.start_at || opp.deadline_at;
  const start = anchorIso ? new Date(anchorIso) : new Date(Date.now() + 86400000);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const now = new Date();

  const label = opp.start_at ? opp.title : `Deadline: ${opp.title}`;
  const descriptionParts = [
    `Organiser: ${opp.organiser}`,
    `Mode: ${opp.mode}`,
    `Eligibility: ${opp.eligibility}`,
    `Official link: ${opp.registration_url}`,
    '',
    opp.summary,
  ];

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Beyond the Classroom//Student Opportunity Discovery//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${opp.id}@beyondtheclassroom.local`,
    `DTSTAMP:${toIcsUtc(now)}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(label)}`,
    `LOCATION:${escapeIcsText(opp.location)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`,
    `URL:${opp.registration_url}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

export function downloadOpportunityCalendar(opp: Opportunity): void {
  const icsContent = buildOpportunityIcs(opp);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${opp.slug}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
