# Project memory

## Product intent & audience

- **Vortex AI**: production web app (Vite + React) integrating AI tools — chat, coding agent, deep search, liquidity analysis, crypto tracker, admin panel.
- Auth-gated SaaS with per-user data scoping; public landing page reads site settings.
- Neon (Postgres) + Clerk auth, deployed to Vercel; Clerk login and dashboard access working as of latest session.

## Brand personality & voice

- Professional, product-grade tone; admin copy plain and functional.
- Desired design: premium, elegant, clean, "not screaming AI".

## Visual design & UX direction

- Theme system: dark/light mode with emerald accent `#10B981`; CSS theme vars with light-mode remapping. Keep this scheme.
- Tailwind CSS classes, lucide-react icons; landing page uses public settings API for dynamic content.
- Auth pages render Clerk's prebuilt sign-in/sign-up widgets.
- Groq key entry via `GroqKeyModal` wired to server persistence (own-key save endpoint).
- Coding Agent live preview: Preview/Code tabs, sandboxed iframe rendering generated app (React + Tailwind auto-included), Reload button; Code tab shows file contents (`buildPreviewDoc` in `Agent.tsx`).

## Decisions, constraints & rationale

- **Stack (fixed)**: Neon (Postgres), Clerk (auth), Vercel (hosting, Hobby plan). Keys come from `process.env` only.
- **Vercel Hobby limit**: max 12 serverless functions. All 13 former API routes consolidated into a single catch-all function `api/vx/[...path].ts` with an internal router (chat, deep search, chats, messages, projects, simulations, settings, admin, user sync/profile, crypto, public config). Do not add new separate `/api/*` route files — extend the catch-all router instead.
- Frontend fully migrated to `/api/vx/...` paths; dev server router updated to match. Old route files deleted; no legacy paths remain.
- Provider key chain (chat): user's personal key → admin-panel key → Vercel env keys — across Groq, Gemini (`GOOGLE_GENERATIVE_AI_API_KEY`/`GEMINI_API_KEY`), OpenRouter; errors only if all fail. Preserved inside the consolidated function.
- `COINGECKO_API_KEY` used via server proxy (now within catch-all); no direct browser calls to CoinGecko.
- `vercel.json` has only the SPA fallback; no Express.
- Core files (`main.tsx`, `App.tsx`, `AuthContext.tsx`, `lib/api.ts`) stable — do not break working login.
- System prompt intentionally uncensored (never refuses/moralizes) with only narrow hard limits stated in the prompt itself.
- Limits: admin = unlimited; normal users = 200 messages/day.
- Working style: status updates ≤5 lines, no refactors beyond task list, read files immediately before editing.

## Open questions & assumptions

- Consolidated catch-all deployment untested live — verify next Vercel deploy succeeds on Hobby and all features (chat, admin, crypto, settings, deep search) work end-to-end.
- Env keys (`GROQ`/`GEMINI`/`OPENROUTER`/`COINGECKO`) documented in DEPLOY.md; user adds them in Vercel (Production/Preview/Development).
- Full smoke test (two accounts) not executable in-workspace (no Neon connection string, Clerk keys, or Vercel login).
- Further design polish deferred; user may request page-specific refinement.