import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql } from '../../_lib/db.js';
import { preflight, requireAdmin, json, corsHeaders } from '../../_lib/auth.js';

// PATCH /api/admin/users/[id] — role and/or daily_limit (admin only)
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (preflight(req, res)) return;
  const admin = await requireAdmin(req);
  if (!admin) return json(res, 403, { error: 'Admin access required' });
  const targetId = typeof req.query.id === 'string' ? req.query.id : '';
  if (!targetId) return json(res, 400, { error: 'id required' });

  const { role, daily_limit } = req.body ?? {};

  if (role !== undefined) {
    if (!['user', 'admin'].includes(role)) return json(res, 400, { error: 'Invalid role' });
    if (targetId === admin.userId && role !== 'admin') {
      return json(res, 400, { error: 'You cannot demote yourself' });
    }
    await sql`UPDATE users SET role = ${role} WHERE id = ${targetId}`;
  }

  if (daily_limit !== undefined) {
    const n = Number(daily_limit);
    if (!Number.isInteger(n) || n < 1 || n > 100000) {
      return json(res, 400, { error: 'Limit must be between 1 and 100000' });
    }
    await sql`UPDATE users SET daily_limit = ${n} WHERE id = ${targetId}`;
  }

  const rows = await sql`SELECT id, email, role, daily_limit FROM users WHERE id = ${targetId}`;
  if (!rows[0]) return json(res, 404, { error: 'User not found' });
  return json(res, 200, { ...corsHeaders, ...rows[0] });
}
