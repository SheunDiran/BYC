import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  ChannelConfig,
  CuratedContentRecord,
  EmailFrequency,
  Opportunity,
  SeasonalConfig,
  SourceRegistryEntry,
  WaitlistStatus,
} from '../shared/types.ts';

const isPlaceholderConfig =
  !firebaseConfig?.projectId ||
  firebaseConfig.projectId === 'remixed-project-id' ||
  !firebaseConfig?.firestoreDatabaseId ||
  firebaseConfig.firestoreDatabaseId === 'remixed-firestore-database-id';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<boolean> {
  if (isPlaceholderConfig) return false;
  if (connectionTested) return true;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (client is offline).');
    }
    return false;
  }
}

if (typeof window !== 'undefined') {
  void testFirestoreConnection();
  void getRedirectResult(auth).catch(() => {});
}

function clampString(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function sanitizeSafeDocId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return clean || `doc-${Date.now()}`;
}

export const AUTHORIZED_ADMIN_EMAIL = 'oluwaseunoyediran641@gmail.com';

export function isAuthorizedAdminFirebaseUser(user: FirebaseUser | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.trim().toLowerCase() === AUTHORIZED_ADMIN_EMAIL;
}

export async function signInWithGooglePopup(): Promise<FirebaseUser | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error(
        `This domain (${typeof window !== 'undefined' ? window.location.hostname : 'current host'}) is not yet authorized in Firebase Authentication. Add it under Firebase Console -> Authentication -> Settings -> Authorized domains.`
      );
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Google sign-in was cancelled before finishing.');
    }
    throw err;
  }
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export function subscribeFirebaseAuth(
  cb: (user: FirebaseUser | null) => void
): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function saveWaitlistSubscriberToFirestore(input: {
  id: string;
  full_name: string;
  email: string;
  institution?: string;
  country?: string;
  state?: string;
  city?: string;
  categories?: string[];
  interests?: string[];
  marketing_consent: boolean;
  source?: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (isPlaceholderConfig) {
    return { ok: false, error: 'Firebase configuration is missing.' };
  }
  const docId = sanitizeSafeDocId(input.id);
  const path = `waitlist_subscribers/${docId}`;
  const cleanCategories = Array.from(
    new Set((input.categories || []).map((c) => clampString(c, 64)).filter(Boolean))
  ).slice(0, 20);
  const cleanInterests = Array.from(
    new Set((input.interests || []).map((i) => clampString(i, 64)).filter(Boolean))
  ).slice(0, 30);
  try {
    await setDoc(doc(db, 'waitlist_subscribers', docId), {
      id: docId,
      full_name: clampString(input.full_name, 120),
      email: clampString(input.email, 180).toLowerCase(),
      institution: clampString(input.institution, 180),
      country: clampString(input.country, 100),
      state: clampString(input.state, 100),
      city: clampString(input.city, 100),
      categories: cleanCategories,
      interests: cleanInterests,
      marketing_consent: Boolean(input.marketing_consent),
      status: 'active',
      source: clampString(input.source || 'landing_waitlist', 80) || 'landing_waitlist',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, id: docId };
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message : String(error);
    try {
      handleFirestoreError(error, OperationType.CREATE, path);
    } catch {
      return { ok: false, error: rawMsg };
    }
  }
}

export async function saveNewsletterSubscriberToFirestore(input: {
  id: string;
  first_name: string;
  email: string;
  categories?: string[];
  interests?: string[];
  location?: string;
  frequency?: EmailFrequency;
  source?: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (isPlaceholderConfig) {
    return { ok: false, error: 'Firebase configuration is missing.' };
  }
  const docId = sanitizeSafeDocId(input.id);
  const path = `newsletter_subscribers/${docId}`;
  const cleanCategories = Array.from(
    new Set((input.categories || []).map((c) => clampString(c, 64)).filter(Boolean))
  ).slice(0, 20);
  const cleanInterests = Array.from(
    new Set((input.interests || []).map((i) => clampString(i, 64)).filter(Boolean))
  ).slice(0, 30);
  const freq: EmailFrequency =
    input.frequency === 'deadlines' || input.frequency === 'instant'
      ? input.frequency
      : 'weekly';
  try {
    await setDoc(doc(db, 'newsletter_subscribers', docId), {
      id: docId,
      first_name: clampString(input.first_name, 80) || 'Student',
      email: clampString(input.email, 180).toLowerCase(),
      consent: true,
      categories: cleanCategories,
      interests: cleanInterests,
      location: clampString(input.location || '', 120),
      frequency: freq,
      verified: false,
      source: clampString(input.source || 'newsletter_card', 80) || 'newsletter_card',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, id: docId };
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message : String(error);
    try {
      handleFirestoreError(error, OperationType.CREATE, path);
    } catch {
      return { ok: false, error: rawMsg };
    }
  }
}

export async function updateWaitlistSubscriberStatusInFirestore(
  id: string,
  status: WaitlistStatus
): Promise<void> {
  if (isPlaceholderConfig) return;
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Sign in with your verified admin Google account to update cloud records.');
  }
  const docId = sanitizeSafeDocId(id);
  const path = `waitlist_subscribers/${docId}`;
  try {
    await updateDoc(doc(db, 'waitlist_subscribers', docId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncStudentProfileToFirestore(input: {
  full_name: string;
  interests: string[];
  custom_interests: string[];
  institution: string;
  institution_id: string;
  institution_country: string;
  institution_state: string;
  institution_city: string;
  location_country: string;
  location_state: string;
  location_city: string;
  saved_ids: string[];
  onboarding_completed: boolean;
  onboarding_step: number;
}): Promise<boolean> {
  if (isPlaceholderConfig) return false;
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;

  const uid = sanitizeSafeDocId(user.uid);
  const path = `student_profiles/${uid}`;
  const cleanInterests = Array.from(new Set(input.interests.map((s) => clampString(s, 80)).filter(Boolean))).slice(0, 25);
  const cleanCustom = Array.from(new Set(input.custom_interests.map((s) => clampString(s, 80)).filter(Boolean))).slice(0, 15);
  const cleanSaved = Array.from(new Set(input.saved_ids.map((s) => clampString(s, 120)).filter(Boolean))).slice(0, 150);

  try {
    const existingSnap = await getDoc(doc(db, 'student_profiles', uid));
    if (existingSnap.exists()) {
      await updateDoc(doc(db, 'student_profiles', uid), {
        full_name: clampString(input.full_name || user.displayName || '', 120),
        interests: cleanInterests,
        custom_interests: cleanCustom,
        institution: clampString(input.institution, 180),
        institution_id: clampString(input.institution_id, 80),
        institution_country: clampString(input.institution_country, 100),
        institution_state: clampString(input.institution_state, 100),
        institution_city: clampString(input.institution_city, 100),
        location_country: clampString(input.location_country, 100),
        location_state: clampString(input.location_state, 100),
        location_city: clampString(input.location_city, 100),
        saved_ids: cleanSaved,
        onboarding_completed: Boolean(input.onboarding_completed),
        onboarding_step: Math.min(5, Math.max(1, Number(input.onboarding_step) || 1)),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'student_profiles', uid), {
        uid,
        full_name: clampString(input.full_name || user.displayName || '', 120),
        email: clampString(user.email || '', 180).toLowerCase(),
        interests: cleanInterests,
        custom_interests: cleanCustom,
        institution: clampString(input.institution, 180),
        institution_id: clampString(input.institution_id, 80),
        institution_country: clampString(input.institution_country, 100),
        institution_state: clampString(input.institution_state, 100),
        institution_city: clampString(input.institution_city, 100),
        location_country: clampString(input.location_country, 100),
        location_state: clampString(input.location_state, 100),
        location_city: clampString(input.location_city, 100),
        saved_ids: cleanSaved,
        onboarding_completed: Boolean(input.onboarding_completed),
        onboarding_step: Math.min(5, Math.max(1, Number(input.onboarding_step) || 1)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CloudWaitlistDoc {
  id: string;
  full_name: string;
  email: string;
  institution: string;
  country: string;
  state: string;
  city: string;
  categories: string[];
  interests: string[];
  marketing_consent: boolean;
  status: WaitlistStatus;
  source: string;
  createdAtIso: string;
}

export interface CloudStudentProfileDoc {
  uid: string;
  full_name: string;
  email: string;
  interests: string[];
  custom_interests: string[];
  institution: string;
  location_country: string;
  location_state: string;
  location_city: string;
  onboarding_completed: boolean;
}

export interface CloudNewsletterDoc {
  id: string;
  first_name: string;
  email: string;
  consent: boolean;
  categories: string[];
  interests: string[];
  location: string;
  frequency: EmailFrequency;
  verified: boolean;
  source: string;
  createdAtIso: string;
}

export async function fetchAdminFirestoreAnalyticsData(): Promise<{
  waitlist: CloudWaitlistDoc[];
  profiles: CloudStudentProfileDoc[];
  newsletter: CloudNewsletterDoc[];
}> {
  if (isPlaceholderConfig) {
    return { waitlist: [], profiles: [], newsletter: [] };
  }
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Sign in with your verified admin Google account to load cloud records.');
  }

  let waitlist: CloudWaitlistDoc[] = [];
  let profiles: CloudStudentProfileDoc[] = [];
  let newsletter: CloudNewsletterDoc[] = [];

  try {
    const wq = query(
      collection(db, 'waitlist_subscribers'),
      orderBy('createdAt', 'desc'),
      limit(250)
    );
    const wSnap = await getDocs(wq);
    waitlist = wSnap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt as { toDate?: () => Date } | undefined;
      return {
        id: String(data.id || d.id),
        full_name: String(data.full_name || ''),
        email: String(data.email || ''),
        institution: String(data.institution || ''),
        country: String(data.country || ''),
        state: String(data.state || ''),
        city: String(data.city || ''),
        categories: Array.isArray(data.categories) ? data.categories.map((c) => String(c)) : [],
        interests: Array.isArray(data.interests) ? data.interests.map((i) => String(i)) : [],
        marketing_consent: Boolean(data.marketing_consent),
        status: (data.status as WaitlistStatus) || 'active',
        source: String(data.source || 'landing_waitlist'),
        createdAtIso: ts?.toDate ? ts.toDate().toISOString() : new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'waitlist_subscribers');
  }

  try {
    const pq = query(
      collection(db, 'student_profiles'),
      orderBy('updatedAt', 'desc'),
      limit(250)
    );
    const pSnap = await getDocs(pq);
    profiles = pSnap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        full_name: String(data.full_name || ''),
        email: String(data.email || ''),
        interests: Array.isArray(data.interests) ? data.interests : [],
        custom_interests: Array.isArray(data.custom_interests) ? data.custom_interests : [],
        institution: String(data.institution || ''),
        location_country: String(data.location_country || ''),
        location_state: String(data.location_state || ''),
        location_city: String(data.location_city || ''),
        onboarding_completed: Boolean(data.onboarding_completed),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'student_profiles');
  }

  try {
    const nq = query(
      collection(db, 'newsletter_subscribers'),
      orderBy('createdAt', 'desc'),
      limit(250)
    );
    const nSnap = await getDocs(nq);
    newsletter = nSnap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt as { toDate?: () => Date } | undefined;
      return {
        id: String(data.id || d.id),
        first_name: String(data.first_name || 'Student'),
        email: String(data.email || ''),
        consent: Boolean(data.consent),
        categories: Array.isArray(data.categories) ? data.categories.map((c) => String(c)) : [],
        interests: Array.isArray(data.interests) ? data.interests.map((i) => String(i)) : [],
        location: String(data.location || ''),
        frequency:
          data.frequency === 'deadlines' || data.frequency === 'instant'
            ? data.frequency
            : 'weekly',
        verified: Boolean(data.verified),
        source: String(data.source || 'newsletter_card'),
        createdAtIso: ts?.toDate ? ts.toDate().toISOString() : new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'newsletter_subscribers');
  }

  return { waitlist, profiles, newsletter };
}

export async function fetchSeasonalConfigFromFirestore(): Promise<SeasonalConfig | null> {
  if (isPlaceholderConfig) return null;
  try {
    const snap = await getDoc(doc(db, 'seasonal_config', 'december'));
    if (!snap.exists()) return null;
    const d = snap.data();
    const ts = d.updatedAt as { toDate?: () => Date } | undefined;
    return {
      december_mode_enabled: Boolean(d.december_mode_enabled),
      headline: String(d.headline || 'December at Beyond the Classroom'),
      intro: String(d.intro || ''),
      show_countdown: d.show_countdown !== false,
      show_santas_picks: d.show_santas_picks !== false,
      show_december_events: d.show_december_events !== false,
      updated_at: ts?.toDate ? ts.toDate().toISOString() : new Date().toISOString(),
      updated_by: String(d.updatedBy || 'Admin'),
    };
  } catch {
    return null;
  }
}

export async function saveSeasonalConfigToFirestore(cfg: {
  december_mode_enabled: boolean;
  headline: string;
  intro: string;
  show_countdown: boolean;
  show_santas_picks: boolean;
  show_december_events: boolean;
}): Promise<void> {
  if (isPlaceholderConfig) return;
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Sign in with your verified admin Google account to save cloud settings.');
  }
  const path = 'seasonal_config/december';
  try {
    await setDoc(doc(db, 'seasonal_config', 'december'), {
      id: 'december',
      december_mode_enabled: Boolean(cfg.december_mode_enabled),
      headline: clampString(cfg.headline, 120) || 'December at Beyond the Classroom',
      intro: clampString(cfg.intro, 320) || 'Verified student opportunities for December.',
      show_countdown: Boolean(cfg.show_countdown),
      show_santas_picks: Boolean(cfg.show_santas_picks),
      show_december_events: Boolean(cfg.show_december_events),
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchChannelConfigFromFirestore(): Promise<ChannelConfig | null> {
  if (isPlaceholderConfig) return null;
  try {
    const snap = await getDoc(doc(db, 'channel_config', 'public'));
    if (!snap.exists()) return null;
    const d = snap.data();
    const ts = d.updatedAt as { toDate?: () => Date } | undefined;
    return {
      whatsapp_digits: String(d.whatsapp_digits || '').replace(/\D/g, '').slice(0, 16),
      whatsapp_channel_url: String(d.whatsapp_channel_url || ''),
      x_handle: String(d.x_handle || ''),
      x_url: String(d.x_url || ''),
      community_tagline: String(d.community_tagline || ''),
      updated_at: ts?.toDate ? ts.toDate().toISOString() : undefined,
      updated_by: String(d.updatedBy || 'Admin'),
    };
  } catch {
    return null;
  }
}

export async function saveChannelConfigToFirestore(cfg: ChannelConfig): Promise<void> {
  if (isPlaceholderConfig) return;
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Sign in with your verified admin Google account to save cloud channels.');
  }
  const path = 'channel_config/public';
  try {
    await setDoc(doc(db, 'channel_config', 'public'), {
      id: 'public',
      whatsapp_digits: clampString(cfg.whatsapp_digits.replace(/\D/g, ''), 20),
      whatsapp_channel_url: clampString(cfg.whatsapp_channel_url, 300),
      x_handle: clampString(cfg.x_handle, 60),
      x_url: clampString(cfg.x_url, 300),
      community_tagline: clampString(cfg.community_tagline, 240),
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCloudOpportunitiesFromFirestore(): Promise<Partial<Opportunity>[]> {
  if (isPlaceholderConfig) return [];
  try {
    const q = query(
      collection(db, 'opportunities'),
      where('status', '==', 'published'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          slug: String(data.slug || d.id),
          title: String(data.title || ''),
          category: String(data.category || 'Other Opportunities'),
          organiser: String(data.organiser || ''),
          institution: String(data.institution || 'Multi-institution / Open'),
          summary: String(data.summary || ''),
          mode: (data.mode as Opportunity['mode']) || 'Hybrid',
          location: String(data.location || ''),
          status: (data.status as Opportunity['status']) || 'published',
          featured: Boolean(data.featured),
          is_santas_pick: Boolean(data.is_santas_pick),
          is_sample: Boolean(data.is_sample),
          start_at: typeof data.start_at === 'string' && data.start_at ? data.start_at : null,
          deadline_at: typeof data.deadline_at === 'string' && data.deadline_at ? data.deadline_at : null,
          verification_status: data.verification_status as Opportunity['verification_status'],
          source_url: String(data.source_url || ''),
          registration_url: String(data.registration_url || ''),
        };
      })
      .filter((item) => !item.is_sample && !item.id.startsWith('sample-'));
  } catch {
    return [];
  }
}

export async function syncOpportunityToFirestore(opp: Opportunity): Promise<void> {
  if (isPlaceholderConfig) return;
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Sign in with your verified admin Google account to sync cloud listings.');
  }
  const docId = sanitizeSafeDocId(opp.id);
  const path = `opportunities/${docId}`;
  const validStatus =
    opp.status === 'published' ||
    opp.status === 'expired' ||
    opp.status === 'cancelled' ||
    opp.status === 'archived'
      ? opp.status
      : 'published';
  try {
    const ref = doc(db, 'opportunities', docId);
    const snap = await getDoc(ref);
    const payload = {
      id: docId,
      slug: clampString(opp.slug, 160) || docId,
      title: clampString(opp.title, 200) || 'Student Opportunity',
      category: clampString(opp.category, 80) || 'Other Opportunities',
      organiser: clampString(opp.organiser, 140) || 'Organiser',
      institution: clampString(opp.institution, 180) || 'Multi-institution / Open',
      summary: clampString(opp.summary, 500),
      mode: opp.mode || 'Hybrid',
      location: clampString(opp.location, 140) || 'Remote',
      status: validStatus,
      featured: Boolean(opp.featured),
      is_santas_pick: Boolean(opp.is_santas_pick),
      is_sample: Boolean(opp.is_sample),
      start_at: clampString(opp.start_at || '', 64),
      deadline_at: clampString(opp.deadline_at || '', 64),
      verification_status: opp.verification_status || (opp.verified_at ? 'verified' : 'unverified'),
      source_url: clampString(opp.source_url, 500),
      registration_url: clampString(opp.registration_url, 500),
      updatedBy: user.uid,
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCuratedContentFromFirestore(
  adminAll = false
): Promise<CuratedContentRecord[]> {
  if (isPlaceholderConfig) return [];
  try {
    const q = adminAll
      ? query(collection(db, 'curated_content'), limit(100))
      : query(collection(db, 'curated_content'), where('active', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const cTs = data.createdAt as { toDate?: () => Date } | undefined;
      const uTs = data.updatedAt as { toDate?: () => Date } | undefined;
      return {
        id: String(data.id || d.id),
        kind: (data.kind as CuratedContentRecord['kind']) || 'resource',
        title: String(data.title || ''),
        summary: String(data.summary || ''),
        url: String(data.url || ''),
        tag: String(data.tag || 'Guide'),
        published_date: typeof data.published_date === 'string' && data.published_date ? data.published_date : null,
        active: Boolean(data.active),
        created_at: cTs?.toDate ? cTs.toDate().toISOString() : new Date().toISOString(),
        updated_at: uTs?.toDate ? uTs.toDate().toISOString() : new Date().toISOString(),
      };
    });
  } catch {
    return [];
  }
}

export async function saveCuratedContentToFirestore(input: {
  id: string;
  kind: CuratedContentRecord['kind'];
  title: string;
  summary: string;
  url: string;
  tag: string;
  published_date?: string | null;
  active: boolean;
}): Promise<void> {
  if (isPlaceholderConfig) return;
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Sign in with your verified admin Google account to manage content.');
  }
  const docId = sanitizeSafeDocId(input.id);
  const path = `curated_content/${docId}`;
  try {
    const ref = doc(db, 'curated_content', docId);
    const snap = await getDoc(ref);
    await setDoc(ref, {
      id: docId,
      kind: input.kind,
      title: clampString(input.title, 160),
      summary: clampString(input.summary, 500),
      url: clampString(input.url, 500),
      tag: clampString(input.tag || 'Guide', 60),
      published_date: clampString(input.published_date || new Date().toISOString(), 64),
      active: Boolean(input.active),
      updatedBy: user.uid,
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCuratedContentFromFirestore(id: string): Promise<void> {
  if (isPlaceholderConfig) return;
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Sign in with your verified admin Google account to delete content.');
  }
  const docId = sanitizeSafeDocId(id);
  const path = `curated_content/${docId}`;
  try {
    await deleteDoc(doc(db, 'curated_content', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncDiscoverySourceToFirestore(source: SourceRegistryEntry): Promise<void> {
  if (isPlaceholderConfig) return;
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const docId = sanitizeSafeDocId(source.id);
  const path = `discovery_sources/${docId}`;
  try {
    await setDoc(doc(db, 'discovery_sources', docId), {
      id: docId,
      name: clampString(source.name, 120),
      url: clampString(source.url, 500),
      source_category: source.source_category,
      organisation: clampString(source.organisation, 120),
      access_method: source.access_method,
      reliability: source.reliability,
      frequency_hours: Math.min(720, Math.max(1, Number(source.frequency_hours) || 24)),
      status: source.status,
      active: Boolean(source.active),
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

