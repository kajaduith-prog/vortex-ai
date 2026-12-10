# Project memory

## Product intent & audience

- **Vortex AI**: production web app (Vite + React) integrating AI tools — chat, coding agent, deep search, image studio (generate + edit), liquidity analysis, crypto tracker, admin panel.
- Auth-gated SaaS with per-user data scoping; public landing page reads site settings.
- Neon (Postgres) + Clerk auth, deployed to Vercel; login and dashboard confirmed working on live deploy. Groq chat confirmed working by user.

## Brand personality & voice

- Professional, product-grade tone; admin copy plain and functional.
- Desired design: premium, elegant, clean, "not screaming AI".

## Visual design & UX direction

- Theme system: dark/light mode with emerald accent `#10B981`; CSS theme vars with light-mode remapping. Keep this scheme.
- Tailwind CSS classes, lucide-react icons; landing page uses public settings API for dynamic content.
- Auth pages render Clerk's prebuilt sign-in/sign-up widgets.
- Groq key entry via `GroqKeyModal` wired to server persistence (own-key save endpoint).
- Coding Agent UI: Bolt.new-style clean layout, Preview/Code tabs, sandboxed iframe live preview, Reload button, readable error display instead of blank screens.
- Image Studio: Generate/Edit mode switch; Edit mode supports click/drag image upload, prompt for changes, one-tap quick-edit chips (background, enhance, style, object removal).
- Chat UI: sidebar lists past conversations per account — select to reload, New chat, delete.

## Decisions, constraints & rationale

- **Stack (fixed)**: Neon (Postgres), Clerk (auth), Vercel (hosting, Hobby plan). Keys come from `process.env` only.
- **Single catch-all API function** `api/vx/[...path].ts` with internal router (chat, deep search, chats, messages, projects, simulations, settings, admin, user sync/profile, crypto, image edit, public config). Vercel Hobby limit: max 12 serverless functions.
- **Vercel multi-segment API routing fix (verified working)**: all `/api/vx/...` funneled via `vercel.json` rewrite; route extracted from forwarded URL (not `req.query`). Never revert to `req.query.path` routing.
- **Groq chat 404 fix (confirmed working)**: default chat model `llama-3.1-8b-instant`, automatic retry on HTTP 404 with that fallback before moving providers.
- **Provider fallback chain (chat)**: user's personal key → admin-panel key → Vercel env keys; provider order Groq → Gemini → OpenRouter; errors only if all fail.
- Env key names supported: `GROQ_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY` or `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `COINGECKO_API_KEY`. Image editing runs server-side via Gemini; needs a Gemini key or users get a clear missing-key message.
- `COINGECKO_API_KEY` via server proxy only; no direct browser calls to CoinGecko.
- `vercel.json` contains SPA fallback plus API rewrite — keep both.
- Core files (`main.tsx`, `App.tsx`, `AuthContext.tsx`, `lib/api.ts`) stable — do not break working login.
- **System prompt deliberately uncensored**: direct, non-moralizing answers on sensitive/controversial/fictional topics; refusals limited to narrow hard boundaries stated in the prompt itself.
- **Admin access**: sole admin is the Google account `pazrochristopher@gmail.com`. Super Admin Panel hidden from all others; server rejects admin API access from other accounts (even if DB row tampered); role changes via panel blocked for other emails.
- **Coding Agent preview rewrite (working)**: old approach stripped imports and concatenated files → blank screen. Now compiles each generated file with a browser module system and renders `src/App.tsx`; supports multi-file projects. Generated-code prompt aligned to what the sandbox supports (e.g., lucide-react imports treated as optional/stubbed).
- Chat history persists per account via chats/messages endpoints; sidebar reloads full history.
- Limits: admin = unlimited; normal users = 200 messages/day (preserved through provider changes).
- Working style: status updates ≤5 lines, no refactors beyond task list, read files immediately before editing. User tests via real deployments — verify against live endpoints when diagnosing infra issues.

## Open questions & assumptions

- Image editing depends on `GEMINI_API_KEY` being set in Vercel — user hasn't confirmed it's configured or that editing works live.
- Latest batch (preview fix, chat history sidebar, admin lockdown, image editing, uncensored prompt) not yet confirmed by user on live deploy — verify after redeploy.
- Full smoke test (two accounts) not executable in-workspace (no Neon connection string, Clerk keys, or Vercel login).
- Further design polish deferred; user may request page-specific refinement.