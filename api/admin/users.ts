import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql } from '../_lib/db.js';
import { preflight, requireUser, requireAdmin, json, corsHeaders } from '../_lib/auth.js';

// GET /api/admin/users — list all users (admin only, role checked in DB)
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (preflight(req, res)) return;
  const admin = await requireAdmin(req);
  if (!admin) return json(res, 403, { error: 'Admin access required' });

  const rows = await sql`
    SELECT id, email, role, message_count, daily_limit, messages_reset_at,
           own_groq_key IS NOT NULL AS own_key_set, created_at
    FROM users ORDER BY created_at DESC`;
  res.setHeader('Cache-Control', 'no-store');
  return json(res, 200, { ...corsHeaders, users: rows });
}
