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
import {
  buildPersonalizedDashboard,
  deduplicateInterests,
  searchInstitutions,
  validateCustomInterest,
} from '../src/lib/personalisation.ts';
import { computeAdminAnalytics, computeCloudAdminAnalytics } from '../src/lib/adminAnalytics.ts';
import { deriveInAppUpdates } from '../src/lib/updates.ts';
import {
  assertSafePublicUrl,
  canonicalizeUrl,
  findMultiFactorDuplicates,
  isPrivateOrReservedIp,
  parseFeedOrHtmlLinks,
  runVerificationChecks,
} from '../src/server/discoveryEngine.ts';
import {
  buildDigestEmailHtml,
  buildDigestEmailText,
  runDigestDispatchCycle,
  selectDigestItemsForSubscriber,
} from '../src/server/digestEngine.ts';
import {
  INITIAL_CATEGORIES,
  INITIAL_SAMPLE_OPPORTUNITIES,
  INITIAL_SEASONAL_CONFIG,
  INITIAL_SOURCE_REGISTRY,
} from '../src/server/seedData.ts';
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
  studentProfileUpdateSchema,
  studentRegisterSchema,
  submissionSchema,
  waitlistSignupSchema,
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

test('Feature 2 supports all 22 canonical categories and legacy alias normalization', () => {
  assert.equal(DEFAULT_OPPORTUNITY_CATEGORIES.length, 22);
  assert.equal(INITIAL_CATEGORIES.length, 22);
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

test('Phase 1 waitlist and student schemas enforce validation rules and separate marketing consent', () => {
  // Waitlist succeeds even with marketing_consent: false and empty institution
  assert.equal(
    waitlistSignupSchema.safeParse({
      full_name: '  Amina Bello  ',
      email: 'AMINA@UNILAG.EDU.NG',
      institution: '',
      marketing_consent: false,
    }).success,
    true
  );

  // Rejects invalid email or missing name
  assert.equal(
    waitlistSignupSchema.safeParse({
      full_name: 'A',
      email: 'invalid-email',
      marketing_consent: false,
    }).success,
    false
  );

  // Student registration & profile update validation
  assert.equal(
    studentRegisterSchema.safeParse({
      full_name: 'Tunde Adeyemi',
      email: 'tunde@oauife.edu.ng',
      password: 'password123',
      institution: 'Obafemi Awolowo University',
      location_country: 'Nigeria',
      location_state: 'Osun',
      location_city: 'Ile-Ife',
      interests: ['Software development', 'Hackathons'],
      custom_interests: ['Agritech'],
    }).success,
    true
  );

  assert.equal(
    studentProfileUpdateSchema.safeParse({
      institution: 'University of Lagos',
      location_country: 'Nigeria',
      location_state: 'Lagos',
      location_city: 'Akoka',
      custom_interests: ['Climate Policy'],
      onboarding_completed: true,
      onboarding_step: 5,
    }).success,
    true
  );
});

test('Phase 1 custom interests validator prevents duplicates, blank values, and normalizes spacing', () => {
  assert.deepEqual(
    validateCustomInterest('  Climate   Tech  ', ['Software development'], []),
    { ok: true, value: 'Climate Tech' }
  );

  // Duplicate of standard interest
  assert.equal(
    validateCustomInterest('artificial intelligence', ['Artificial intelligence'], []).ok,
    false
  );

  // Duplicate of existing custom interest
  assert.equal(
    validateCustomInterest('EdTech', [], ['edtech']).ok,
    false
  );

  assert.deepEqual(
    deduplicateInterests(['  AI ', 'ai', 'Leadership programmes']),
    ['AI', 'Leadership programmes']
  );
});

test('Phase 1 institution search covers Nigerian and international schools cleanly', () => {
  const unilag = searchInstitutions('UNILAG');
  assert.ok(unilag.some((i) => i.name === 'University of Lagos'));

  const oxford = searchInstitutions('Oxford', 'United Kingdom');
  assert.ok(oxford.some((i) => i.name.includes('Oxford')));

  assert.equal(searchInstitutions('Unlisted Private College Xyz').length, 0);
});

test('Phase 1 personalization separates physical nearby venues from remote-accessible opportunities and never invents distances', () => {
  assert.equal(
    INITIAL_SAMPLE_OPPORTUNITIES.some((o) => o.is_sample || o.id.startsWith('sample-')),
    false
  );

  const publishedOpps = INITIAL_SAMPLE_OPPORTUNITIES.filter(
    (o) => o.status === 'published'
  );

  // Student in an unmapped town in FCT Abuja interested in AI & Data Science
  const abujaStudentFeed = buildPersonalizedDashboard(publishedOpps, {
    interests: ['Artificial intelligence', 'Data science', 'Volunteering'],
    customInterests: ['Civic Innovation'],
    institution: 'Custom Unmapped College Abuja',
    country: 'Nigeria',
    state: 'FCT Abuja',
    city: 'Bwari Rural Ward',
    userLat: null,
    userLng: null,
  });

  // Remote AI bootcamp coordinated from Lagos must still appear as recommended + remote for Abuja student
  assert.ok(
    abujaStudentFeed.remote.some(
      (item) => item.opportunity.id === 'opp-idice-digital-creative-bootcamp-2027'
    )
  );
  assert.ok(
    abujaStudentFeed.byInterests.some(
      (item) => item.opportunity.id === 'opp-idice-digital-creative-bootcamp-2027'
    )
  );

  // Abuja physical/hybrid civic volunteering network should match Abuja student's nearby list via state match, with null distanceKm when no GPS coords exist
  const abujaNearby = abujaStudentFeed.nearby.find(
    (item) => item.opportunity.id === 'opp-leap-africa-youth-leadership-abuja'
  );
  assert.ok(abujaNearby);
  assert.equal(abujaNearby.distanceKm, null);

  // Lagos physical/hybrid events should NOT appear in Abuja student's physical nearby list
  assert.equal(
    abujaStudentFeed.nearby.some(
      (item) => item.opportunity.opportunity_location?.state === 'Lagos'
    ),
    false
  );

  // When explicit coordinates near Yaba Lagos are passed, distanceKm is computed cleanly
  const lagosGeoFeed = buildPersonalizedDashboard(publishedOpps, {
    interests: ['Software development'],
    institution: 'University of Lagos',
    country: 'Nigeria',
    state: 'Lagos',
    city: 'Akoka / Yaba',
    userLat: 6.5158,
    userLng: 3.3898,
    radiusKm: 50,
  });
  const lagosPhysical = lagosGeoFeed.nearby.find(
    (item) => item.opportunity.mode !== 'Online'
  );
  assert.ok(lagosPhysical);
  assert.equal(typeof lagosPhysical.distanceKm, 'number');
  assert.ok((lagosPhysical.distanceKm ?? 999) < 50);
});

test('computeAdminAnalytics aggregates waitlist, consent rate, top institutions, interests, and 14-day trend', () => {
  const fixedNow = new Date('2026-06-15T12:00:00.000Z');
  const result = computeAdminAnalytics(
    {
      waitlist_subscribers: [
        {
          id: 'wl-1',
          full_name: 'Tunde Ade',
          email: 'tunde@unilag.edu.ng',
          institution: 'University of Lagos',
          country: 'Nigeria',
          state: 'Lagos',
          city: 'Akoka',
          marketing_consent: true,
          status: 'active',
          source: 'landing_waitlist',
          created_at: '2026-06-15T09:00:00.000Z',
          updated_at: '2026-06-15T09:00:00.000Z',
        },
        {
          id: 'wl-2',
          full_name: 'Chidi Obi',
          email: 'chidi@unn.edu.ng',
          institution: 'University of Nigeria, Nsukka',
          country: 'Nigeria',
          state: 'Enugu',
          city: 'Nsukka',
          marketing_consent: false,
          status: 'converted',
          source: 'interests_onboarding',
          created_at: '2026-06-14T10:00:00.000Z',
          updated_at: '2026-06-14T10:00:00.000Z',
        },
      ],
      newsletter: [
        {
          id: 'nl-1',
          first_name: 'Tunde',
          email: 'tunde@unilag.edu.ng',
          consent: true,
          categories: ['Internships'],
          frequency: 'weekly',
          verified: true,
          subscribed_at: '2026-06-15T09:00:00.000Z',
        },
      ],
      users: [
        {
          id: 'usr-1',
          full_name: 'Adaeze Eze',
          email: 'ada@unilag.edu.ng',
          password_hash: 'hash',
          role: 'student',
          created_at: '2026-06-10T10:00:00.000Z',
          updated_at: '2026-06-10T10:00:00.000Z',
          profile: {
            interests: ['Internships', 'Artificial intelligence'],
            custom_interests: ['Climate Tech'],
            institution: 'University of Lagos',
            institution_id: 'unilag',
            institution_country: 'Nigeria',
            institution_state: 'Lagos',
            institution_city: 'Akoka',
            location_country: 'Nigeria',
            location_state: 'Lagos',
            location_city: 'Yaba',
            course: 'Computer Science',
            academic_level: '300 Level',
            skills: ['TypeScript'],
            career_interests: 'Product Engineering',
            marketing_consent: true,
            onboarding_completed: true,
            onboarding_step: 4,
            updated_at: '2026-06-10T10:00:00.000Z',
          },
        },
      ],
      contributors: [],
      opportunities: INITIAL_SAMPLE_OPPORTUNITIES,
      submissions: [],
      reports: [],
    },
    fixedNow
  );

  assert.equal(result.summary.waitlistTotal, 2);
  assert.equal(result.summary.activeWaitlist, 1);
  assert.equal(result.summary.convertedWaitlist, 1);
  assert.equal(result.summary.marketingOptInCount, 1);
  assert.equal(result.summary.marketingOptInRate, 50);
  assert.equal(result.summary.studentAccountsTotal, 1);
  assert.equal(result.summary.onboardingCompletedCount, 1);
  assert.equal(result.waitlistTrendLast14Days.length, 14);
  assert.equal(result.waitlistTrendLast14Days[13]?.date, '2026-06-15');
  assert.equal(result.waitlistTrendLast14Days[13]?.count, 1);
  assert.equal(result.waitlistTrendLast14Days[12]?.date, '2026-06-14');
  assert.equal(result.waitlistTrendLast14Days[12]?.count, 1);
  assert.equal(result.topInstitutions[0]?.label, 'University of Lagos');
  assert.equal(result.topInstitutions[0]?.total, 2);
  assert.ok(result.topInterests.some((i) => i.label === 'Climate Tech'));
  assert.equal(result.topLocations[0]?.label, 'Lagos, Nigeria');
});

test('computeCloudAdminAnalytics aggregates Cloud Firestore waitlist & student profile docs cleanly', () => {
  const fixedNow = new Date('2026-06-15T12:00:00.000Z');
  const cloudStats = computeCloudAdminAnalytics(
    [
      {
        id: 'cw-1',
        full_name: 'Seyi Bello',
        email: 'seyi@oauife.edu.ng',
        institution: 'Obafemi Awolowo University',
        country: 'Nigeria',
        state: 'Osun',
        city: 'Ile-Ife',
        marketing_consent: true,
        status: 'active',
        source: 'landing_waitlist',
        createdAtIso: '2026-06-15T08:00:00.000Z',
      },
      {
        id: 'cw-2',
        full_name: 'Zainab Musa',
        email: 'zainab@abu.edu.ng',
        institution: 'Ahmadu Bello University',
        country: 'Nigeria',
        state: 'Kaduna',
        city: 'Zaria',
        marketing_consent: false,
        status: 'invited',
        source: 'landing_waitlist',
        createdAtIso: '2026-06-14T16:00:00.000Z',
      },
    ],
    [
      {
        uid: 'uid-1',
        full_name: 'Seyi Bello',
        email: 'seyi@oauife.edu.ng',
        interests: ['Artificial intelligence', 'Scholarships'],
        custom_interests: ['Civic Innovation'],
        institution: 'Obafemi Awolowo University',
        location_country: 'Nigeria',
        location_state: 'Osun',
        location_city: 'Ile-Ife',
        onboarding_completed: true,
      },
    ],
    INITIAL_SAMPLE_OPPORTUNITIES,
    fixedNow
  );

  assert.equal(cloudStats.summary.waitlistTotal, 2);
  assert.equal(cloudStats.summary.activeWaitlist, 1);
  assert.equal(cloudStats.summary.invitedWaitlist, 1);
  assert.equal(cloudStats.summary.marketingOptInCount, 1);
  assert.equal(cloudStats.summary.marketingOptInRate, 50);
  assert.equal(cloudStats.summary.studentAccountsTotal, 1);
  assert.equal(cloudStats.summary.onboardingCompletedCount, 1);
  assert.ok(cloudStats.topInterests.some((item) => item.label === 'Civic Innovation'));
  assert.equal(cloudStats.topInstitutions[0]?.label, 'Obafemi Awolowo University');
  assert.equal(cloudStats.topInstitutions[0]?.total, 2);
});

test('Discovery engine SSRF protection blocks loopback, private CIDRs, link-local metadata, and localhost', async () => {
  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('10.24.1.5'), true);
  assert.equal(isPrivateOrReservedIp('192.168.1.20'), true);
  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);

  await assert.rejects(() => assertSafePublicUrl('http://localhost:3000/api/opportunities'));
  await assert.rejects(() => assertSafePublicUrl('http://169.254.169.254/latest/meta-data/'));
  await assert.rejects(() => assertSafePublicUrl('file:///etc/passwd'));
  assert.equal(
    canonicalizeUrl('https://www.example.org/fellowships/?utm_source=x&fbclid=123&cohort=2026/'),
    'example.org/fellowships?cohort=2026%2F'
  );
});

test('Discovery engine parses RSS feeds, detects multi-factor duplicates, and verifies deadline & scam heuristics', async () => {
  const sampleRss = `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel>
      <item>
        <title>African Youth Research Grant 2027</title>
        <link>https://foundation.example.org/grants/youth-research?utm_campaign=rss</link>
        <description>Open to undergraduate researchers across Africa.</description>
      </item>
    </channel></rss>`;

  const parsed = parseFeedOrHtmlLinks(sampleRss, 'https://foundation.example.org/rss.xml', 'application/rss+xml', 'rss');
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'African Youth Research Grant 2027');

  const firstOpp = INITIAL_SAMPLE_OPPORTUNITIES[0];
  const mockStore = {
    opportunities: INITIAL_SAMPLE_OPPORTUNITIES,
    submissions: [],
    reports: [],
    source_registry: INITIAL_SOURCE_REGISTRY,
    raw_discoveries: [],
    discovery_runs: [],
    seasonal_config: INITIAL_SEASONAL_CONFIG,
    curated_content: [],
    categories: INITIAL_CATEGORIES,
    contributors: [],
    newsletter: [],
    waitlist_subscribers: [],
    users: [],
    announcements: [],
    audit_logs: [],
    admin_credential_hash: null,
  };

  const dupes = findMultiFactorDuplicates(
    {
      title: firstOpp.title,
      organiser: firstOpp.organiser,
      raw_url: firstOpp.source_url,
    },
    mockStore
  );
  assert.ok(dupes.length >= 1);
  assert.equal(dupes[0].id, firstOpp.id);

  const pastDeadlineRes = await runVerificationChecks(
    {
      title: 'Expired Test Scholarship',
      raw_url: 'https://93.184.216.34/scholarship',
      deadline_at: '2020-01-01T00:00:00.000Z',
      raw_text: 'Send processing fee to personal account immediately',
    },
    mockStore,
    { checkNetwork: false }
  );
  assert.equal(pastDeadlineRes.recommendedStatus, 'expired');
  assert.ok(pastDeadlineRes.checks.some((c) => c.check === 'scam_heuristic' && !c.passed));
});

test('Part 11 newsletterSchema extended fields and deriveInAppUpdates match onboarding interests', () => {
  const parsed = newsletterSchema.safeParse({
    first_name: 'Kemi',
    email: 'kemi@unilag.edu.ng',
    consent: true,
    categories: ['Internships', 'Hackathons'],
    interests: ['Artificial intelligence', 'Civic Innovation'],
    location: 'Lagos, Nigeria',
    frequency: 'weekly',
    notify_matching_opportunities: true,
    notify_deadlines: true,
    notify_events: false,
    notify_saved_updates: true,
    notify_weekly_digest: true,
  });
  assert.equal(parsed.success, true);

  const now = Date.now();
  const matchingOpp = {
    ...INITIAL_SAMPLE_OPPORTUNITIES[0],
    id: 'opp-civic-match',
    slug: 'opp-civic-match',
    title: 'West Africa Civic Innovation Lab',
    category: 'Workshops',
    status: 'published' as const,
    published_at: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
    deadline_at: new Date(now + 20 * 24 * 60 * 60 * 1000).toISOString(),
    interest_tags: ['Technology'] as typeof INITIAL_SAMPLE_OPPORTUNITIES[0]['interest_tags'],
    interest_keywords: ['Civic Innovation'],
  };

  const updates = deriveInAppUpdates([matchingOpp], [], {
    categories: [],
    tags: [],
    interests: ['Artificial intelligence'],
    customInterests: ['Civic Innovation'],
    onboardingComplete: true,
    emailDigestEnabled: true,
    pushRemindersEnabled: false,
    reminderIntervals: [7, 3, 1],
    updatedAt: null,
  });

  assert.ok(updates.some((u) => u.opportunityId === matchingOpp.id && u.kind === 'match'));
});

test('Part 11 digestEngine filters by consent, cooldown, deduplication, location, and renders safe unsubscribe links', async () => {
  const baseNow = Date.parse('2026-12-01T12:00:00.000Z');
  const openLocal = {
    ...INITIAL_SAMPLE_OPPORTUNITIES[0],
    id: 'digest-opp-lagos',
    slug: 'digest-opp-lagos',
    title: 'Lagos Engineering & AI Fellowship <Cohort 2>',
    category: 'Fellowships',
    mode: 'Physical' as const,
    location: 'Lagos, Nigeria',
    status: 'published' as const,
    deadline_at: '2026-12-12T12:00:00.000Z',
    interest_keywords: ['Artificial intelligence'],
  };
  const openRemote = {
    ...INITIAL_SAMPLE_OPPORTUNITIES[0],
    id: 'digest-opp-remote',
    slug: 'digest-opp-remote',
    title: 'Global Student Open Source Grant',
    category: 'Grants',
    mode: 'Online' as const,
    eligibility_scope: 'remote' as const,
    location: 'Remote',
    status: 'published' as const,
    deadline_at: '2026-12-18T12:00:00.000Z',
  };
  const farPhysical = {
    ...INITIAL_SAMPLE_OPPORTUNITIES[0],
    id: 'digest-opp-kano',
    slug: 'digest-opp-kano',
    title: 'Kano Campus Physical Meetup',
    institution: 'Bayero University Kano',
    category: 'Fellowships',
    mode: 'Physical' as const,
    eligibility_scope: 'state_region' as const,
    location: 'Kano, Nigeria',
    opportunity_location: { city: 'Kano', state: 'Kano', country: 'Nigeria' },
    eligible_locations: ['Kano'],
    status: 'published' as const,
    deadline_at: '2026-12-10T12:00:00.000Z',
  };

  const store = {
    opportunities: [openLocal, openRemote, farPhysical],
    submissions: [],
    reports: [],
    source_registry: INITIAL_SOURCE_REGISTRY,
    raw_discoveries: [],
    discovery_runs: [],
    seasonal_config: INITIAL_SEASONAL_CONFIG,
    curated_content: [],
    categories: INITIAL_CATEGORIES,
    contributors: [],
    newsletter: [
      {
        id: 'sub-active',
        first_name: 'Dami <Test>',
        email: 'dami@example.com',
        consent: true,
        categories: ['Fellowships', 'Grants'],
        interests: ['Artificial intelligence'],
        location: 'Lagos',
        frequency: 'weekly' as const,
        notify_matching_opportunities: true,
        notify_deadlines: true,
        notify_events: true,
        notify_saved_updates: true,
        notify_weekly_digest: true,
        verified: true,
        unsubscribe_token: 'tok-active-123',
        sent_opportunity_ids: ['digest-opp-remote'],
        last_digest_sent_at: '2026-11-20T12:00:00.000Z',
        subscribed_at: '2026-11-01T12:00:00.000Z',
      },
      {
        id: 'sub-cooldown',
        first_name: 'Seyi',
        email: 'seyi@example.com',
        consent: true,
        categories: ['Fellowships'],
        frequency: 'weekly' as const,
        notify_matching_opportunities: true,
        notify_deadlines: true,
        notify_events: true,
        notify_saved_updates: true,
        notify_weekly_digest: true,
        verified: true,
        unsubscribe_token: 'tok-cooldown-456',
        sent_opportunity_ids: [],
        last_digest_sent_at: '2026-11-29T12:00:00.000Z',
        subscribed_at: '2026-11-01T12:00:00.000Z',
      },
      {
        id: 'sub-unsub',
        first_name: 'Bola',
        email: 'bola@example.com',
        consent: false,
        categories: ['Fellowships'],
        frequency: 'weekly' as const,
        verified: true,
        unsubscribe_token: 'tok-unsub-789',
        subscribed_at: '2026-11-01T12:00:00.000Z',
      },
    ],
    waitlist_subscribers: [],
    users: [],
    announcements: [],
    audit_logs: [],
    admin_credential_hash: null,
  };

  // Active subscriber receives Lagos fellowship (deduplicates remote ID & skips Kano physical listing)
  const activeSelection = selectDigestItemsForSubscriber(store.newsletter[0], store, baseNow);
  assert.equal(activeSelection.eligible, true);
  assert.deepEqual(
    activeSelection.opportunities.map((o) => o.id),
    ['digest-opp-lagos']
  );

  // Cooldown blocks weekly digest sent 2 days ago unless ignoreCooldown is set
  const cooldownBlocked = selectDigestItemsForSubscriber(store.newsletter[1], store, baseNow);
  assert.equal(cooldownBlocked.eligible, false);
  assert.ok(cooldownBlocked.reason.includes('Cooldown'));
  const cooldownBypassed = selectDigestItemsForSubscriber(store.newsletter[1], store, baseNow, {
    ignoreCooldown: true,
  });
  assert.equal(cooldownBypassed.eligible, true);

  // Unsubscribed user is blocked
  const unsubSelection = selectDigestItemsForSubscriber(store.newsletter[2], store, baseNow);
  assert.equal(unsubSelection.eligible, false);

  // HTML & text email templates contain escaped strings, preferences link, and 1-click unsubscribe URL
  const html = buildDigestEmailHtml(store.newsletter[0], activeSelection.opportunities, 'https://btc.example.com/');
  assert.ok(html.includes('https://btc.example.com/api/newsletter/unsubscribe?token=tok-active-123'));
  assert.ok(html.includes('https://btc.example.com/notifications#newsletter-card-section'));
  assert.ok(html.includes('Dami &lt;Test&gt;'));
  assert.ok(html.includes('Lagos Engineering &amp; AI Fellowship &lt;Cohort 2&gt;'));
  assert.equal(html.includes('<Cohort 2>'), false);

  const text = buildDigestEmailText(store.newsletter[0], activeSelection.opportunities, 'https://btc.example.com');
  assert.ok(text.includes('https://btc.example.com/api/newsletter/unsubscribe?token=tok-active-123'));

  // Dry run cycle summarizes counts accurately
  const drySummary = await runDigestDispatchCycle(store, 'https://btc.example.com', { dryRun: true });
  assert.equal(drySummary.dryRun, true);
  assert.equal(drySummary.totalSubscribers, 3);
  assert.equal(drySummary.skippedConsent, 1);
});




