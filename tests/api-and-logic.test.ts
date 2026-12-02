import assert from 'node:assert/strict';
import test from 'node:test';
import { buildOpportunityIcs } from '../src/lib/calendar.ts';
import { formatWatDate, getTimeGreeting } from '../src/lib/dates.ts';
import { deriveInAppUpdates } from '../src/lib/updates.ts';
import { INITIAL_SAMPLE_OPPORTUNITIES } from '../src/server/seedData.ts';
import {
  aiExplainSchema,
  contributorRegisterSchema,
  cvParseSchema,
  ingestionPreviewSchema,
  isSafeHttpUrl,
  newsletterSchema,
  reportSchema,
  submissionSchema,
} from '../src/shared/validation.ts';

test('URL sanitizer permits http/https and rejects javascript/data schemes', () => {
  assert.equal(isSafeHttpUrl('https://unilag.edu.ng'), true);
  assert.equal(isSafeHttpUrl('http://example.com/events'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>'), false);
});

test('submissionSchema validates rich multi-institution drafts & submissions and rejects unsafe URLs', () => {
  const valid = submissionSchema.safeParse({
    title: 'Pan-University AI & Design Hackathon',
    category: 'Hackathons',
    organiser: 'Student Engineering Alliance',
    institution: 'University of Lagos & Partner Campuses',
    contact_email: 'leads@university.edu.ng',
    summary: 'Weekend student design and build sprint open to all faculties.',
    description:
      'Students collaborate in teams of three over 48 hours to prototype civic software solutions.',
    location: 'Faculty of Engineering, Lagos',
    mode: 'Hybrid',
    eligibility: 'All undergraduates',
    qualifications: ['Valid Student ID'],
    benefits: ['Mentorship & micro-grants'],
    fee: 'Free',
    source_url: 'https://unilag.edu.ng',
    registration_url: 'https://unilag.edu.ng',
    interest_tags: ['Technology', 'Design'],
    save_as_draft: true,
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

test('newsletterSchema enforces consent=true and valid email', () => {
  assert.equal(
    newsletterSchema.safeParse({
      first_name: 'Amina',
      email: 'amina@example.com',
      consent: true,
    }).success,
    true
  );
  assert.equal(
    newsletterSchema.safeParse({
      first_name: 'Amina',
      email: 'amina@example.com',
      consent: false,
    }).success,
    false
  );
});

test('contributorRegisterSchema enforces minimum 8-char password', () => {
  assert.equal(
    contributorRegisterSchema.safeParse({
      name: 'Chidi Okafor',
      email: 'chidi@club.org',
      organisation: 'Tech Guild',
      institution: 'UNILAG',
      password: 'short',
    }).success,
    false
  );
  assert.equal(
    contributorRegisterSchema.safeParse({
      name: 'Chidi Okafor',
      email: 'chidi@club.org',
      organisation: 'Tech Guild',
      institution: 'UNILAG',
      password: 'strongpassword123',
    }).success,
    true
  );
});

test('reportSchema enforces known reason values', () => {
  const ok = reportSchema.safeParse({
    opportunity_id: 'sample-interuniversity-tech-summit',
    reason: 'Expired or closed early',
    details: 'Registration form says closed as of yesterday.',
  });
  assert.equal(ok.success, true);
});

test('time-of-day greeting returns morning, afternoon, or evening', () => {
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
  const sample = INITIAL_SAMPLE_OPPORTUNITIES[4]; // closes in 2 days
  const updates = deriveInAppUpdates(
    INITIAL_SAMPLE_OPPORTUNITIES,
    [sample.id],
    {
      categories: ['Conferences & Events'],
      tags: ['Technology'],
      onboardingComplete: true,
      emailDigestEnabled: false,
      pushRemindersEnabled: false,
      updatedAt: null,
    }
  );
  assert.ok(updates.some((u) => u.opportunityId === sample.id && u.kind === 'deadline'));
});

test('Beyond AI, CV consent extraction, and ingestion preview schemas validate strictly', () => {
  assert.equal(
    aiExplainSchema.safeParse({
      opportunity_id: 'sample-interuniversity-tech-summit',
      mode: 'assess',
      student_profile: null,
    }).success,
    true
  );

  assert.equal(
    cvParseSchema.safeParse({
      cv_text: 'BSc Computer Science student at University of Lagos with React and Python projects.',
      consent: false,
    }).success,
    false
  );

  assert.equal(
    cvParseSchema.safeParse({
      cv_text: 'BSc Computer Science student at University of Lagos with React and Python projects.',
      consent: true,
    }).success,
    true
  );

  assert.equal(
    ingestionPreviewSchema.safeParse({
      raw_text: 'Short',
    }).success,
    false
  );
  assert.equal(
    ingestionPreviewSchema.safeParse({
      raw_text: 'Open internship for 300L engineering students in Lagos. Apply at https://example.org',
    }).success,
    true
  );
});
