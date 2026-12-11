export type QuotaLevel = 'ok' | 'amber' | 'red' | 'empty';

export function utcDayKey(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function nextUtcMidnight(d: Date = new Date()): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1));
}

export function msUntilUtcMidnight(now: Date = new Date()): number {
  return Math.max(0, nextUtcMidnight(now).getTime() - now.getTime());
}

export function formatCountdown(ms: number): string {
  const total = Math.floor(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return pad(Math.floor(total / 3600)) + ':' + pad(Math.floor((total % 3600) / 60)) + ':' + pad(total % 60);
}

// For the default 200/day limit this gives amber at 150 used and red at 190,
// and scales proportionally when an admin sets a different limit.
export function quotaLevel(used: number, limit: number): QuotaLevel {
  if (used >= limit) return 'empty';
  if (used >= Math.min(limit - 10, Math.ceil(limit * 0.95))) return 'red';
  if (used >= Math.min(limit - 50, Math.ceil(limit * 0.75))) return 'amber';
  return 'ok';
}

export type ServerQuota = {
  used: number;
  limit: number;
  remaining?: number;
  resetAt?: string;
};

export function isServerQuota(q: unknown): q is ServerQuota {
  if (!q || typeof q !== 'object') return false;
  const v = q as Record<string, unknown>;
  return typeof v.used === 'number' && typeof v.limit === 'number';
}
