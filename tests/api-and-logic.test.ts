import assert from 'node:assert/strict';
import test from 'node:test';
import { buildOpportunityIcs } from '../src/lib/calendar.ts';
import { formatWatDate, getTimeGreeting } from '../src/lib/dates.ts';
import { deriveInAppUpdates } from '../src/lib/updates.ts';
import { INITIAL_SAMPLE_OPPORTUNITIES } from '../src/server/seedData.ts';
import { isSafeHttpUrl, reportSchema, submissionSchema } from '../src/shared/validation.ts';

test('URL sanitizer permits http/https and rejects javascript/data schemes', () => {
  assert.equal(isSafeHttpUrl('https://unilag.edu.ng'), true);
  assert.equal(isSafeHttpUrl('http://example.com/events'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>'), false);
});

test('submissionSchema validates valid payloads and rejects unsafe URLs', () => {
  const valid = submissionSchema.safeParse({
    title: 'UNILAG AI & Design Hackathon',
    category: 'Competitions',
    organiser: 'UNILAG Engineering Society',
    contact_email: 'leads@unilag.edu.ng',
    summary: 'Weekend student design and build sprint open to all faculties.',
    description:
      'Students collaborate in teams of three over 48 hours to prototype civic software solutions on campus.',
    location: 'Faculty of Engineering, UNILAG',
    mode: 'Physical',
    eligibility: 'All UNILAG undergraduates',
    fee: 'Free',
    source_url: 'https://unilag.edu.ng',
    registration_url: 'https://unilag.edu.ng',
    interest_tags: ['Technology', 'Design'],
  });
  assert.equal(valid.success, true);

  const invalid = submissionSchema.safeParse({
    title: 'Bad',
    category: 'Events',
    organiser: 'Org',
    contact_email: 'not-an-email',
    summary: 'Short',
    description: 'Too short',
    location: 'X',
    mode: 'Physical',
    eligibility: 'All',
    fee: 'Free',
    source_url: 'javascript:alert(1)',
    registration_url: 'ftp://example.com',
  });
  assert.equal(invalid.success, false);
});

test('reportSchema enforces known reason values', () => {
  const ok = reportSchema.safeParse({
    opportunity_id: 'sample-unilag-tech-summit',
    reason: 'Expired or closed early',
    details: 'Registration form says closed as of yesterday.',
  });
  assert.equal(ok.success, true);
});

test('time-of-day greeting returns morning, afternoon, or evening without invented names', () => {
  assert.equal(getTimeGreeting(new Date('2026-11-27T09:00:00')), 'Good morning');
  assert.equal(getTimeGreeting(new Date('2026-11-27T14:00:00')), 'Good afternoon');
  assert.equal(getTimeGreeting(new Date('2026-11-27T19:30:00')), 'Good evening');
});

test('WAT date formatter and ICS calendar builder produce valid output', () => {
  const sample = INITIAL_SAMPLE_OPPORTUNITIES[0];
  const ics = buildOpportunityIcs(sample);
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('BEGIN:VEVENT'));
  assert.ok(ics.includes(sample.registration_url));
  assert.notEqual(formatWatDate(sample.deadline_at), 'Date TBA');
});

test('deriveInAppUpdates generates deadline reminders for saved items', () => {
  const sample = INITIAL_SAMPLE_OPPORTUNITIES[2]; // closes in 3 days
  const updates = deriveInAppUpdates(
    INITIAL_SAMPLE_OPPORTUNITIES,
    [sample.id],
    {
      categories: ['Events'],
      tags: ['Technology'],
      onboardingComplete: true,
      updatedAt: null,
    }
  );
  assert.ok(updates.some((u) => u.opportunityId === sample.id && u.kind === 'deadline'));
});
