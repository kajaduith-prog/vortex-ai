import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql } from '../_lib/db.js';
import { preflight, requireUser, json, corsHeaders } from '../_lib/auth.js';

// GET /api/chats      — list my chats
// POST /api/chats     — create a chat
// DELETE /api/chats?id=… — delete one of my chats
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (preflight(req, res)) return;
  const auth = await requireUser(req);
  if (!auth) return json(res, 401, { error: 'Authentication required' });
  const uid = auth.userId;

  if (req.method === 'GET') {
    const rows = await sql`SELECT id, title, created_at FROM chats WHERE user_id = ${uid} ORDER BY created_at DESC LIMIT 100`;
    res.setHeader('Cache-Control', 'no-store');
    return json(res, 200, { chats: rows });
  }

  if (req.method === 'POST') {
    const title = typeof req.body?.title === 'string' && req.body.title.trim()
      ? req.body.title.trim().slice(0, 80) : 'New chat';
    const rows = await sql`INSERT INTO chats (user_id, title) VALUES (${uid}, ${title}) RETURNING id, title, created_at`;
    return json(res, 200, rows[0]);
  }

  if (req.method === 'DELETE') {
    const id = typeof req.query.id === 'string' ? req.query.id : '';
    if (!id) return json(res, 400, { error: 'id required' });
    await sql`DELETE FROM chats WHERE id = ${id} AND user_id = ${uid}`;
    return json(res, 200, { ok: true });
  }

  return json(res, 405, { error: 'Method not allowed' });
}
