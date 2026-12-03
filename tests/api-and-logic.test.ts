import assert from 'node:assert/strict';
import test from 'node:test';
import { buildOpportunityIcs } from '../src/lib/calendar.ts';
import {
  CV_READINESS_CATEGORIES,
  TOTAL_CV_CHECKLIST_ITEMS,
  calculateCvReadinessProgress,
  sanitizeChecklistIds,
  toggleChecklistId,
} from '../src/lib/cvReadiness.ts';
import { formatWatDate, getTimeGreeting, getVerifiedRemainingTime } from '../src/lib/dates.ts';
import {
  deriveOpportunityFacets,
  filterOpportunitiesList,
  findRelatedOpportunities,
  getOpportunityStatusInfo,
  sortOpportunitiesList,
} from '../src/lib/opportunityIntelligence.ts';
import { deriveInAppUpdates } from '../src/lib/updates.ts';
import { INITIAL_CATEGORIES, INITIAL_SAMPLE_OPPORTUNITIES } from '../src/server/seedData.ts';
import {
  DEFAULT_OPPORTUNITY_CATEGORIES,
  normalizeOpportunityCategory,
} from '../src/shared/types.ts';
import {
  aiExplainSchema,
  contributorRegisterSchema,
  cvParseSchema,
  ingestionPreviewSchema,
  isSafeHttpUrl,
  newsletterSchema,
  newsletterUpdateSchema,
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
    required_documents: ['1-page CV', 'Valid Student ID Card'],
    benefits: ['Mentorship & micro-grants'],
    contact_info: 'hello@studentalliance.org',
    supporting_evidence: 'Faculty circular #2026-04',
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

test('newsletterSchema enforces consent=true, email, categories, and frequency', () => {
  assert.equal(
    newsletterSchema.safeParse({
      first_name: 'Amina',
      email: 'amina@example.com',
      consent: true,
      categories: ['Internships', 'Fellowships'],
      frequency: 'deadlines',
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
  assert.equal(
    newsletterUpdateSchema.safeParse({
      email: 'amina@example.com',
      categories: ['Scholarships & Grants'],
      frequency: 'weekly',
    }).success,
    true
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

test('getVerifiedRemainingTime excludes missing/expired dates and calculates accurate windows', () => {
  const base = Date.parse('2026-12-01T12:00:00.000Z');
  assert.equal(getVerifiedRemainingTime(null, 'published', base), null);
  assert.equal(getVerifiedRemainingTime('2026-11-30T12:00:00.000Z', 'published', base), null);
  assert.equal(getVerifiedRemainingTime('2026-12-05T12:00:00.000Z', 'expired', base), null);

  const urgent = getVerifiedRemainingTime('2026-12-03T12:00:00.000Z', 'published', base);
  assert.deepEqual(urgent, { label: '2 days left', urgent: true });

  const later = getVerifiedRemainingTime('2026-12-15T12:00:00.000Z', 'published', base);
  assert.deepEqual(later, { label: '14 days left', urgent: false });
});

test('deriveInAppUpdates respects 7d/3d/1d reminderIntervals and excludes expired items from deadline alerts', () => {
  const now = Date.now();
  const baseOpp = {
    ...INITIAL_SAMPLE_OPPORTUNITIES[0],
    id: 'opp-2d',
    slug: 'opp-2d',
    status: 'published' as const,
    deadline_at: new Date(now + 2 * 24 * 60 * 60 * 1000).toISOString(),
  };
  const expiredOpp = {
    ...INITIAL_SAMPLE_OPPORTUNITIES[0],
    id: 'opp-expired',
    slug: 'opp-expired',
    status: 'expired' as const,
    deadline_at: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString(),
  };

  const updatesDefault = deriveInAppUpdates(
    [baseOpp, expiredOpp],
    [baseOpp.id, expiredOpp.id],
    {
      categories: [],
      tags: [],
      onboardingComplete: true,
      emailDigestEnabled: false,
      pushRemindersEnabled: false,
      reminderIntervals: [7, 3, 1],
      updatedAt: null,
    }
  );
  assert.ok(updatesDefault.some((u) => u.opportunityId === baseOpp.id && u.kind === 'deadline'));
  assert.ok(updatesDefault.some((u) => u.opportunityId === expiredOpp.id && u.kind === 'status'));
  assert.ok(!updatesDefault.some((u) => u.opportunityId === expiredOpp.id && u.kind === 'deadline'));

  const updatesOnly1d = deriveInAppUpdates(
    [baseOpp],
    [baseOpp.id],
    {
      categories: [],
      tags: [],
      onboardingComplete: true,
      emailDigestEnabled: false,
      pushRemindersEnabled: false,
      reminderIntervals: [1],
      updatedAt: null,
    }
  );
  assert.equal(
    updatesOnly1d.some((u) => u.opportunityId === baseOpp.id && u.kind === 'deadline'),
    false
  );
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

test('CV Readiness checklist contains 5 structured categories A-E and accurate progress tracking', () => {
  assert.equal(CV_READINESS_CATEGORIES.length, 5);
  assert.deepEqual(
    CV_READINESS_CATEGORIES.map((c) => c.id),
    ['A', 'B', 'C', 'D', 'E']
  );
  assert.equal(TOTAL_CV_CHECKLIST_ITEMS, 21);

  const emptyProgress = calculateCvReadinessProgress([]);
  assert.equal(emptyProgress.completedCount, 0);
  assert.equal(emptyProgress.totalCount, 21);
  assert.equal(emptyProgress.percentage, 0);
  assert.equal(emptyProgress.isComplete, false);

  let state = toggleChecklistId([], 'a-full-name');
  state = toggleChecklistId(state, 'b-institution');
  state = toggleChecklistId(state, 'unknown-invalid-id');
  assert.deepEqual(state, ['a-full-name', 'b-institution']);

  const partial = calculateCvReadinessProgress(state);
  assert.equal(partial.completedCount, 2);
  assert.equal(partial.percentage, Math.round((2 / 21) * 100));
  assert.equal(partial.byCategory.A.completedCount, 1);
  assert.equal(partial.byCategory.B.completedCount, 1);

  // Toggling again unchecks cleanly
  state = toggleChecklistId(state, 'a-full-name');
  assert.deepEqual(state, ['b-institution']);

  // Sanitization strips duplicates and non-matching entries
  assert.deepEqual(
    sanitizeChecklistIds(['b-institution', 'b-institution', 42, 'bogus']),
    ['b-institution']
  );

  // All valid IDs reach 100% completion
  const allIds = CV_READINESS_CATEGORIES.flatMap((c) => c.items.map((i) => i.id));
  const fullProgress = calculateCvReadinessProgress(allIds);
  assert.equal(fullProgress.completedCount, 21);
  assert.equal(fullProgress.percentage, 100);
  assert.equal(fullProgress.isComplete, true);
  assert.equal(fullProgress.byCategory.D.isComplete, true);
});

test('Feature 2 supports all 20 canonical categories and legacy alias normalization', () => {
  assert.equal(DEFAULT_OPPORTUNITY_CATEGORIES.length, 20);
  assert.equal(INITIAL_CATEGORIES.length, 20);
  assert.equal(normalizeOpportunityCategory('Scholarships & Grants'), 'Scholarships');
  assert.equal(normalizeOpportunityCategory('Conferences & Events'), 'Conferences');
  assert.equal(normalizeOpportunityCategory('Career Development'), 'Mentorship Programmes');
  assert.equal(normalizeOpportunityCategory('Graduate Programmes'), 'Graduate Trainee Programmes');
  assert.equal(normalizeOpportunityCategory('Fellowships'), 'Fellowships');
});

test('getOpportunityStatusInfo accurately computes lifecycle states without falsely expiring missing deadlines', () => {
  const baseMs = Date.parse('2026-12-01T12:00:00.000Z');
  const template = INITIAL_SAMPLE_OPPORTUNITIES[0];

  assert.equal(
    getOpportunityStatusInfo(
      { ...template, status: 'published', opening_at: '2026-12-10T12:00:00.000Z', deadline_at: '2026-12-30T12:00:00.000Z' },
      baseMs
    ).lifecycle,
    'Upcoming'
  );
  assert.equal(
    getOpportunityStatusInfo(
      { ...template, status: 'published', opening_at: null, deadline_at: '2026-12-01T20:00:00.000Z' },
      baseMs
    ).lifecycle,
    'Closing today'
  );
  assert.equal(
    getOpportunityStatusInfo(
      { ...template, status: 'published', opening_at: null, deadline_at: '2026-12-05T12:00:00.000Z' },
      baseMs
    ).lifecycle,
    'Closing soon'
  );
  assert.equal(
    getOpportunityStatusInfo(
      { ...template, status: 'published', opening_at: null, deadline_at: '2026-12-20T12:00:00.000Z' },
      baseMs
    ).lifecycle,
    'Open'
  );
  assert.equal(
    getOpportunityStatusInfo(
      { ...template, status: 'published', opening_at: null, deadline_at: '2026-11-20T12:00:00.000Z' },
      baseMs
    ).lifecycle,
    'Closed'
  );
  const missingDead = getOpportunityStatusInfo(
    {
      ...template,
      status: 'published',
      opening_at: null,
      deadline_at: null,
      summary: 'Apply for this opportunity.',
      description: 'Applications welcome.',
    },
    baseMs
  );
  assert.equal(missingDead.lifecycle, 'Deadline not specified');
  assert.equal(missingDead.isClosed, false);
});

test('A-G faceted filtering, 6-mode sorting, and strict related opportunities behave accurately', () => {
  const sample0 = INITIAL_SAMPLE_OPPORTUNITIES[0];
  const sample1 = {
    ...INITIAL_SAMPLE_OPPORTUNITIES[1],
    id: 'opp-alpha-test',
    slug: 'opp-alpha-test',
    title: 'Alpha Research Grant',
    category: 'Grants',
    deadline_at: null,
    status: 'published' as const,
  };
  const facets = deriveOpportunityFacets(sample0);
  assert.ok(facets.locationGroups.length > 0);
  assert.ok(facets.academicLevels.length > 0);

  const sortedAlpha = sortOpportunitiesList([sample0, sample1], 'alphabetical');
  assert.equal(sortedAlpha[0].id, sample1.id);

  const sortedFurthest = sortOpportunitiesList([sample1, sample0], 'deadline_furthest');
  assert.equal(sortedFurthest[0].id, sample0.id);

  const filtered = filterOpportunitiesList([sample0, sample1], {
    category: 'Grants',
    deadlineWindow: 'rolling',
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, sample1.id);

  // Strict related matching excludes self and unrelated closed items
  const unrelated = {
    ...sample1,
    id: 'unrelated-award',
    slug: 'unrelated-award',
    category: 'Awards',
    institution: 'Different University',
    mode: 'Physical' as const,
    interest_tags: [],
    eligibility: 'Secondary school',
    fee: 'Paid',
  };
  assert.equal(findRelatedOpportunities(sample0, [sample0, unrelated], 3).length, 0);

  for (const reason of [
    'Expired or closed deadline',
    'Broken link',
    'Incorrect or outdated information',
    'Misleading or suspicious listing',
    'Duplicate listing',
    'Wrong category',
    'Other',
  ]) {
    assert.equal(
      reportSchema.safeParse({
        opportunity_id: 'sample-interuniversity-tech-summit',
        reason,
        details: 'Moderator please review this listing.',
      }).success,
      true
    );
  }
});
