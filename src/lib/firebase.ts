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
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { WaitlistStatus } from '../shared/types.ts';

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
  marketing_consent: boolean;
  source?: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (isPlaceholderConfig) {
    return { ok: false, error: 'Firebase configuration is missing.' };
  }
  const docId = sanitizeSafeDocId(input.id);
  const path = `waitlist_subscribers/${docId}`;
  try {
    await setDoc(doc(db, 'waitlist_subscribers', docId), {
      id: docId,
      full_name: clampString(input.full_name, 120),
      email: clampString(input.email, 180).toLowerCase(),
      institution: clampString(input.institution, 180),
      country: clampString(input.country, 100),
      state: clampString(input.state, 100),
      city: clampString(input.city, 100),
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

export async function fetchAdminFirestoreAnalyticsData(): Promise<{
  waitlist: CloudWaitlistDoc[];
  profiles: CloudStudentProfileDoc[];
}> {
  if (isPlaceholderConfig) {
    return { waitlist: [], profiles: [] };
  }
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Sign in with your verified admin Google account to load cloud records.');
  }

  let waitlist: CloudWaitlistDoc[] = [];
  let profiles: CloudStudentProfileDoc[] = [];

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

  return { waitlist, profiles };
}
