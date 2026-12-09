# Project memory

## Product intent & audience

- **Vortex AI**: production web app (Vite + React) integrating AI tools — chat, coding agent, deep search, liquidity analysis, crypto tracker, admin panel.
- Auth-gated SaaS with per-user data scoping; public landing page reads site settings.
- Neon (Postgres) + Clerk auth, deployed to Vercel; login and dashboard confirmed working on live deploy.

## Brand personality & voice

- Professional, product-grade tone; admin copy plain and functional.
- Desired design: premium, elegant, clean, "not screaming AI".

## Visual design & UX direction

- Theme system: dark/light mode with emerald accent `#10B981`; CSS theme vars with light-mode remapping. Keep this scheme.
- Tailwind CSS classes, lucide-react icons; landing page uses public settings API for dynamic content.
- Auth pages render Clerk's prebuilt sign-in/sign-up widgets.
- Groq key entry via `GroqKeyModal` wired to server persistence (own-key save endpoint).
- Coding Agent live preview: Preview/Code tabs, sandboxed iframe rendering generated app, Reload button; Code tab shows file contents (`buildPreviewDoc` in `Agent.tsx`).

## Decisions, constraints & rationale

- **Stack (fixed)**: Neon (Postgres), Clerk (auth), Vercel (hosting, Hobby plan). Keys come from `process.env` only.
- **Single catch-all API function** `api/vx/[...path].ts` with internal router (chat, deep search, chats, messages, projects, simulations, settings, admin, user sync/profile, crypto, public config). Vercel Hobby limit: max 12 serverless functions.
- **Vercel multi-segment API routing fix (verified working)**: all `/api/vx/...` funneled via `vercel.json` rewrite; the function extracts the route from the forwarded URL (not `req.query`). Never revert to `req.query.path` routing.
- Frontend uses `/api/vx/...` paths exclusively; old route files deleted.
- **Groq chat 404 fix**: root cause was the hard-coded aging model ID (`llama-3.3-70b-versatile`) being unavailable to the key. Default chat model is now `llama-3.1-8b-instant`, with automatic retry on HTTP 404 using that fallback model before moving providers.
- **Provider fallback chain (chat)**: user's personal key → admin-panel key → Vercel env keys; provider order Groq → Gemini → OpenRouter; errors only if all fail.
- Env key names supported: `GROQ_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY` or `GEMINI_API_KEY` (admin status recognizes both aliases), `OPENROUTER_API_KEY`, `COINGECKO_API_KEY`.
- `COINGECKO_API_KEY` via server proxy only; no direct browser calls to CoinGecko.
- `vercel.json` contains the SPA fallback plus the API rewrite — keep both.
- Core files (`main.tsx`, `App.tsx`, `AuthContext.tsx`, `lib/api.ts`) stable — do not break working login.
- System prompt intentionally uncensored with only narrow hard limits stated in the prompt itself.
- Limits: admin = unlimited; normal users = 200 messages/day (preserved through provider changes).
- Working style: status updates ≤5 lines, no refactors beyond task list, read files immediately before editing. User tests via real deployments — verify against live endpoints when diagnosing infra issues.

## Open questions & assumptions

- Groq 404 fix and model fallback built and build passing, but not yet confirmed by user on live deploy — verify chat works with existing `GROQ_API_KEY` after redeploy.
- Full smoke test (two accounts) not executable in-workspace (no Neon connection string, Clerk keys, or Vercel login).
- Further design polish deferred; user may request page-specific refinement.