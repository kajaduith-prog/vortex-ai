import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getSettingsRow } from './_lib/db.js';
import { preflight, json, corsHeaders } from './_lib/auth.js';

// Public, non-secret app flags for the landing page.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (preflight(req, res)) return;
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' });
  const s = await getSettingsRow();
  res.setHeader('Cache-Control', 'no-store');
  return json(res, 200, {
    ...corsHeaders,
    uncensored_mode: s?.uncensored_mode ?? false,
    aggressive_mode: s?.aggressive_mode ?? false,
  });
}
