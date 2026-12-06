import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import { useAuth as useClerkAuth, useUser } from '@clerk/react';
import { syncUser, fetchMe, type Profile } from '@/lib/api';

type AuthState = {
  /** True until Clerk has loaded AND the profile fetch has settled. */
  loading: boolean;
  profile: Profile | null;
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
  const { isLoaded, isSignedIn, getToken: getClerkToken, signOut: signOutClerk } = useClerkAuth();
  const { user } = useUser();
  const email = user?.primaryEmailAddress?.emailAddress ?? 'unknown';
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileReady, setProfileReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inflight = useRef<Promise<void> | null>(null);

  const getToken = useCallback(async () => {
    if (!isSignedIn) return null;
    return getClerkToken();
  }, [getClerkToken, isSignedIn]);

  const refreshProfile = useCallback(async () => {
    if (!isSignedIn) {
      setProfile(null);
      setProfileReady(true);
      setError(null);
      return;
    }
    // One fetch at a time: a re-render during a fetch must not start a second one
    // (this identity churn was the reload loop).
    if (inflight.current) return inflight.current;
    const run = (async () => {
      setError(null);
      const token = await getClerkToken();
      if (!token) {
        setProfileReady(true);
        return;
      }
      try {
        const p = await fetchMe(token);
        setProfile(p);
      } catch {
        // First load: profile row doesn't exist yet — create it.
        try {
          const p = await syncUser(token, email);
          setProfile(p);
        } catch {
          setProfile(null);
          setError(
            'Your sign-in succeeded, but the app could not finish setting up your account. ' +
            'Please check the deployment settings and try again.'
          );
        }
      } finally {
        setProfileReady(true);
      }
    })();
    inflight.current = run.finally(() => { inflight.current = null; });
    return inflight.current;
  }, [email, getClerkToken, isSignedIn]);

  useEffect(() => {
    if (!isLoaded) return; // wait for Clerk to hydrate — do nothing before that
    void refreshProfile();
  }, [isLoaded, refreshProfile]);

  const loading = !isLoaded || (isSignedIn === true && !profileReady);

  const signOut = useCallback(async () => {
    await signOutClerk();
    setProfile(null);
    setProfileReady(false);
  }, [signOutClerk]);

  return (
    <AuthContext.Provider value={{ profile, loading, error, getToken, refreshProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
