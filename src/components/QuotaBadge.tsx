import { useQuota } from '@/context/QuotaContext';

const LEVEL_STYLES = {
  ok: { badge: 'text-cyan-300', dot: 'bg-cyan-400', bar: 'linear-gradient(90deg, #0ea5e9, #22d3ee)' },
  amber: { badge: 'text-amber-300', dot: 'bg-amber-400', bar: 'linear-gradient(90deg, #f59e0b, #fbbf24)' },
  red: { badge: 'text-red-300', dot: 'bg-red-400', bar: 'linear-gradient(90deg, #f87171, #fb923c)' },
  empty: { badge: 'text-red-300', dot: 'bg-red-400', bar: 'linear-gradient(90deg, #f87171, #fb923c)' },
} as const;

/** The single source of truth for "N left" everywhere in the app. */
export function QuotaBadge({ variant }: { variant: 'header' | 'sidebar' }) {
  const { unlimited, remaining, limit, used, level, countdown } = useQuota();
  const styles = LEVEL_STYLES[level];

  if (unlimited) {
    return (
      <span className="flex items-center gap-1.5 text-xs text-emerald-400">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Unlimited
      </span>
    );
  }

  if (variant === 'header') {
    return (
      <span
        className={`flex items-center gap-1.5 text-xs font-medium ${styles.badge}`}
        title={level === 'empty' ? `Resets in ${countdown}` : `${remaining} of ${limit} messages left today`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
        {remaining} left
      </span>
    );
  }

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="text-slate-400">Daily messages</span>
        <span className={styles.badge}>
          {used}/{limit}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${Math.min(100, (used / limit) * 100)}%`, background: styles.bar }}
        />
      </div>
      {level === 'empty' && (
        <p className="mt-2 text-[11px] text-slate-500">
          Resets in <span className="font-mono text-slate-400">{countdown}</span>
        </p>
      )}
    </div>
  );
}