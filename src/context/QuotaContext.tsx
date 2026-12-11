import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/context/AuthContext';
import { FLAGS } from '@/lib/flags';
import {
  formatCountdown,
  isServerQuota,
  msUntilUtcMidnight,
  quotaLevel,
  utcDayKey,
  type QuotaLevel,
  type ServerQuota,
} from '@/lib/quota';

type QuotaContextValue = {
  unlimited: boolean;
  used: number;
  limit: number;
  remaining: number;
  level: QuotaLevel;
  resetAt: string | null;
  /** Ticking HH:MM:SS to the next UTC midnight (relevant once the limit is hit). */
  countdown: string;
  applyServer: (q: unknown) => void;
  consume: () => void;
  rollback: () => void;
};

const DEFAULT_VALUE: QuotaContextValue = {
  unlimited: false,
  used: 0,
  limit: 200,
  remaining: 200,
  level: 'ok',
  resetAt: null,
  countdown: '',
  applyServer: () => {},
  consume: () => {},
  rollback: () => {},
};

const QuotaContext = createContext<QuotaContextValue>(DEFAULT_VALUE);
const CACHE_PREFIX = 'vx:quota:';

type Snapshot = {
  used: number;
  limit: number;
  resetAt: string | null;
  unlimited: boolean;
};

function readCache(uid: string, day: string): Snapshot | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + uid);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { day?: string; used?: number; limit?: number; resetAt?: string | null };
    if (parsed.day !== day || typeof parsed.used !== 'number' || typeof parsed.limit !== 'number') return null;
    return { used: parsed.used, limit: parsed.limit, resetAt: parsed.resetAt ?? null, unlimited: false };
  } catch {
    return null;
  }
}

function writeCache(uid: string, snap: Snapshot, day: string): void {
  try {
    localStorage.setItem(CACHE_PREFIX + uid, JSON.stringify({ ...snap, day }));
  } catch {
    // storage may be unavailable (private mode) — the server stays authoritative
  }
}

export function QuotaProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const uid = profile?.id ?? null;

  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const prevRef = useRef<Snapshot | null>(null);

  // The profile is authoritative on load/refresh; the cached copy only covers
  // the gap before it arrives so every tab starts from the same number.
  useEffect(() => {
    if (!uid) {
      setSnap(null);
      return;
    }
    const day = utcDayKey();
    const cached = readCache(uid, day);
    if (!profile) {
      if (cached) setSnap(cached);
      return;
    }
    const expired = utcDayKey(new Date(profile.messages_reset_at)) !== day;
    setSnap({
      used: expired ? 0 : profile.message_count,
      limit: profile.daily_limit,
      resetAt: null,
      unlimited: profile.role === 'admin',
    });
  }, [uid, profile]);

  const commit = useCallback(
    (next: Snapshot) => {
      setSnap(next);
      if (uid && !next.unlimited) writeCache(uid, next, utcDayKey());
    },
    [uid],
  );

  const applyServer = useCallback(
    (q: unknown) => {
      if (!FLAGS.QUOTA_HARDEN || !isServerQuota(q)) return;
      commit({ used: q.used, limit: q.limit, resetAt: q.resetAt ?? null, unlimited: false });
    },
    [commit],
  );

  const consume = useCallback(() => {
    const current = snapRef.current;
    if (!FLAGS.QUOTA_HARDEN || !current || current.unlimited) return;
    prevRef.current = current;
    commit({ ...current, used: current.used + 1 });
  }, [commit]);

  const rollback = useCallback(() => {
    const prev = prevRef.current;
    if (FLAGS.QUOTA_HARDEN && prev) commit(prev);
    prevRef.current = null;
  }, [commit]);

  // Keep every tab in sync: a send in one tab updates the counters everywhere.
  useEffect(() => {
    if (!uid) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== CACHE_PREFIX + uid || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as { day?: string; used?: number; limit?: number; resetAt?: string | null };
        if (parsed.day === utcDayKey() && typeof parsed.used === 'number' && typeof parsed.limit === 'number') {
          setSnap({ used: parsed.used, limit: parsed.limit, resetAt: parsed.resetAt ?? null, unlimited: false });
        }
      } catch {
        // ignore malformed writes from older versions
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [uid]);

  // Tick only while a countdown can be shown.
  const needsCountdown = !!snap && !snap.unlimited && snap.used >= snap.limit;
  useEffect(() => {
    if (!needsCountdown) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [needsCountdown]);

  const value = useMemo<QuotaContextValue>(() => {
    if (!snap) return { ...DEFAULT_VALUE, applyServer, consume, rollback };
    const remaining = snap.unlimited ? Infinity : Math.max(0, snap.limit - snap.used);
    return {
      unlimited: snap.unlimited,
      used: snap.used,
      limit: snap.limit,
      remaining: snap.unlimited ? Number.MAX_SAFE_INTEGER : remaining,
      level: snap.unlimited ? 'ok' : quotaLevel(snap.used, snap.limit),
      resetAt: snap.resetAt,
      countdown: snap.unlimited ? '' : formatCountdown(msUntilUtcMidnight(new Date(now))),
      applyServer,
      consume,
      rollback,
    };
  }, [snap, now, applyServer, consume, rollback]);

  return <QuotaContext.Provider value={value}>{children}</QuotaContext.Provider>;
}

export function useQuota() {
  return useContext(QuotaContext);
}
