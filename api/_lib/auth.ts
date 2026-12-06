import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClerkClient, verifyToken } from '@clerk/backend';
import { getProfile } from './db.js';

export function json(res: VercelResponse, status: number, payload: unknown) {
  return res.status(status).json(payload);
}

export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export function preflight(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'OPTIONS') {
    for (const [k, v] of Object.entries(corsHeaders)) res.setHeader(k, v);
    res.status(204).end();
    return true;
  }
  return false;
}

export async function requireUser(req: VercelRequest): Promise<{ userId: string } | null> {
  const auth = req.headers.authorization ?? '';
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) {
    console.error('[auth] CLERK_SECRET_KEY is not set');
    return null;
  }
  if (!auth.startsWith('Bearer ')) return null;

  try {
    const payload = await verifyToken(auth.slice(7), { secretKey });
    return payload.sub ? { userId: payload.sub } : null;
  } catch (err) {
    console.error('[auth] token verification failed:', (err as Error).message);
    return null;
  }
}

export async function requireAdmin(req: VercelRequest): Promise<{ userId: string } | null> {
  const auth = await requireUser(req);
  if (!auth) return null;
  const profile = await getProfile(auth.userId);
  if (!profile || profile.role !== 'admin') return null;
  return auth;
}

/** Primary email from Clerk itself — never trusted from the request body. */
export async function getClerkEmail(userId: string): Promise<string | null> {
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) return null;
  try {
    const user = await createClerkClient({ secretKey }).users.getUser(userId);
    const primary = user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId);
    return (primary ?? user.emailAddresses[0])?.emailAddress ?? null;
  } catch (err) {
    console.error('[auth] could not load Clerk user:', (err as Error).message);
    return null;
  }
}

/** Comma-separated ADMIN_EMAILS env var grants admin on sign-in. */
export function isConfiguredAdmin(email: string | null): boolean {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}
