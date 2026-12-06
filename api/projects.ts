import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql } from './_lib/db.js';
import { preflight, requireUser, json, corsHeaders } from './_lib/auth.js';

// CRUD for my coding-agent projects. Every query filters by user_id.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (preflight(req, res)) return;
  const auth = await requireUser(req);
  if (!auth) return json(res, 401, { error: 'Authentication required' });
  const uid = auth.userId;

  if (req.method === 'GET') {
    const id = typeof req.query.id === 'string' ? req.query.id : '';
    if (id) {
      const rows = await sql`SELECT id, name, description, prompt, files, created_at FROM projects WHERE id = ${id} AND user_id = ${uid}`;
      if (!rows[0]) return json(res, 404, { error: 'Project not found' });
      return json(res, 200, rows[0]);
    }
    const rows = await sql`SELECT id, name, description, files, created_at FROM projects WHERE user_id = ${uid} ORDER BY created_at DESC LIMIT 20`;
    res.setHeader('Cache-Control', 'no-store');
    return json(res, 200, { projects: rows });
  }

  if (req.method === 'POST') {
    const { name, description, prompt, files } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) return json(res, 400, { error: 'name required' });
    const rows = await sql`
      INSERT INTO projects (user_id, name, description, prompt, files)
      VALUES (${uid}, ${name.trim().slice(0, 120)},
              ${typeof description === 'string' ? description.slice(0, 500) : null},
              ${typeof prompt === 'string' ? prompt.slice(0, 20000) : null},
              ${JSON.stringify(files ?? [])}::jsonb)
      RETURNING id, name, created_at`;
    return json(res, 200, rows[0]);
  }

  if (req.method === 'DELETE') {
    const id = typeof req.query.id === 'string' ? req.query.id : '';
    if (!id) return json(res, 400, { error: 'id required' });
    await sql`DELETE FROM projects WHERE id = ${id} AND user_id = ${uid}`;
    return json(res, 200, { ok: true });
  }

  return json(res, 405, { error: 'Method not allowed' });
}
