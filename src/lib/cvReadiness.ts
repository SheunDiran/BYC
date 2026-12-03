export type CvChecklistCategoryId = 'A' | 'B' | 'C' | 'D' | 'E';

export interface CvChecklistItem {
  id: string;
  label: string;
  hint: string;
}

export interface CvChecklistCategory {
  id: CvChecklistCategoryId;
  code: string;
  title: string;
  subtitle: string;
  whyItMatters: string;
  studentExample: string;
  items: CvChecklistItem[];
}

export interface CvCategoryProgress {
  id: CvChecklistCategoryId;
  code: string;
  title: string;
  completedCount: number;
  totalCount: number;
  percentage: number;
  isComplete: boolean;
}

export interface CvReadinessProgress {
  completedCount: number;
  totalCount: number;
  percentage: number;
  isComplete: boolean;
  byCategory: Record<CvChecklistCategoryId, CvCategoryProgress>;
}

export const CV_READINESS_CATEGORIES: CvChecklistCategory[] = [
  {
    id: 'A',
    code: 'Section A',
    title: 'Personal and Contact Information',
    subtitle: 'Make it effortless for reviewers to know who you are and reach you.',
    whyItMatters:
      'Reviewers scan the top of your CV in seconds. Clean, accurate contact details prevent missed interview invites and remove clutter like full home street addresses or photos.',
    studentExample:
      'Amina Bello · Lagos, Nigeria · amina.bello@email.com · +234 800 000 0000 · github.com/aminabello',
    items: [
      {
        id: 'a-full-name',
        label: 'Full name written clearly at the top',
        hint: 'Place your full name in bold heading text so it stands out immediately.',
      },
      {
        id: 'a-email',
        label: 'Professional, readable email address',
        hint: 'Use a simple name-based email you check regularly rather than an old nickname handle.',
      },
      {
        id: 'a-phone',
        label: 'Active phone number',
        hint: 'Include your country code (for example +234) if applying to remote or international programmes.',
      },
      {
        id: 'a-location-links',
        label: 'General city/state location and optional LinkedIn, GitHub, or portfolio link',
        hint: 'City and country are enough—you do not need a full residential street address. Check links open cleanly.',
      },
    ],
  },
  {
    id: 'B',
    code: 'Section B',
    title: 'Education',
    subtitle: 'As a student, your academic track is one of your strongest assets.',
    whyItMatters:
      'Scholarship panels, SIWES coordinators, and graduate recruiters verify your university, course, and level first—especially before you have formal full-time work history.',
    studentExample:
      'University of Lagos — B.Sc. Computer Science (Expected 2027) · Relevant coursework: Data Structures, Human-Computer Interaction',
    items: [
      {
        id: 'b-institution',
        label: 'University or school name listed accurately',
        hint: 'Write out your full institution name cleanly rather than unexplained abbreviations.',
      },
      {
        id: 'b-programme',
        label: 'Degree, programme, or course of study included',
        hint: 'State your degree type and discipline clearly (for example, B.Eng. Mechanical Engineering).',
      },
      {
        id: 'b-grad-year',
        label: 'Expected or actual graduation year',
        hint: 'Helps reviewers immediately understand your current academic level (such as 200L or 300L).',
      },
      {
        id: 'b-highlights',
        label: 'Relevant coursework or academic highlights (optional if helpful)',
        hint: 'List 2–4 subjects, lab studios, or strong academic standing directly relevant to the opportunity.',
      },
    ],
  },
  {
    id: 'C',
    code: 'Section C',
    title: 'Skills',
    subtitle: 'Show the practical tools, methods, and strengths you can actually apply.',
    whyItMatters:
      'Focused, grouped skills tell reviewers what you can contribute from week one. Grouping skills clearly beats pasting twenty unrelated buzzwords.',
    studentExample:
      'Tools & Technical: Python, Excel, Figma · Communication & Research: Technical writing, peer facilitation · Languages: English, Yoruba',
    items: [
      {
        id: 'c-technical-role',
        label: 'Technical or role-specific skills grouped clearly',
        hint: 'Tools, software, lab instruments, design tools, or research methods relevant to your target track.',
      },
      {
        id: 'c-transferable',
        label: 'Transferable skills backed by real activities',
        hint: 'Team coordination, public speaking, report writing, or problem-solving you practised in class or clubs.',
      },
      {
        id: 'c-languages',
        label: 'Languages (when relevant to the role or programme)',
        hint: 'Include languages alongside honest proficiency levels (for example, Fluent or Conversational).',
      },
      {
        id: 'c-honesty',
        label: 'Every listed skill is honest and explainable in conversation',
        hint: 'Only list tools or skills you can comfortably demonstrate or discuss in an interview.',
      },
    ],
  },
  {
    id: 'D',
    code: 'Section D',
    title: 'Experience and Activities',
    subtitle: 'You do not need a paid job history—projects, volunteering, and leadership count.',
    whyItMatters:
      'Student reviewers know many undergraduates are applying for their first role. Showing initiative through coursework, societies, volunteering, and hackathons proves reliability and impact.',
    studentExample:
      'Publicity Coordinator, Campus Engineering Society · Designed event schedules and helped grow workshop attendance from 40 to 130 students.',
    items: [
      {
        id: 'd-formal-roles',
        label: 'Internships, SIWES, or part-time roles (included if you have any)',
        hint: 'Skip without worry if you have none yet—use the items below to show real initiative.',
      },
      {
        id: 'd-volunteering',
        label: 'Volunteering and community outreach',
        hint: 'Freshers orientation, peer tutoring, NGO support, and local campus drives all build credible experience.',
      },
      {
        id: 'd-leadership',
        label: 'Student clubs, societies, or leadership roles',
        hint: 'Focus on what you organised, improved, or delivered rather than just listing a title.',
      },
      {
        id: 'd-projects',
        label: 'Academic capstones or personal projects',
        hint: 'Course assignments, prototypes, research briefs, or independent builds count as genuine experience.',
      },
      {
        id: 'd-competitions',
        label: 'Hackathons, case competitions, or hands-on workshops',
        hint: 'Note what your team tackled, your contribution, and the finished outcome.',
      },
    ],
  },
  {
    id: 'E',
    code: 'Section E',
    title: 'Supporting Details',
    subtitle: 'Finish strong with clean formatting and trustworthy proof.',
    whyItMatters:
      'Two candidates with similar skills are often separated by presentation. Readable typography, working portfolio links, and zero typos show respect for the reviewer’s time.',
    studentExample:
      'Saved as FirstName_LastName_CV.pdf · 1 page · Tested all links in an incognito tab.',
    items: [
      {
        id: 'e-certifications',
        label: 'Relevant certifications or completed short courses',
        hint: 'List course title, issuing organisation, and year—prioritise quality over quantity.',
      },
      {
        id: 'e-awards',
        label: 'Awards, scholarships, or academic recognition',
        hint: 'Include competition placements, departmental honours, or merit awards.',
      },
      {
        id: 'e-portfolio',
        label: 'Portfolio, GitHub, or work samples checked and accessible',
        hint: 'Verify every link opens without permission blocks or broken pages.',
      },
      {
        id: 'e-proofread',
        label: 'Clean, consistent formatting and thorough proofreading',
        hint: 'One consistent font hierarchy, clear dates, action verbs, and clean PDF export.',
      },
    ],
  },
];

const VALID_ITEM_IDS = new Set<string>(
  CV_READINESS_CATEGORIES.flatMap((category) => category.items.map((item) => item.id))
);

export const TOTAL_CV_CHECKLIST_ITEMS = VALID_ITEM_IDS.size;

export function sanitizeChecklistIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const entry of raw) {
    if (typeof entry === 'string' && VALID_ITEM_IDS.has(entry) && !seen.has(entry)) {
      seen.add(entry);
      valid.push(entry);
    }
  }
  return valid;
}

export function toggleChecklistId(checkedIds: string[], targetId: string): string[] {
  const clean = sanitizeChecklistIds(checkedIds);
  if (!VALID_ITEM_IDS.has(targetId)) {
    return clean;
  }
  if (clean.includes(targetId)) {
    return clean.filter((id) => id !== targetId);
  }
  return [...clean, targetId];
}

export function calculateCvReadinessProgress(checkedIds: string[]): CvReadinessProgress {
  const cleanSet = new Set(sanitizeChecklistIds(checkedIds));

  const byCategory = {} as Record<CvChecklistCategoryId, CvCategoryProgress>;
  let completedCount = 0;
  let totalCount = 0;

  for (const category of CV_READINESS_CATEGORIES) {
    const catTotal = category.items.length;
    const catCompleted = category.items.filter((item) => cleanSet.has(item.id)).length;
    completedCount += catCompleted;
    totalCount += catTotal;

    byCategory[category.id] = {
      id: category.id,
      code: category.code,
      title: category.title,
      completedCount: catCompleted,
      totalCount: catTotal,
      percentage: catTotal > 0 ? Math.round((catCompleted / catTotal) * 100) : 0,
      isComplete: catTotal > 0 && catCompleted === catTotal,
    };
  }

  const percentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    completedCount,
    totalCount,
    percentage,
    isComplete: totalCount > 0 && completedCount === totalCount,
    byCategory,
  };
}
