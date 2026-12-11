# Project memory

## Product intent & audience

- **Vortex AI**: production web app (Vite + React) integrating AI tools — chat, coding agent, deep search, image studio, image generator, liquidity analysis, crypto tracker, video editor, admin panel.
- Auth-gated SaaS with per-user data scoping; public landing page reads site settings.
- Neon (Postgres) + Clerk auth, deployed to Vercel; login/dashboard/Groq chat confirmed working on live deploy.
- All phased plans (PHASE 3–10) built and shipped; feature flags on. Fully responsive on phones and laptops (recent pass completed).

## Brand personality & voice

- Professional, product-grade tone; admin copy plain and functional.
- Desired design: premium, elegant, clean, "not screaming AI".

## Visual design & UX direction

- Theme system: dark/light mode with emerald accent `#10B981`; CSS theme vars with light-mode remapping. Keep this scheme.
- Tailwind CSS classes, lucide-react icons; landing page uses public settings API.
- **Responsive baseline**: mobile viewport meta + matching theme-color; chat sidebar is a slide-in drawer on phones; header button clusters condense to icons on narrow screens; tables (crypto, admin) scroll horizontally; coding agent inputs/preview shrink gracefully; Settings/Video Editor headers wrap. Dashboard has mobile top bar + drawer.
- Quota UI: amber at 150/200, red at 190, composer disabled at 0 with live HH:MM:SS countdown to UTC midnight. Header "N left", sidebar "N/200", composer footer read one shared quota store.
- Chat UI: sidebar lists past conversations per account (select to reload, New chat, delete).
- Code blocks: filename header, language badge, Copy with confirmation, Download with real filename; collapse past 40 lines; multi-code messages get file-count bar + Copy all + Download all as `.zip`.
- Chat images: paperclip/drag-drop/paste attach (PNG/JPG/WebP/GIF, max 4, 10 MB each), compressed to 1024px, removable thumbnails, lightbox, saved with conversation; auto-routes to Gemini vision lane.
- Coding Agent: Bolt.new-style layout, Preview/Code tabs, sandboxed iframe preview (browser module system, renders `src/App.tsx`, multi-file, lucide-react stubbed); GitHub repo analysis via paste, code-only tree capped at 400 files cached 30 min, searchable checkbox picker (warn past 60% context).
- Settings page: Providers / Keys / Docs / Limits tabs; live green/grey health dot per key; Docs signup accordion; Limits shows live usage + reset.
- Image Studio: Generate/Edit modes with click/drag upload and quick-edit chips. Image Generator uses Pollinations (keyless).
- Deep Search: top 8 DuckDuckGo results as clickable sources + cited synthesized answer.
- Speed: token-by-token streaming, connection + 1-token prewarm, memoized rendering, in-flight send aborts on resend/navigation.

## Decisions, constraints & rationale

- **Stack (fixed)**: Neon (Postgres), Clerk (auth), Vercel (hosting, Hobby plan). Keys from `process.env` only.
- **Single catch-all API function** `api/vx/[...path].ts` with internal router (Vercel Hobby: max 12 functions). Routing via `vercel.json` rewrite; route extracted from forwarded URL, never `req.query.path`.
- Groq default model `llama-3.1-8b-instant`, retry on 404 with that fallback before switching providers.
- Provider fallback chain: user personal key → admin key → Vercel env keys; Groq → Gemini → OpenRouter.
- **Env key aliases (verified in code, 2024 pass)**: Clerk accepts `VITE_CLERK_PUBLISHABLE_KEY` or `CLERK_PUBLISHABLE_KEY`/`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`; Gemini accepts `GEMINI_API_KEY` or `GOOGLE_GENERATIVE_AI_API_KEY`; `COINGECKO_API_LEVEL` optionally switches crypto key to pro tier. Aliases not yet documented in examples file (cosmetic only). Other env keys: `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `COINGECKO_API_KEY` (server proxy only), optional Upstash vars. Image editing needs a Gemini key.
- **Quota**: 200 msgs/day (admin unlimited; Deep Search counts). Server-side UTC-date counter, self-resets; Upstash when configured, Postgres fallback. Incremented only after provider success; 429 includes reset time; optimistic client rollback; `/api/vx/quota` peek endpoint.
- Coding agent repo analysis fetches from raw.githubusercontent.com (never stored); Video Editor stays a local clip-trimmer — deliberately not faked.
- `vercel.json` keeps SPA fallback + API rewrite. Core files (`main.tsx`, `App.tsx`, `AuthContext.tsx`, `lib/api.ts`) stable — do not break working login.
- **System prompt deliberately uncensored** per user's explicit direction; narrow hard boundaries only.
- **Admin access**: sole admin is Google account `pazrochristopher@gmail.com`; server rejects admin API access from other accounts even if DB row tampered.
- A stray-text corruption in the API file (around line 930) was found and removed; file compiles clean. Watch for accidental pasted text when editing.
- Working style: status updates ≤5 lines, no refactors beyond task list, read files before editing, typecheck + build before reporting done. User tests on real deployments.

## Open questions & assumptions

- Key support confirmed via code cross-check, but not runtime-verified with user-added keys in Vercel.
- Responsive pass not visually verified on a real device — user was asked to check at phone-sized width and report any cramped page.
- Upstash env vars still not added in Vercel — quota runs on Postgres fallback until added and redeployed.
- Whether Groq's own rate limits vs. app quota interact (shared keys across users) is unresolved.
- Full two-account smoke test not executable in-workspace (no Neon connection string, Clerk keys, or Vercel login).