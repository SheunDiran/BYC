import { useCallback, useEffect, useState } from 'react';
import { sanitizeChecklistIds, toggleChecklistId } from '../lib/cvReadiness.ts';
import type {
  InterestTag,
  OpportunityCategory,
  PublicStudentUser,
  ReminderWindowDays,
  StudentProfile,
  TrackerStatus,
  UserPreferences,
} from '../shared/types.ts';

const PREFS_KEY = 'btc_preferences_v1';
const PROFILE_KEY = 'btc_student_profile_v1';
const SAVED_KEY = 'btc_saved_ids_v1';
const READ_UPDATES_KEY = 'btc_read_updates_v1';
const PREP_STATE_KEY = 'btc_prep_state_v1';
const NEWSLETTER_KEY = 'btc_newsletter_email_v1';
const INTRO_SEEN_KEY = 'btc_intro_seen_v1';
const CV_READINESS_KEY = 'btc_cv_readiness_v1';
const RECENTLY_VIEWED_KEY = 'btc_recently_viewed_v1';
const RECENT_SEARCHES_KEY = 'btc_recent_searches_v1';
const STORAGE_SYNC_EVENT = 'btc-storage-sync';

export interface OpportunityPrepState {
  applied: boolean;
  trackerStatus: TrackerStatus;
  reminderSet: boolean;
  checkedSkills: string[];
  note: string;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  categories: [],
  tags: [],
  interests: [],
  customInterests: [],
  onboardingComplete: false,
  onboardingStep: 1,
  emailDigestEnabled: false,
  pushRemindersEnabled: false,
  reminderIntervals: [7, 3, 1],
  updatedAt: null,
};

const DEFAULT_PROFILE: StudentProfile = {
  name: '',
  email: '',
  institution: '',
  institutionId: '',
  institutionCountry: '',
  institutionState: '',
  institutionCity: '',
  country: '',
  state: '',
  city: '',
  course: '',
  academicLevel: '',
  location: '',
  skills: [],
  experienceAreas: '',
  workExperience: '',
  volunteeringExperience: '',
  leadershipExperience: '',
  projectsCompleted: '',
  certifications: '',
  achievements: '',
  portfolioLinks: '',
  careerInterests: '',
  aiConsentGranted: false,
  updatedAt: null,
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(STORAGE_SYNC_EVENT, { detail: { key } }));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function normalizePrepEntry(raw?: Partial<OpportunityPrepState>): OpportunityPrepState {
  const applied = Boolean(raw?.applied);
  const trackerStatus: TrackerStatus = raw?.trackerStatus
    ? raw.trackerStatus
    : applied
      ? 'Applied'
      : 'Interested';
  return {
    applied: trackerStatus === 'Applied' || applied,
    trackerStatus,
    reminderSet: Boolean(raw?.reminderSet),
    checkedSkills: Array.isArray(raw?.checkedSkills) ? raw.checkedSkills : [],
    note: typeof raw?.note === 'string' ? raw.note : '',
  };
}

export function getStoredPreferences(): UserPreferences {
  const parsed = safeReadJson<Partial<UserPreferences>>(PREFS_KEY, DEFAULT_PREFERENCES);
  const reminderIntervals: ReminderWindowDays[] = Array.isArray(parsed.reminderIntervals)
    ? (parsed.reminderIntervals.filter((n): n is ReminderWindowDays => n === 7 || n === 3 || n === 1))
    : [7, 3, 1];
  return {
    categories: Array.isArray(parsed.categories)
      ? (parsed.categories as OpportunityCategory[])
      : [],
    tags: Array.isArray(parsed.tags) ? (parsed.tags as InterestTag[]) : [],
    interests: Array.isArray(parsed.interests)
      ? parsed.interests.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : [],
    customInterests: Array.isArray(parsed.customInterests)
      ? parsed.customInterests.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : [],
    onboardingComplete: Boolean(parsed.onboardingComplete),
    onboardingStep:
      typeof parsed.onboardingStep === 'number' &&
      parsed.onboardingStep >= 1 &&
      parsed.onboardingStep <= 5
        ? parsed.onboardingStep
        : 1,
    emailDigestEnabled: Boolean(parsed.emailDigestEnabled),
    pushRemindersEnabled: Boolean(parsed.pushRemindersEnabled),
    reminderIntervals,
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
  };
}

export function getStoredProfile(): StudentProfile {
  const parsed = safeReadJson<Partial<StudentProfile>>(PROFILE_KEY, DEFAULT_PROFILE);
  return {
    name: typeof parsed.name === 'string' ? parsed.name : '',
    email: typeof parsed.email === 'string' ? parsed.email : '',
    institution: typeof parsed.institution === 'string' ? parsed.institution : '',
    institutionId: typeof parsed.institutionId === 'string' ? parsed.institutionId : '',
    institutionCountry:
      typeof parsed.institutionCountry === 'string' ? parsed.institutionCountry : '',
    institutionState:
      typeof parsed.institutionState === 'string' ? parsed.institutionState : '',
    institutionCity:
      typeof parsed.institutionCity === 'string' ? parsed.institutionCity : '',
    country: typeof parsed.country === 'string' ? parsed.country : '',
    state: typeof parsed.state === 'string' ? parsed.state : '',
    city: typeof parsed.city === 'string' ? parsed.city : '',
    course: typeof parsed.course === 'string' ? parsed.course : '',
    academicLevel: typeof parsed.academicLevel === 'string' ? parsed.academicLevel : '',
    location: typeof parsed.location === 'string' ? parsed.location : '',
    skills: Array.isArray(parsed.skills) ? parsed.skills : [],
    experienceAreas:
      typeof parsed.experienceAreas === 'string' ? parsed.experienceAreas : '',
    workExperience: typeof parsed.workExperience === 'string' ? parsed.workExperience : '',
    volunteeringExperience:
      typeof parsed.volunteeringExperience === 'string' ? parsed.volunteeringExperience : '',
    leadershipExperience:
      typeof parsed.leadershipExperience === 'string' ? parsed.leadershipExperience : '',
    projectsCompleted:
      typeof parsed.projectsCompleted === 'string' ? parsed.projectsCompleted : '',
    certifications: typeof parsed.certifications === 'string' ? parsed.certifications : '',
    achievements: typeof parsed.achievements === 'string' ? parsed.achievements : '',
    portfolioLinks: typeof parsed.portfolioLinks === 'string' ? parsed.portfolioLinks : '',
    careerInterests:
      typeof parsed.careerInterests === 'string' ? parsed.careerInterests : '',
    aiConsentGranted: Boolean(parsed.aiConsentGranted),
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
  };
}

export function useAppStorage() {
  const [preferences, setPreferencesState] = useState<UserPreferences>(() =>
    getStoredPreferences()
  );
  const [profile, setProfileState] = useState<StudentProfile>(() =>
    getStoredProfile()
  );
  const [savedIds, setSavedIdsState] = useState<string[]>(() =>
    safeReadJson<string[]>(SAVED_KEY, [])
  );
  const [readUpdateIds, setReadUpdateIdsState] = useState<string[]>(() =>
    safeReadJson<string[]>(READ_UPDATES_KEY, [])
  );
  const [prepMap, setPrepMapState] = useState<Record<string, OpportunityPrepState>>(() =>
    safeReadJson<Record<string, OpportunityPrepState>>(PREP_STATE_KEY, {})
  );
  const [newsletterEmail, setNewsletterEmailState] = useState<string>(() =>
    safeReadJson<string>(NEWSLETTER_KEY, '')
  );
  const [hasSeenIntro, setHasSeenIntroState] = useState<boolean>(() =>
    safeReadJson<boolean>(INTRO_SEEN_KEY, false)
  );
  const [cvChecklistIds, setCvChecklistIdsState] = useState<string[]>(() =>
    sanitizeChecklistIds(safeReadJson<unknown>(CV_READINESS_KEY, []))
  );
  const [recentlyViewedIds, setRecentlyViewedIdsState] = useState<string[]>(() =>
    safeReadJson<string[]>(RECENTLY_VIEWED_KEY, [])
  );
  const [recentSearches, setRecentSearchesState] = useState<string[]>(() =>
    safeReadJson<string[]>(RECENT_SEARCHES_KEY, [])
  );

  useEffect(() => {
    const syncAll = () => {
      setPreferencesState(getStoredPreferences());
      setProfileState(getStoredProfile());
      setSavedIdsState(safeReadJson<string[]>(SAVED_KEY, []));
      setReadUpdateIdsState(safeReadJson<string[]>(READ_UPDATES_KEY, []));
      setPrepMapState(safeReadJson<Record<string, OpportunityPrepState>>(PREP_STATE_KEY, {}));
      setNewsletterEmailState(safeReadJson<string>(NEWSLETTER_KEY, ''));
      setHasSeenIntroState(safeReadJson<boolean>(INTRO_SEEN_KEY, false));
      setCvChecklistIdsState(
        sanitizeChecklistIds(safeReadJson<unknown>(CV_READINESS_KEY, []))
      );
      setRecentlyViewedIdsState(safeReadJson<string[]>(RECENTLY_VIEWED_KEY, []));
      setRecentSearchesState(safeReadJson<string[]>(RECENT_SEARCHES_KEY, []));
    };

    const handleStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        [
          PREFS_KEY,
          PROFILE_KEY,
          SAVED_KEY,
          READ_UPDATES_KEY,
          PREP_STATE_KEY,
          NEWSLETTER_KEY,
          INTRO_SEEN_KEY,
          CV_READINESS_KEY,
          RECENTLY_VIEWED_KEY,
          RECENT_SEARCHES_KEY,
        ].includes(e.key)
      ) {
        syncAll();
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener(STORAGE_SYNC_EVENT, syncAll);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(STORAGE_SYNC_EVENT, syncAll);
    };
  }, []);

  const savePreferences = useCallback((next: Partial<UserPreferences>) => {
    const current = getStoredPreferences();
    const updated: UserPreferences = {
      ...current,
      ...next,
      updatedAt: new Date().toISOString(),
    };
    safeWriteJson(PREFS_KEY, updated);
    setPreferencesState(updated);
  }, []);

  const toggleReminderInterval = useCallback((days: ReminderWindowDays) => {
    const current = getStoredPreferences();
    const exists = current.reminderIntervals.includes(days);
    const nextIntervals = exists
      ? current.reminderIntervals.filter((d) => d !== days)
      : ([...current.reminderIntervals, days].sort((a, b) => b - a) as ReminderWindowDays[]);
    const updated: UserPreferences = {
      ...current,
      reminderIntervals: nextIntervals,
      updatedAt: new Date().toISOString(),
    };
    safeWriteJson(PREFS_KEY, updated);
    setPreferencesState(updated);
  }, []);

  const saveProfile = useCallback((next: Partial<StudentProfile>) => {
    const current = getStoredProfile();
    const updated: StudentProfile = {
      ...current,
      ...next,
      updatedAt: new Date().toISOString(),
    };
    safeWriteJson(PROFILE_KEY, updated);
    setProfileState(updated);
  }, []);

  const clearProfile = useCallback(() => {
    safeWriteJson(PROFILE_KEY, DEFAULT_PROFILE);
    setProfileState(DEFAULT_PROFILE);
  }, []);

  const clearPreferences = useCallback(() => {
    const current = getStoredPreferences();
    const cleared: UserPreferences = {
      ...current,
      categories: [],
      tags: [],
      interests: [],
      customInterests: [],
      onboardingComplete: true,
      updatedAt: new Date().toISOString(),
    };
    safeWriteJson(PREFS_KEY, cleared);
    setPreferencesState(cleared);
  }, []);

  const resetOnboarding = useCallback(() => {
    safeWriteJson(PREFS_KEY, DEFAULT_PREFERENCES);
    setPreferencesState(DEFAULT_PREFERENCES);
  }, []);

  const applyServerStudentProfile = useCallback((user: PublicStudentUser) => {
    const currentPrefs = getStoredPreferences();
    const nextPrefs: UserPreferences = {
      ...currentPrefs,
      interests: user.profile.interests || [],
      customInterests: user.profile.custom_interests || [],
      onboardingComplete: Boolean(user.profile.onboarding_completed),
      onboardingStep: user.profile.onboarding_step || 1,
      updatedAt: new Date().toISOString(),
    };
    safeWriteJson(PREFS_KEY, nextPrefs);
    setPreferencesState(nextPrefs);

    const currentProf = getStoredProfile();
    const locationParts = [
      user.profile.location_city,
      user.profile.location_state,
      user.profile.location_country,
    ].filter(Boolean);
    const nextProf: StudentProfile = {
      ...currentProf,
      name: user.full_name || currentProf.name,
      email: user.email || currentProf.email,
      institution: user.profile.institution || '',
      institutionId: user.profile.institution_id || '',
      institutionCountry: user.profile.institution_country || '',
      institutionState: user.profile.institution_state || '',
      institutionCity: user.profile.institution_city || '',
      country: user.profile.location_country || '',
      state: user.profile.location_state || '',
      city: user.profile.location_city || '',
      location: locationParts.join(', ') || currentProf.location,
      course: user.profile.course || currentProf.course,
      academicLevel: user.profile.academic_level || currentProf.academicLevel,
      skills: user.profile.skills?.length ? user.profile.skills : currentProf.skills,
      careerInterests: user.profile.career_interests || currentProf.careerInterests,
      updatedAt: new Date().toISOString(),
    };
    safeWriteJson(PROFILE_KEY, nextProf);
    setProfileState(nextProf);
  }, []);

  const toggleSavedId = useCallback((id: string) => {
    const current = safeReadJson<string[]>(SAVED_KEY, []);
    const exists = current.includes(id);
    const next = exists ? current.filter((item) => item !== id) : [id, ...current];
    safeWriteJson(SAVED_KEY, next);
    setSavedIdsState(next);
    return !exists;
  }, []);

  const clearSaved = useCallback(() => {
    safeWriteJson(SAVED_KEY, []);
    setSavedIdsState([]);
  }, []);

  const markUpdateRead = useCallback((id: string) => {
    const current = safeReadJson<string[]>(READ_UPDATES_KEY, []);
    if (!current.includes(id)) {
      const next = [id, ...current].slice(0, 200);
      safeWriteJson(READ_UPDATES_KEY, next);
      setReadUpdateIdsState(next);
    }
  }, []);

  const markAllUpdatesRead = useCallback((ids: string[]) => {
    const current = safeReadJson<string[]>(READ_UPDATES_KEY, []);
    const merged = Array.from(new Set([...ids, ...current])).slice(0, 200);
    safeWriteJson(READ_UPDATES_KEY, merged);
    setReadUpdateIdsState(merged);
  }, []);

  const getPrepState = useCallback(
    (id: string): OpportunityPrepState => normalizePrepEntry(prepMap[id]),
    [prepMap]
  );

  const setTrackerStatus = useCallback((id: string, trackerStatus: TrackerStatus) => {
    const current = safeReadJson<Record<string, OpportunityPrepState>>(PREP_STATE_KEY, {});
    const prev = normalizePrepEntry(current[id]);
    const nextMap = {
      ...current,
      [id]: {
        ...prev,
        trackerStatus,
        applied: trackerStatus === 'Applied' || trackerStatus === 'Completed',
      },
    };
    safeWriteJson(PREP_STATE_KEY, nextMap);
    setPrepMapState(nextMap);
  }, []);

  const toggleApplied = useCallback((id: string) => {
    const current = safeReadJson<Record<string, OpportunityPrepState>>(PREP_STATE_KEY, {});
    const prev = normalizePrepEntry(current[id]);
    const nextApplied = !prev.applied;
    const nextMap = {
      ...current,
      [id]: {
        ...prev,
        applied: nextApplied,
        trackerStatus: nextApplied ? ('Applied' as const) : ('Preparing' as const),
      },
    };
    safeWriteJson(PREP_STATE_KEY, nextMap);
    setPrepMapState(nextMap);
  }, []);

  const toggleReminder = useCallback((id: string) => {
    const current = safeReadJson<Record<string, OpportunityPrepState>>(PREP_STATE_KEY, {});
    const prev = normalizePrepEntry(current[id]);
    const nextMap = {
      ...current,
      [id]: { ...prev, reminderSet: !prev.reminderSet },
    };
    safeWriteJson(PREP_STATE_KEY, nextMap);
    setPrepMapState(nextMap);
  }, []);

  const toggleSkillCheck = useCallback((id: string, skill: string) => {
    const current = safeReadJson<Record<string, OpportunityPrepState>>(PREP_STATE_KEY, {});
    const prev = normalizePrepEntry(current[id]);
    const exists = prev.checkedSkills.includes(skill);
    const nextSkills = exists
      ? prev.checkedSkills.filter((s) => s !== skill)
      : [...prev.checkedSkills, skill];
    const nextMap = {
      ...current,
      [id]: { ...prev, checkedSkills: nextSkills },
    };
    safeWriteJson(PREP_STATE_KEY, nextMap);
    setPrepMapState(nextMap);
  }, []);

  const setPrepNote = useCallback((id: string, note: string) => {
    const current = safeReadJson<Record<string, OpportunityPrepState>>(PREP_STATE_KEY, {});
    const prev = normalizePrepEntry(current[id]);
    const nextMap = {
      ...current,
      [id]: { ...prev, note },
    };
    safeWriteJson(PREP_STATE_KEY, nextMap);
    setPrepMapState(nextMap);
  }, []);

  const setNewsletterEmail = useCallback((email: string) => {
    safeWriteJson(NEWSLETTER_KEY, email);
    setNewsletterEmailState(email);
  }, []);

  const markIntroSeen = useCallback(() => {
    safeWriteJson(INTRO_SEEN_KEY, true);
    setHasSeenIntroState(true);
  }, []);

  const resetIntroSeen = useCallback(() => {
    safeWriteJson(INTRO_SEEN_KEY, false);
    setHasSeenIntroState(false);
  }, []);

  const toggleCvChecklistItem = useCallback((id: string) => {
    const current = sanitizeChecklistIds(safeReadJson<unknown>(CV_READINESS_KEY, []));
    const next = toggleChecklistId(current, id);
    safeWriteJson(CV_READINESS_KEY, next);
    setCvChecklistIdsState(next);
  }, []);

  const resetCvChecklist = useCallback(() => {
    safeWriteJson(CV_READINESS_KEY, []);
    setCvChecklistIdsState([]);
  }, []);

  const restoreCvChecklist = useCallback((ids: string[]) => {
    const clean = sanitizeChecklistIds(ids);
    safeWriteJson(CV_READINESS_KEY, clean);
    setCvChecklistIdsState(clean);
  }, []);

  const recordRecentlyViewed = useCallback((id: string) => {
    if (!id) return;
    const current = safeReadJson<string[]>(RECENTLY_VIEWED_KEY, []);
    const next = [id, ...current.filter((item) => item !== id)].slice(0, 8);
    safeWriteJson(RECENTLY_VIEWED_KEY, next);
    setRecentlyViewedIdsState(next);
  }, []);

  const clearRecentlyViewed = useCallback(() => {
    safeWriteJson(RECENTLY_VIEWED_KEY, []);
    setRecentlyViewedIdsState([]);
  }, []);

  const recordRecentSearch = useCallback((rawTerm: string) => {
    const term = rawTerm.trim();
    if (term.length < 2) return;
    const current = safeReadJson<string[]>(RECENT_SEARCHES_KEY, []);
    const next = [
      term,
      ...current.filter((item) => item.toLowerCase() !== term.toLowerCase()),
    ].slice(0, 5);
    safeWriteJson(RECENT_SEARCHES_KEY, next);
    setRecentSearchesState(next);
  }, []);

  const removeRecentSearch = useCallback((term: string) => {
    const current = safeReadJson<string[]>(RECENT_SEARCHES_KEY, []);
    const next = current.filter((item) => item.toLowerCase() !== term.toLowerCase());
    safeWriteJson(RECENT_SEARCHES_KEY, next);
    setRecentSearchesState(next);
  }, []);

  const clearRecentSearches = useCallback(() => {
    safeWriteJson(RECENT_SEARCHES_KEY, []);
    setRecentSearchesState([]);
  }, []);

  return {
    preferences,
    savePreferences,
    toggleReminderInterval,
    clearPreferences,
    resetOnboarding,
    applyServerStudentProfile,
    profile,
    saveProfile,
    clearProfile,
    savedIds,
    toggleSavedId,
    clearSaved,
    readUpdateIds,
    markUpdateRead,
    markAllUpdatesRead,
    prepMap,
    getPrepState,
    setTrackerStatus,
    toggleApplied,
    toggleReminder,
    toggleSkillCheck,
    setPrepNote,
    newsletterEmail,
    setNewsletterEmail,
    hasSeenIntro,
    markIntroSeen,
    resetIntroSeen,
    cvChecklistIds,
    toggleCvChecklistItem,
    resetCvChecklist,
    restoreCvChecklist,
    recentlyViewedIds,
    recordRecentlyViewed,
    clearRecentlyViewed,
    recentSearches,
    recordRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  };
}
