import { createContext, useContext, useState, type ReactNode } from 'react';
import type { PublicContributor } from '../shared/types.ts';

interface AuthSessionContextValue {
  adminToken: string | null;
  setAdminToken: (token: string | null) => void;
  contributorToken: string | null;
  contributor: PublicContributor | null;
  setContributorSession: (token: string | null, contributor: PublicContributor | null) => void;
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

// Security rule: Hold admin & contributor Bearer tokens strictly in JS memory (never localStorage/sessionStorage).
export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [contributorToken, setContributorToken] = useState<string | null>(null);
  const [contributor, setContributor] = useState<PublicContributor | null>(null);

  const setContributorSession = (
    token: string | null,
    nextContributor: PublicContributor | null
  ) => {
    setContributorToken(token);
    setContributor(nextContributor);
  };

  return (
    <AuthSessionContext.Provider
      value={{
        adminToken,
        setAdminToken,
        contributorToken,
        contributor,
        setContributorSession,
      }}
    >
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
