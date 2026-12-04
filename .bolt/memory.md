# Project memory

## Product intent & audience

- **Vortex AI**: production web app (Vite + React) integrating AI tools — chat, coding agent, deep search, liquidity analysis, admin panel.
- Auth-gated SaaS with per-user data scoping; public landing page reads site settings.
- Port from Supabase to self-hosted API stack is complete; deployment remains user-side.

## Brand personality & voice

- Assumed professional/product-grade tone; admin-facing copy is plain and functional.
- Auth text updated from "Supabase Auth" to "Clerk Authentication" — branding reflects current stack.

## Visual design & UX direction

- Tailwind CSS classes, lucide-react icons; landing page uses public settings API for dynamic content.
- Auth pages render Clerk's prebuilt sign-in/sign-up widgets (replaced hand-rolled forms).
- Groq key entry is a modal component (`GroqKeyModal`) wired to server persistence via own-key save endpoint.
- UI redesign deferred until after deploy (explicit decision, optional work).

## Decisions, constraints & rationale

- **Stack (fixed)**: Neon (Postgres), Clerk (auth), Vercel (hosting). Groq-only LLM; Apibook env support wired but not blocking. Keys come from `process.env` only.
- All API routes are Vercel-native handlers (`/api/*` auto-mapped); no Express. `@vercel/node` in devDependencies.
- `vercel.json` contains only the SPA fallback (non-`/api` → `index.html`).
- Core files (`main.tsx`, `App.tsx`, `AuthContext.tsx`, `lib/api.ts`) are stable — do not touch.
- Server-side scoping verified: every route filters by Clerk user ID; admin routes check role from database; first signup becomes admin.
- Rate limits: 200/day blocks for normal users; admin bypasses.
- Source obtained via tarball extraction (git blocked in this environment).
- Working style: status updates ≤5 lines, no refactors beyond task list, read files immediately before editing.

## Open questions & assumptions

- Migration run, two-account smoke test, and Vercel deploy were not executable in-workspace (no Neon connection string, Clerk keys, or Vercel login); user follows DEPLOY.md sections A–G.
- Apibook env support exists but is untested — confirm behavior if it becomes relevant.
- UI redesign pending deploy; revisit if requested.