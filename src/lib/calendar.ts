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

import { exportCalendarIcsFile } from './iosExport.ts';

function buildVEventLines(opp: Opportunity, stamp: string): string[] {
  const anchorIso = opp.start_at || opp.deadline_at;
  const start = anchorIso ? new Date(anchorIso) : new Date(Date.now() + 86400000);
  const end = new Date(start.getTime() + 60 * 60 * 1000);

  const label = opp.start_at ? opp.title : `Deadline: ${opp.title}`;
  const descriptionParts = [
    `Organiser: ${opp.organiser}`,
    `Mode: ${opp.mode}`,
    `Eligibility: ${opp.eligibility}`,
    `Official link: ${opp.registration_url}`,
    '',
    opp.summary,
  ];

  return [
    'BEGIN:VEVENT',
    `UID:${opp.id}@beyondtheclassroom.local`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(label)}`,
    `LOCATION:${escapeIcsText(opp.location)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`,
    `URL:${opp.registration_url}`,
    'END:VEVENT',
  ];
}

export function buildOpportunityIcs(opp: Opportunity): string {
  const stamp = toIcsUtc(new Date());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Beyond the Classroom//Student Opportunity Discovery//EN',
    'CALSCALE:GREGORIAN',
    ...buildVEventLines(opp, stamp),
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

export function buildBatchOpportunityIcs(opps: Opportunity[]): string {
  const stamp = toIcsUtc(new Date());
  const events = opps
    .filter((o) => Boolean(o.start_at || o.deadline_at))
    .flatMap((opp) => buildVEventLines(opp, stamp));

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Beyond the Classroom//Student Opportunity Discovery//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:Beyond the Classroom Deadlines',
    ...events,
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

export function downloadOpportunityCalendar(opp: Opportunity): void {
  const icsContent = buildOpportunityIcs(opp);
  void exportCalendarIcsFile(`${opp.slug}.ics`, icsContent);
}

export function downloadBatchOpportunityCalendar(opps: Opportunity[]): boolean {
  const dated = opps.filter((o) => Boolean(o.start_at || o.deadline_at));
  if (dated.length === 0) return false;
  const icsContent = buildBatchOpportunityIcs(dated);
  void exportCalendarIcsFile('btc-saved-deadlines.ics', icsContent);
  return true;
}
