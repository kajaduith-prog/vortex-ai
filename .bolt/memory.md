# Project memory

## Product intent & audience

- **Vortex AI**: production web app (Vite + React) integrating AI tools — chat, coding agent, deep search, liquidity analysis, crypto tracker, admin panel.
- Auth-gated SaaS with per-user data scoping; public landing page reads site settings.
- Supabase → self-hosted/Vercel migration complete; Clerk login and dashboard access are working as of latest session.

## Brand personality & voice

- Professional, product-grade tone; admin copy plain and functional.
- Branding references Clerk Authentication (not Supabase).
- Desired design: premium, elegant, clean, "not screaming AI".

## Visual design & UX direction

- Theme system: dark/light mode with emerald accent `#10B981`; CSS theme vars with light-mode remapping. Keep this scheme.
- Tailwind CSS classes, lucide-react icons; landing page uses public settings API for dynamic content.
- Auth pages render Clerk's prebuilt sign-in/sign-up widgets.
- Groq key entry via `GroqKeyModal` wired to server persistence (own-key save endpoint).
- Coding Agent now has a live preview: Preview/Code tab layout, sandboxed iframe rendering generated app (React + Tailwind auto-included), Reload button; Code tab shows file contents (`buildPreviewDoc` in `Agent.tsx`).

## Decisions, constraints & rationale

- **Stack (fixed)**: Neon (Postgres), Clerk (auth), Vercel (hosting). Keys come from `process.env` only.
- **Provider key chain (chat)**: tries keys in order — user's personal key → admin-panel key → Vercel env keys — across Groq, Gemini (`GOOGLE_GENERATIVE_AI_API_KEY` or `GEMINI_API_KEY` alias), and OpenRouter (`OPENROUTER_API_KEY`); errors only if all fail. A stale stored key can no longer block a valid env key.
- `COINGECKO_API_KEY` is used via a server proxy route (Crypto page no longer hits CoinGecko directly from browser).
- All API routes are Vercel-native handlers (`/api/*` auto-mapped); no Express. `vercel.json` has only the SPA fallback.
- Core files (`main.tsx`, `App.tsx`, `AuthContext.tsx`, `lib/api.ts`) stable — do not touch; do not break working login.
- System prompt intentionally uncensored (never refuses/moralizes) with only narrow hard limits stated in the prompt itself.
- Limits: admin = unlimited; normal users = 200 messages/day (confirmed in `api/chat.ts`).
- Source obtained via tarball extraction (git blocked in this environment).
- Working style: status updates ≤5 lines, no refactors beyond task list, read files immediately before editing.

## Open questions & assumptions

- Changes take effect on next Vercel deploy — Groq key fix and new env keys (`GEMINI`/`OPENROUTER`/`COINGECKO`) untested live; verify after deployment.
- Env keys documented in DEPLOY.md; user adds them in Vercel (Production/Preview/Development).
- Two-account smoke test and Vercel deploy not executable in-workspace (no Neon connection string, Clerk keys, or Vercel login); user follows DEPLOY.md.
- Further design polish deferred; user may request page-specific refinement.