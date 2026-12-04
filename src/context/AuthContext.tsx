import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import { useAuth as useClerkAuth, useUser } from '@clerk/react';
import { syncUser, fetchMe, type Profile } from '@/lib/api';

type AuthState = {
  profile: Profile | null;
  loading: boolean;
  error: string | null;
  getToken: () => Promise<string | null>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState>({
  profile: null,
  loading: true,
  error: null,
  getToken: async () => null,
  refreshProfile: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const clerk = useClerkAuth();
  const { user } = useUser();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const getToken = useCallback(async () => {
    if (!clerk.isSignedIn) return null;
    return clerk.getToken();
  }, [clerk]);

  const refreshProfile = useCallback(async () => {
    setError(null);
    if (!clerk.isSignedIn || !clerk.sessionId) {
      setProfile(null);
      return;
    }
    const token = await clerk.getToken();
    if (!token) {
      setProfile(null);
      return;
    }
    try {
      const p = await fetchMe(token);
      setProfile(p);
    } catch {
      // First load: profile row doesn't exist yet — create it.
      try {
        const p = await syncUser(token, user?.primaryEmailAddress?.emailAddress ?? 'unknown');
        setProfile(p);
      } catch {
        setProfile(null);
        setError('Your sign-in succeeded, but the app could not finish setting up your account. Please check the deployment settings and try again.');
      }
    }
  }, [clerk, user]);

  useEffect(() => {
    (async () => {
      await refreshProfile();
      setLoading(false);
    })();
  }, [refreshProfile, clerk.isSignedIn]);

  const signOut = useCallback(async () => {
    await clerk.signOut();
    setProfile(null);
  }, [clerk]);

  return (
    <AuthContext.Provider value={{ profile, loading, error, getToken, refreshProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
