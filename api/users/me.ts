import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql, getSettingsRow } from '../../_lib/db';
import { preflight, requireUser, json, corsHeaders } from '../../_lib/auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (preflight(req, res)) return;
  const auth = await requireUser(req);
  if (!auth) return json(res, 401, { error: 'Authentication required' });

  if (req.method === 'PATCH') {
    if (typeof req.body?.own_groq_key !== 'string') {
      return json(res, 400, { error: 'own_groq_key must be a string' });
    }
    const key = req.body.own_groq_key.trim();
    await sql`UPDATE users SET own_groq_key = ${key || null} WHERE id = ${auth.userId}`;
  }

  const rows = await sql`
    SELECT u.id, u.email, u.role, u.daily_limit, u.message_count, u.messages_reset_at,
           u.own_groq_key IS NOT NULL AS own_key_set,
           s.uncensored_mode, s.aggressive_mode,
           s.coding_provider, s.coding_api_key IS NOT NULL AS coding_key_set
    FROM users u CROSS JOIN settings s
    WHERE u.id = ${auth.userId} AND s.id = 1
  `;
  if (!rows[0]) return json(res, 404, { error: 'Profile not found — call /api/users/sync first' });
  res.setHeader('Cache-Control', 'no-store');
  return json(res, 200, { ...corsHeaders, ...rows[0] });
}
