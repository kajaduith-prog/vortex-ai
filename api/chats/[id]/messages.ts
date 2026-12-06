import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql } from '../../_lib/db.js';
import { preflight, requireUser, json, corsHeaders } from '../../_lib/auth.js';

// GET  /api/chats/[id]/messages — list messages of MY chat
// POST /api/chats/[id]/messages — append a message to MY chat
// Every query filters by user_id: a chat id that isn't mine returns 404.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (preflight(req, res)) return;
  const auth = await requireUser(req);
  if (!auth) return json(res, 401, { error: 'Authentication required' });
  const uid = auth.userId;
  const chatId = typeof req.query.id === 'string' ? req.query.id : '';

  const chat = await sql`SELECT id FROM chats WHERE id = ${chatId} AND user_id = ${uid}`;
  if (!chat[0]) return json(res, 404, { error: 'Chat not found' });

  if (req.method === 'GET') {
    const rows = await sql`SELECT id, role, content, created_at FROM messages WHERE chat_id = ${chatId} AND user_id = ${uid} ORDER BY created_at ASC LIMIT 500`;
    res.setHeader('Cache-Control', 'no-store');
    return json(res, 200, { messages: rows });
  }

  if (req.method === 'POST') {
    const { role, content } = req.body ?? {};
    if (!['user', 'assistant'].includes(role) || typeof content !== 'string' || !content.trim()) {
      return json(res, 400, { error: 'Invalid role or content' });
    }
    const rows = await sql`
      INSERT INTO messages (chat_id, user_id, role, content)
      VALUES (${chatId}, ${uid}, ${role}, ${content.trim().slice(0, 60000)})
      RETURNING id, role, content, created_at`;
    return json(res, 200, rows[0]);
  }

  return json(res, 405, { error: 'Method not allowed' });
}
