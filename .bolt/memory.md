# Project memory

## Product intent & audience

- **Vortex AI**: production web app (Vite + React) integrating AI tools — chat, coding agent, deep search, image studio, image generator, liquidity analysis, crypto tracker, video editor, admin panel.
- Auth-gated SaaS with per-user data scoping; public landing page reads site settings.
- Neon (Postgres) + Clerk auth, deployed to Vercel; login/dashboard/Groq chat confirmed working on live deploy.
- User works in phased plans (PHASE 3–10 with feature flags and checkpoints); flags must stay honest — never flip a flag for unbuilt work.

## Brand personality & voice

- Professional, product-grade tone; admin copy plain and functional.
- Desired design: premium, elegant, clean, "not screaming AI".

## Visual design & UX direction

- Theme system: dark/light mode with emerald accent `#10B981`; CSS theme vars with light-mode remapping. Keep this scheme.
- Tailwind CSS classes, lucide-react icons; landing page uses public settings API.
- Quota UI: amber at 150/200, red at 190, composer disabled at 0 with live HH:MM:SS countdown to UTC midnight. Header "N left", sidebar "N/200", and composer footer all read one shared quota store — never divergent sources.
- Chat UI: sidebar lists past conversations per account (select to reload, New chat, delete).
- Coding Agent UI: Bolt.new-style layout, Preview/Code tabs, sandboxed iframe live preview, readable errors.
- Image Studio: Generate/Edit modes; Edit mode has click/drag upload, prompt, quick-edit chips. Image Generator uses Pollinations (keyless).
- Deep Search: top 8 DuckDuckGo results as clickable sources + cited synthesized answer.

## Decisions, constraints & rationale

- **Stack (fixed)**: Neon (Postgres), Clerk (auth), Vercel (hosting, Hobby plan). Keys from `process.env` only.
- **Single catch-all API function** `api/vx/[...path].ts` with internal router (chat, deep search, chats, messages, projects, simulations, settings, admin, user sync/profile, crypto, image edit, quota, public config). Vercel Hobby limit: max 12 serverless functions.
- **Vercel routing fix (verified)**: all `/api/vx/...` via `vercel.json` rewrite; route extracted from forwarded URL, never `req.query.path`.
- **Groq chat fix (verified)**: default model `llama-3.1-8b-instant`, retry on 404 with that fallback before switching providers.
- **Provider fallback chain**: user personal key → admin key → Vercel env keys; providers Groq → Gemini → OpenRouter.
- Env keys: `GROQ_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`/`GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `COINGECKO_API_KEY` (server proxy only), optional `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`. Image editing needs a Gemini key.
- **Quota hardening (SHIPPED, flag `QUOTA_HARDEN` on)**: 200 msgs/day for normal users (admin unlimited). Server-side counter keyed by UTC date (self-resets, no cron); Upstash Redis when configured, Postgres fallback otherwise. Incremented server-side only after provider success; 429 response includes reset time; optimistic client counter rolled back on failure. `/api/vx/quota` peek endpoint.
- **Deep Search (SHIPPED, flag `FREE_TABS` on)**: real server-side DuckDuckGo HTML scraping + CODER-lane summarization with citations; counts against daily quota.
- Free tabs (verified working, no fakes): Image Generator via Pollinations keyless URL; Crypto Tracker via CoinGecko server proxy, 60s poll cap; Video Editor is a working local clip trimmer with no backend — left as-is.
- Flags still OFF (features not built yet in this session): chat images (PHASE 5), coding agent phase (PHASE 6), settings/docs (PHASE 8). Remaining planned: CodeBlock component with copy/download/zip (PHASE 4), speed work (PHASE 9), cleanup (PHASE 10).
- `vercel.json` keeps SPA fallback + API rewrite. Core files (`main.tsx`, `App.tsx`, `AuthContext.tsx`, `lib/api.ts`) stable — do not break working login.
- **System prompt deliberately uncensored** per user's explicit direction; narrow hard boundaries only.
- **Admin access**: sole admin is the Google account `pazrochristopher@gmail.com`; server rejects admin API access from other accounts even if DB row tampered.
- Coding Agent preview: browser module system compiles generated files and renders `src/App.tsx`; supports multi-file projects; lucide-react imports stubbed/optional in sandbox.
- Working style: status updates ≤5 lines, no refactors beyond task list, read files before editing, typecheck + build before reporting done. User tests on real deployments — verify against live endpoints.

## Open questions & assumptions

- Upstash env vars not yet added in Vercel — quota currently runs on the Postgres fallback until user adds them and redeploys.
- Whether Groq's own rate limits vs. app quota interact (e.g., shared keys across many users) is unresolved.
- Phases 4–10 not yet built/confirmed; PHASE 4 (CodeBlock) and PHASE 5 (chat images) are next in the user's plan.
- Full smoke test with two accounts not executable in-workspace (no Neon connection string, Clerk keys, or Vercel login).