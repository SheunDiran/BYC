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
