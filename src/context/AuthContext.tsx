import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import { useAuth as useClerkAuth } from '@clerk/react';
import { syncUser, type Profile } from '@/lib/api';

type AuthState = {
  /** True until Clerk has loaded AND (when signed in) the profile request has settled. */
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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function AuthProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, userId, getToken: getClerkToken, signOut: signOutClerk } = useClerkAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settledFor, setSettledFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inflight = useRef<Promise<void> | null>(null);
  // Clerk's getToken identity can change on every render; keep it in a ref so it never retriggers effects.
  const tokenRef = useRef(getClerkToken);
  tokenRef.current = getClerkToken;

  const getToken = useCallback(async () => (isSignedIn ? tokenRef.current() : null), [isSignedIn]);

  const loadProfile = useCallback(async (uid: string) => {
    if (inflight.current) return inflight.current;
    const run = (async () => {
      setError(null);
      let lastError: unknown = null;
      // Right after sign-in the session token can lag by a moment; retry briefly before giving up.
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const token = await tokenRef.current({ skipCache: attempt > 0 });
          if (!token) throw Object.assign(new Error('No session token yet'), { status: 401 });
          setProfile(await syncUser(token));
          setSettledFor(uid);
          return;
        } catch (err) {
          lastError = err;
          const status = (err as { status?: number }).status;
          if (status && status !== 401 && status < 500) break;
          await sleep(400 * (attempt + 1));
        }
      }
      setProfile(null);
      setError((lastError as Error)?.message || 'Could not load your account.');
      setSettledFor(uid);
    })();
    inflight.current = run.finally(() => {
      inflight.current = null;
    });
    return inflight.current;
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    if (isSignedIn && userId) {
      void loadProfile(userId);
    } else {
      setProfile(null);
      setError(null);
      setSettledFor(null);
    }
  }, [isLoaded, isSignedIn, userId, loadProfile]);

  const refreshProfile = useCallback(async () => {
    if (userId) await loadProfile(userId);
  }, [userId, loadProfile]);

  const signOut = useCallback(async () => {
    await signOutClerk({ redirectUrl: '/' });
    setProfile(null);
    setSettledFor(null);
  }, [signOutClerk]);

  const loading = !isLoaded || (isSignedIn === true && settledFor !== userId);

  return (
    <AuthContext.Provider value={{ profile, loading, error, getToken, refreshProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
