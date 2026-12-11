# Project memory

## Product intent & audience

- **Vortex AI**: production web app (Vite + React) integrating AI tools — chat, coding agent, deep search, image studio, image generator, liquidity analysis, crypto tracker, video editor, admin panel.
- Auth-gated SaaS with per-user data scoping; public landing page reads site settings.
- Neon (Postgres) + Clerk auth, deployed to Vercel; login/dashboard/Groq chat confirmed working on live deploy.
- Full phased plan (PHASE 3–10) is **built and shipped**; all feature flags on (`QUOTA_HARDEN`, `CHAT_CODE_BLOCK`, `CHAT_IMAGES`, `CODING_AGENT`, `FREE_TABS`, `SETTINGS_DOCS`, `SPEED`). Loser code paths deleted, typecheck + production build pass.

## Brand personality & voice

- Professional, product-grade tone; admin copy plain and functional.
- Desired design: premium, elegant, clean, "not screaming AI".

## Visual design & UX direction

- Theme system: dark/light mode with emerald accent `#10B981`; CSS theme vars with light-mode remapping. Keep this scheme.
- Tailwind CSS classes, lucide-react icons; landing page uses public settings API.
- Quota UI: amber at 150/200, red at 190, composer disabled at 0 with live HH:MM:SS countdown to UTC midnight. Header "N left", sidebar "N/200", and composer footer all read one shared quota store — never divergent sources.
- Chat UI: sidebar lists past conversations per account (select to reload, New chat, delete).
- Code blocks (PHASE 4): filename header, language badge, Copy with confirmation, Download with real filename; collapse past 40 lines; multi-code messages get a bar with file count + Copy all + Download all as real `.zip`.
- Chat images (PHASE 5): paperclip/drag-drop/paste attach (PNG/JPG/WebP/GIF, max 4, 10 MB each), compressed to 1024px, removable thumbnails, tap-to-open lightbox, saved with conversation; image messages auto-route to Gemini vision lane.
- Coding Agent: Bolt.new-style layout, Preview/Code tabs, sandboxed iframe preview (browser module system compiles generated files, renders `src/App.tsx`, multi-file, lucide-react stubbed); GitHub repo analysis via paste (owner/name, URL, or branch), code-only tree capped at 400 files cached 30 min, searchable checkbox picker (warn past 60% context).
- Settings page: Providers / Keys / Docs / Limits tabs; live green/grey health dot per key from health endpoint; Docs = signup accordion with Vercel click-path; Limits shows live usage + reset; real "No keys configured" screen pointing to Docs.
- Image Studio: Generate/Edit modes; Edit mode has click/drag upload, prompt, quick-edit chips. Image Generator uses Pollinations (keyless).
- Deep Search: top 8 DuckDuckGo results as clickable sources + cited synthesized answer.
- Speed (PHASE 9): token-by-token streaming into bubbles, connection prewarm + 1-token prewarm on load, memoized message rendering, in-flight send aborts on resend/navigation.

## Decisions, constraints & rationale

- **Stack (fixed)**: Neon (Postgres), Clerk (auth), Vercel (hosting, Hobby plan). Keys from `process.env` only.
- **Single catch-all API function** `api/vx/[...path].ts` with internal router. Vercel Hobby limit: max 12 serverless functions. Routing: all `/api/vx/...` via `vercel.json` rewrite; route extracted from forwarded URL, never `req.query.path` (verified).
- **Groq chat fix (verified)**: default model `llama-3.1-8b-instant`, retry on 404 with that fallback before switching providers.
- Provider fallback chain: user personal key → admin key → Vercel env keys; providers Groq → Gemini → OpenRouter. Rate-limit errors in chat state that providers were tried and switched; startup log reports healthy lanes.
- Env keys: `GROQ_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`/`GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `COINGECKO_API_KEY` (server proxy only), optional `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`. Image editing needs a Gemini key. `.env.example` and per-provider troubleshooting guide (401/403/429) shipped.
- **Quota (SHIPPED)**: 200 msgs/day for normal users (admin unlimited); Deep Search also counts. Server-side counter keyed by UTC date, self-resets; Upstash Redis when configured, Postgres fallback otherwise. Incremented only after provider success; 429 includes reset time; optimistic client rollback on failure; `/api/vx/quota` peek endpoint.
- Coding agent repo analysis fetches file contents from raw.githubusercontent.com (never stored); Video Editor stays local clip-trimmer with no backend/AI — deliberately not faked.
- `vercel.json` keeps SPA fallback + API rewrite. Core files (`main.tsx`, `App.tsx`, `AuthContext.tsx`, `lib/api.ts`) stable — do not break working login.
- **System prompt deliberately uncensored** per user's explicit direction; narrow hard boundaries only.
- **Admin access**: sole admin is the Google account `pazrochristopher@gmail.com`; server rejects admin API access from other accounts even if DB row tampered.
- Working style: status updates ≤5 lines, no refactors beyond task list, read files before editing, typecheck + build before reporting done. User tests on real deployments — verify against live endpoints.

## Open questions & assumptions

- Upstash env vars still not added in Vercel — quota (and Redis precision for streaming/counter) runs on Postgres fallback until user adds them and redeploys.
- Whether Groq's own rate limits vs. app quota interact (e.g., shared keys across many users) is unresolved.
- Full smoke test with two accounts not executable in-workspace (no Neon connection string, Clerk keys, or Vercel login).