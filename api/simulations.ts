import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql } from './_lib/db.js';
import { preflight, requireUser, json, corsHeaders } from './_lib/auth.js';

// CRUD for my saved liquidity-simulator runs. Every query filters by user_id.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (preflight(req, res)) return;
  const auth = await requireUser(req);
  if (!auth) return json(res, 401, { error: 'Authentication required' });
  const uid = auth.userId;

  if (req.method === 'GET') {
    const rows = await sql`SELECT id, name, params, result, created_at FROM simulations WHERE user_id = ${uid} ORDER BY created_at DESC LIMIT 50`;
    res.setHeader('Cache-Control', 'no-store');
    return json(res, 200, { simulations: rows });
  }

  if (req.method === 'POST') {
    const { name, params, result } = req.body ?? {};
    const rows = await sql`
      INSERT INTO simulations (user_id, name, params, result)
      VALUES (${uid},
              ${typeof name === 'string' && name.trim() ? name.trim().slice(0, 120) : 'Simulation'},
              ${JSON.stringify(params ?? {})}::jsonb,
              ${JSON.stringify(result ?? {})}::jsonb)
      RETURNING id, name, created_at`;
    return json(res, 200, rows[0]);
  }

  if (req.method === 'DELETE') {
    const id = typeof req.query.id === 'string' ? req.query.id : '';
    if (!id) return json(res, 400, { error: 'id required' });
    await sql`DELETE FROM simulations WHERE id = ${id} AND user_id = ${uid}`;
    return json(res, 200, { ok: true });
  }

  return json(res, 405, { error: 'Method not allowed' });
}
