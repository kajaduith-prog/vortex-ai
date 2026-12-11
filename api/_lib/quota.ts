import { sql } from './db.js';

/**
 * Server-side daily message counter, keyed by UTC date so it self-resets at
 * midnight. Upstash Redis is authoritative when UPSTASH_REDIS_REST_URL +
 * UPSTASH_REDIS_REST_TOKEN are set; Postgres is the fallback store.
 */

export type QuotaState = {
  used: number;
  limit: number;
  remaining: number;
  resetAt: string;
  unlimited: boolean;
};

export type QuotaRow = { role: string; message_count: number; messages_reset_at: string; daily_limit: number };

function dayKeyUtc(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function nextUtcMidnight(d: Date = new Date()): string {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)).toISOString();
}

const UPSTASH_URL = () => process.env.UPSTASH_REDIS_REST_URL?.trim() || '';
const UPSTASH_TOKEN = () => process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || '';

async function upstash(command: (string | number)[]): Promise<string | null> {
  const url = UPSTASH_URL();
  const token = UPSTASH_TOKEN();
  if (!url || !token) return null;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    });
    if (!res.ok) {
      console.error('[quota] upstash error', res.status, (await res.text().catch(() => '')).slice(0, 200));
      return null;
    }
    const data = (await res.json()) as { result?: unknown };
    return data.result === undefined || data.result === null ? null : String(data.result);
  } catch (err) {
    console.error('[quota] upstash unreachable:', (err as Error).message);
    return null;
  }
}

async function upstashIncr(uid: string, limit: number): Promise<QuotaState | null> {
  const key = `vx:quota:${dayKeyUtc()}:${uid}`;
  const usedStr = await upstash(['INCR', key]);
  if (usedStr === null) return null;
  const used = parseInt(usedStr, 10);
  if (used === 1) await upstash(['EXPIRE', key, 60 * 60 * 26]);
  return { used, limit, remaining: Math.max(0, limit - used), resetAt: nextUtcMidnight(), unlimited: false };
}

async function upstashPeek(uid: string, limit: number): Promise<QuotaState | null> {
  const usedStr = await upstash(['GET', `vx:quota:${dayKeyUtc()}:${uid}`]);
  if (usedStr === null) return null;
  const used = parseInt(usedStr, 10);
  return { used, limit, remaining: Math.max(0, limit - used), resetAt: nextUtcMidnight(), unlimited: false };
}

async function postgresIncr(uid: string, profile: QuotaRow): Promise<QuotaState> {
  // The old 24h-window column stays in sync so legacy checks keep working.
  const expired = new Date(profile.messages_reset_at).getTime() < Date.now() - 24 * 3600 * 1000;
  if (expired) {
    const rows = await sql`UPDATE users SET message_count = 1, messages_reset_at = now() WHERE id = ${uid} RETURNING message_count`;
    const used = Number(rows[0]?.message_count ?? 1);
    return { used, limit: profile.daily_limit, remaining: Math.max(0, profile.daily_limit - used), resetAt: nextUtcMidnight(), unlimited: false };
  }
  const rows = await sql`UPDATE users SET message_count = message_count + 1 WHERE id = ${uid} RETURNING message_count`;
  const used = Number(rows[0]?.message_count ?? profile.message_count + 1);
  return { used, limit: profile.daily_limit, remaining: Math.max(0, profile.daily_limit - used), resetAt: nextUtcMidnight(), unlimited: false };
}

/** Consume one message for this UTC day. Server-side only. */
export async function consumeQuota(uid: string, profile: QuotaRow): Promise<QuotaState> {
  const viaRedis = await upstashIncr(uid, profile.daily_limit);
  if (viaRedis) return viaRedis;
  return postgresIncr(uid, profile);
}

/** Read the counter without consuming. */
export async function peekQuota(uid: string, profile: QuotaRow): Promise<QuotaState> {
  const viaRedis = await upstashPeek(uid, profile.daily_limit);
  if (viaRedis) return viaRedis;
  const expired = new Date(profile.messages_reset_at).getTime() < Date.now() - 24 * 3600 * 1000;
  const used = expired ? 0 : profile.message_count;
  return { used, limit: profile.daily_limit, remaining: Math.max(0, profile.daily_limit - used), resetAt: nextUtcMidnight(), unlimited: false };
}

/** True when the user may send another message; returns current state either way. */
export async function checkQuota(uid: string, profile: QuotaRow): Promise<{ allowed: boolean; state: QuotaState }> {
  if (profile.role === 'admin') {
    return { allowed: true, state: { used: 0, limit: profile.daily_limit, remaining: Infinity as unknown as number, resetAt: nextUtcMidnight(), unlimited: true } };
  }
  const state = await peekQuota(uid, profile);
  return { allowed: state.remaining > 0, state };
}
