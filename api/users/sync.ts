import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql, ensureSchema, getProfileView } from '../_lib/db.js';
import { preflight, requireUser, json, getClerkEmail, isConfiguredAdmin } from '../_lib/auth.js';

// POST /api/users/sync — idempotent: creates the profile on first sign-in and
// returns the full profile every time. The very first user becomes admin.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (preflight(req, res)) return;
  const auth = await requireUser(req);
  if (!auth) return json(res, 401, { error: 'Your session could not be verified. Please sign in again.' });

  try {
    await ensureSchema();
    const email = (await getClerkEmail(auth.userId)) ?? 'unknown';
    const count = await sql`SELECT count(*)::int AS n FROM users`;
    const makeAdmin = count[0].n === 0 || isConfiguredAdmin(email);

    await sql`
      INSERT INTO users (id, email, role)
      VALUES (${auth.userId}, ${email}, ${makeAdmin ? 'admin' : 'user'})
      ON CONFLICT (id) DO UPDATE SET
        email = CASE WHEN EXCLUDED.email = 'unknown' THEN users.email ELSE EXCLUDED.email END,
        role = CASE WHEN ${makeAdmin} THEN 'admin' ELSE users.role END`;

    const profile = await getProfileView(auth.userId);
    res.setHeader('Cache-Control', 'no-store');
    return json(res, 200, profile);
  } catch (err) {
    console.error('[users/sync] failed:', err);
    return json(res, 500, {
      error: 'Could not reach the database. Check that DATABASE_URL is set for this environment.',
    });
  }
}
