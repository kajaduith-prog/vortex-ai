import type { VercelRequest, VercelResponse } from '@vercel/node';

// GET /api/config — public runtime config. The Clerk publishable key is public by
// design; serving it at runtime means the app works even when the key was added to
// Vercel after the last build (VITE_* vars are otherwise baked in at build time).
export default function handler(_req: VercelRequest, res: VercelResponse) {
  const clerkPublishableKey =
    process.env.VITE_CLERK_PUBLISHABLE_KEY ||
    process.env.CLERK_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
    null;
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ clerkPublishableKey });
}
