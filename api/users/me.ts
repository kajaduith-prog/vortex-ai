import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql, getProfileView } from '../_lib/db.js';
import { preflight, requireUser, json } from '../_lib/auth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (preflight(req, res)) return;
  const auth = await requireUser(req);
  if (!auth) return json(res, 401, { error: 'Authentication required' });

  try {
    if (req.method === 'PATCH') {
      if (typeof req.body?.own_groq_key !== 'string') {
        return json(res, 400, { error: 'own_groq_key must be a string' });
      }
      const key = req.body.own_groq_key.trim();
      await sql`UPDATE users SET own_groq_key = ${key || null} WHERE id = ${auth.userId}`;
    }

    const profile = await getProfileView(auth.userId);
    if (!profile) return json(res, 404, { error: 'Profile not found — call /api/users/sync first' });
    res.setHeader('Cache-Control', 'no-store');
    return json(res, 200, profile);
  } catch (err) {
    console.error('[users/me] failed:', err);
    return json(res, 500, { error: 'Could not load your profile.' });
  }
}
