import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { PublicContributor, PublicStudentUser } from '../shared/types.ts';

interface AuthSessionContextValue {
  adminToken: string | null;
  setAdminToken: (token: string | null) => void;
  contributorToken: string | null;
  contributor: PublicContributor | null;
  setContributorSession: (token: string | null, contributor: PublicContributor | null) => void;
  studentToken: string | null;
  studentUser: PublicStudentUser | null;
  setStudentSession: (token: string | null, user: PublicStudentUser | null) => void;
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

// Security rule: Hold admin, contributor & student Bearer tokens strictly in JS memory (never localStorage/sessionStorage).
export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [contributorToken, setContributorToken] = useState<string | null>(null);
  const [contributor, setContributor] = useState<PublicContributor | null>(null);
  const [studentToken, setStudentToken] = useState<string | null>(null);
  const [studentUser, setStudentUser] = useState<PublicStudentUser | null>(null);

  const setContributorSession = useCallback(
    (token: string | null, nextContributor: PublicContributor | null) => {
      setContributorToken(token);
      setContributor(nextContributor);
    },
    []
  );

  const setStudentSession = useCallback(
    (token: string | null, nextStudent: PublicStudentUser | null) => {
      setStudentToken(token);
      setStudentUser(nextStudent);
    },
    []
  );

  const value = useMemo<AuthSessionContextValue>(
    () => ({
      adminToken,
      setAdminToken,
      contributorToken,
      contributor,
      setContributorSession,
      studentToken,
      studentUser,
      setStudentSession,
    }),
    [
      adminToken,
      contributorToken,
      contributor,
      setContributorSession,
      studentToken,
      studentUser,
      setStudentSession,
    ]
  );

  return (
    <AuthSessionContext.Provider value={value}>
      {children}
    </AuthSessionContext.Provider>
  );
}

export function useAuthSession(): AuthSessionContextValue {
  const ctx = useContext(AuthSessionContext);
  if (!ctx) {
    throw new Error('useAuthSession must be used inside AuthSessionProvider');
  }
  return ctx;
}
