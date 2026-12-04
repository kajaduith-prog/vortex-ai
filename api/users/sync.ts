import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql, getSettingsRow } from '../_lib/db';
import { preflight, requireUser, json, corsHeaders } from '../_lib/auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (preflight(req, res)) return;
  const auth = await requireUser(req);
  if (!auth) return json(res, 401, { error: 'Authentication required' });

  // Upsert on first load. First user to sign up becomes admin (app-level, not a trigger).
  const count = await sql()`SELECT count(*)::int AS n FROM users`;
  const isFirst = count[0].n === 0;
  const email = typeof req.body?.email === 'string' && req.body.email
    ? req.body.email
    : 'unknown';

  const rows = await sql`
    INSERT INTO users (id, email, role)
    VALUES (${auth.userId}, ${email}, ${isFirst ? 'admin' : 'user'})
    ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email
    RETURNING id, email, role, daily_limit, message_count, messages_reset_at, own_groq_key IS NOT NULL AS own_key_set, created_at
  `;
  const s = await getSettingsRow();
  res.setHeader('Cache-Control', 'no-store');
  return json(res, 200, { ...corsHeaders, ...rows[0], uncensored_mode: s?.uncensored_mode ?? false, aggressive_mode: s?.aggressive_mode ?? false });
}
