import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyToken } from '@clerk/backend';
import { getProfile } from './db';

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
    res.status(204).setHeaders(new Map(Object.entries(corsHeaders))).end();
    return true;
  }
  return false;
}

export async function requireUser(req: VercelRequest): Promise<{ userId: string } | null> {
  const auth = req.headers.authorization ?? '';
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!auth.startsWith('Bearer ') || !secretKey) return null;

  try {
    const payload = await verifyToken(auth.slice(7), { secretKey });
    return payload.sub ? { userId: payload.sub } : null;
  } catch {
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
