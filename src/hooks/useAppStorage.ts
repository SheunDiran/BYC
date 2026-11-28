import { useCallback, useEffect, useState } from 'react';
import type {
  InterestTag,
  OpportunityCategory,
  UserPreferences,
} from '../shared/types.ts';

const PREFS_KEY = 'btc_preferences_v1';
const SAVED_KEY = 'btc_saved_ids_v1';
const READ_UPDATES_KEY = 'btc_read_updates_v1';
const PREP_STATE_KEY = 'btc_prep_state_v1';
const STORAGE_SYNC_EVENT = 'btc-storage-sync';

export interface OpportunityPrepState {
  applied: boolean;
  checkedSkills: string[];
  note: string;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  categories: [],
  tags: [],
  onboardingComplete: false,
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

export function getStoredPreferences(): UserPreferences {
  const parsed = safeReadJson<Partial<UserPreferences>>(PREFS_KEY, DEFAULT_PREFERENCES);
  return {
    categories: Array.isArray(parsed.categories)
      ? (parsed.categories as OpportunityCategory[])
      : [],
    tags: Array.isArray(parsed.tags) ? (parsed.tags as InterestTag[]) : [],
    onboardingComplete: Boolean(parsed.onboardingComplete),
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
  };
}

export function useAppStorage() {
  const [preferences, setPreferencesState] = useState<UserPreferences>(() =>
    getStoredPreferences()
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

  useEffect(() => {
    const syncAll = () => {
      setPreferencesState(getStoredPreferences());
      setSavedIdsState(safeReadJson<string[]>(SAVED_KEY, []));
      setReadUpdateIdsState(safeReadJson<string[]>(READ_UPDATES_KEY, []));
      setPrepMapState(safeReadJson<Record<string, OpportunityPrepState>>(PREP_STATE_KEY, {}));
    };

    const handleStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        [PREFS_KEY, SAVED_KEY, READ_UPDATES_KEY, PREP_STATE_KEY].includes(e.key)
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

  const clearPreferences = useCallback(() => {
    const cleared: UserPreferences = {
      categories: [],
      tags: [],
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
    (id: string): OpportunityPrepState =>
      prepMap[id] || { applied: false, checkedSkills: [], note: '' },
    [prepMap]
  );

  const toggleApplied = useCallback((id: string) => {
    const current = safeReadJson<Record<string, OpportunityPrepState>>(PREP_STATE_KEY, {});
    const prev = current[id] || { applied: false, checkedSkills: [], note: '' };
    const nextMap = {
      ...current,
      [id]: { ...prev, applied: !prev.applied },
    };
    safeWriteJson(PREP_STATE_KEY, nextMap);
    setPrepMapState(nextMap);
  }, []);

  const toggleSkillCheck = useCallback((id: string, skill: string) => {
    const current = safeReadJson<Record<string, OpportunityPrepState>>(PREP_STATE_KEY, {});
    const prev = current[id] || { applied: false, checkedSkills: [], note: '' };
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
    const prev = current[id] || { applied: false, checkedSkills: [], note: '' };
    const nextMap = {
      ...current,
      [id]: { ...prev, note },
    };
    safeWriteJson(PREP_STATE_KEY, nextMap);
    setPrepMapState(nextMap);
  }, []);

  return {
    preferences,
    savePreferences,
    clearPreferences,
    resetOnboarding,
    savedIds,
    toggleSavedId,
    clearSaved,
    readUpdateIds,
    markUpdateRead,
    markAllUpdatesRead,
    prepMap,
    getPrepState,
    toggleApplied,
    toggleSkillCheck,
    setPrepNote,
  };
}
