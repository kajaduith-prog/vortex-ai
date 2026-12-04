import type { VercelRequest, VercelResponse } from '@vercel/node';
import { Clerk } from '@clerk/backend';

let clerkClient: Clerk | null = null;

export function clerk(): Clerk {
  if (!clerkClient) {
    const key = process.env.CLERK_SECRET_KEY;
    if (!key) throw new Error('CLERK_SECRET_KEY is not set');
    clerkClient = Clerk({ secretKey: key });
  }
  return clerkClient;
}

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

// Verifies the Clerk session and returns the authenticated user id.
// Never trust a user id sent from the client.
export async function requireUser(req: VercelRequest): Promise<{ userId: string } | null> {
  const auth = req.headers.authorization ?? '';
  if (!auth.startsWith('Bearer ')) return null;
  try {
    const { isSignedIn, toAuth } = clerk();
    const state = toAuth({ headerToken: auth.slice(7) });
    void isSignedIn;
    if (!state?.userId) return null;
    return { userId: state.userId };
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
