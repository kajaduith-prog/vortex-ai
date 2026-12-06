import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql, getSettingsRow } from '../_lib/db.js';
import { preflight, requireAdmin, json, corsHeaders } from '../_lib/auth.js';

// GET   /api/admin/settings — non-secret view of the app settings (admin only)
// PATCH /api/admin/settings — update toggles, shared provider keys, coding engine
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (preflight(req, res)) return;
  const admin = await requireAdmin(req);
  if (!admin) return json(res, 403, { error: 'Admin access required' });

  if (req.method === 'PATCH') {
    const b = req.body ?? {};
    if (b.uncensored_mode !== undefined) {
      await sql`UPDATE settings SET uncensored_mode = ${b.uncensored_mode === true}, updated_at = now() WHERE id = 1`;
    }
    if (b.aggressive_mode !== undefined) {
      await sql`UPDATE settings SET aggressive_mode = ${b.aggressive_mode === true}, updated_at = now() WHERE id = 1`;
    }
    if (typeof b.groq_key === 'string' && b.groq_key.trim()) {
      await sql`UPDATE settings SET groq_api_key = ${b.groq_key.trim()}, updated_at = now() WHERE id = 1`;
    }
    if (typeof b.gemini_key === 'string' && b.gemini_key.trim()) {
      await sql`UPDATE settings SET gemini_api_key = ${b.gemini_key.trim()}, updated_at = now() WHERE id = 1`;
    }
    if (typeof b.openrouter_key === 'string' && b.openrouter_key.trim()) {
      await sql`UPDATE settings SET openrouter_api_key = ${b.openrouter_key.trim()}, updated_at = now() WHERE id = 1`;
    }
    if (b.chat_provider !== undefined) {
      if (!['groq', 'gemini', 'openrouter'].includes(b.chat_provider)) {
        return json(res, 400, { error: 'Invalid chat provider' });
      }
      await sql`UPDATE settings SET chat_provider = ${b.chat_provider}, updated_at = now() WHERE id = 1`;
    }
    if (b.coding_provider !== undefined) {
      if (!['apibook', 'groq'].includes(b.coding_provider)) {
        return json(res, 400, { error: 'Invalid coding provider' });
      }
      await sql`UPDATE settings SET coding_provider = ${b.coding_provider}, updated_at = now() WHERE id = 1`;
    }
    if (typeof b.coding_key === 'string') {
      const k = b.coding_key.trim();
      await sql`UPDATE settings SET coding_api_key = ${k || null}, updated_at = now() WHERE id = 1`;
    }
    if (typeof b.coding_base_url === 'string') {
      const u = b.coding_base_url.trim();
      if (u && (!u.startsWith('https://') || u.length > 500)) {
        return json(res, 400, { error: 'Base URL must start with https://' });
      }
      await sql`UPDATE settings SET coding_base_url = ${u || null}, updated_at = now() WHERE id = 1`;
    }
  }

  const s = await getSettingsRow();
  if (!s) return json(res, 500, { error: 'Settings row missing' });
  const rows = await sql`SELECT coding_provider, chat_provider FROM settings WHERE id = 1`;
  res.setHeader('Cache-Control', 'no-store');
  return json(res, 200, {
    ...corsHeaders,
    uncensored_mode: s.uncensored_mode,
    aggressive_mode: s.aggressive_mode,
    groq_key_set: !!s.groq_api_key || !!process.env.GROQ_API_KEY,
    gemini_key_set: !!s.gemini_api_key || !!process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    openrouter_key_set: !!s.openrouter_api_key || !!process.env.OPENROUTER_API_KEY,
    chat_provider: rows[0]?.chat_provider ?? 'groq',
    coding_provider: rows[0]?.coding_provider ?? 'apibook',
    coding_key_set: !!s.coding_api_key || !!process.env.APIBOOK_API_KEY,
    coding_base_url_set: !!s.coding_base_url || !!process.env.APIBOOK_BASE_URL,
  });
}
