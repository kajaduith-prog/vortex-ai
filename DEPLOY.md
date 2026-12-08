# Vortex AI — Deploy Guide (Neon + Vercel + Clerk)

Ordered, copy-pasteable. No assumed knowledge. Do these in order.

---

## A. Create the Neon database

1. Go to https://console.neon.tech and sign up / sign in.
2. Click **New Project**. Name it `vortex-ai`. Keep the suggested Postgres version and region. Click **Create**.
3. On the project **Dashboard**, find the **Connection Details** box with the **Pooled connection** toggle ON. Copy that string — it looks like `postgresql://user:pass@ep-xxxx-pooler.region.aws.neon.tech/neondb?sslmode=require`. This is **`DATABASE_URL`**.
4. Toggle **Pooled connection** OFF. Copy the direct string (`ep-xxxx` without `-pooler`). This is **`DIRECT_URL`**.
5. Recommended: create a `dev` branch (sidebar → **Branches**) and use its strings while testing; delete the branch after go-live.

## B. Set up Clerk (sign-in)

1. Go to https://dashboard.clerk.com → **Create application**. Name: `Vortex AI`.
2. Enable **Email** → password ON. Enable the **Google** social connection.
3. From **API Keys** copy:
   - Publishable key → `VITE_CLERK_PUBLISHABLE_KEY`
   - Secret key → `CLERK_SECRET_KEY`
4. Under **Configure → Domains**, add your Vercel URL (`https://<app>.vercel.app`) and your custom domain once it exists. For local dev, `http://localhost:5173` works by default.

## C. Local env + run migrations

Create `.env.local` in the project root:

```
DATABASE_URL=postgresql://...pooler.../neondb?sslmode=require
DIRECT_URL=postgresql://...direct.../neondb?sslmode=require
CLERK_SECRET_KEY=sk_test_xxx
VITE_CLERK_PUBLISHABLE_KEY=pk_test_xxx
GROQ_API_KEY=gsk_xxx
GOOGLE_GENERATIVE_AI_API_KEY=AIza...   # optional, Gemini fallback
OPENROUTER_API_KEY=sk-or-...           # optional, OpenRouter fallback
COINGECKO_API_KEY=CGxxx                # optional, Crypto Tracker rate limits
```

Apply the schema (one time, from the project root):

```
psql "$DIRECT_URL" -f db/migrations/0001_init.sql
psql "$DIRECT_URL" -f db/migrations/0002_coding_provider.sql
```

(No `psql` installed? Use the Neon SQL Editor: open each migration file, paste its contents, run.)

## D. Env var inventory

Server-only (never reach the browser):

| Name | Used for |
|---|---|
| `DATABASE_URL` | Neon pooled connection, used by the API routes |
| `DIRECT_URL` | Neon direct connection, used for migrations |
| `CLERK_SECRET_KEY` | Verifying sessions in API routes |
| `GROQ_API_KEY` | Shared Groq key for chat / deep search / coding fallback |
| `GOOGLE_GENERATIVE_AI_API_KEY` (or `GEMINI_API_KEY`) | Optional Gemini fallback for chat |
| `OPENROUTER_API_KEY` | Optional OpenRouter fallback for chat |
| `COINGECKO_API_KEY` | Optional CoinGecko key for the Crypto Tracker (higher rate limits) |
| `APIBOOK_API_KEY` | Optional shared coding-provider key |
| `APIBOOK_BASE_URL` | Optional Apibook OpenAI-compatible base URL |

Public (browser-visible — only `VITE_`-prefixed values are ever exposed):

| Name | Used for |
|---|---|
| `VITE_CLERK_PUBLISHABLE_KEY` | Clerk sign-in widget |

## E. Deploy on Vercel

1. Go to https://vercel.com/new and import the `vortex-ai` repo.
2. Framework preset: **Vite**. Build command: `npm run build`. Output directory: `dist`. (The included `vercel.json` wires the `api/` folder as serverless functions automatically.)
3. **Settings → Environment Variables**: add EVERY variable from section D to **Production, Preview and Development**.
4. Deploy. Note the `*.vercel.app` URL.
5. Back in Clerk → **Configure → Domains**: add `https://<your-vercel-url>`.

## F. Custom domain

1. Vercel → your project → **Settings → Domains** → add your domain.
2. At your DNS provider create the records Vercel shows (usually `A` → `76.76.21.21` and/or `CNAME` → `cname.vercel-dns.com`).
3. Wait for the certificate (a minute or two), then add the same domain in Clerk → **Domains**.

## G. Smoke test checklist

- [ ] Fresh signup (email/password AND Google) lands on the dashboard; that account is `admin` (Admin panel visible).
- [ ] Send messages until the daily limit is hit → blocked with a clear message.
- [ ] Admin account and an account with its own Groq key bypass the limit.
- [ ] Second account cannot see the first account's chats (API returns empty/404, not the other user's data).
- [ ] Chat, Coding Agent, Deep Search all respond.
- [ ] With no Apibook key set, Coding Agent falls back to Groq and still works.
- [ ] Settings page: saving own Groq key shows only "key set" afterwards, never the key itself.
- [ ] Admin panel: role change, daily-limit change, mode toggles, shared key save — all persist after reload.
- [ ] Liquidity simulator save/load works; Image Generator, Video Editor, Crypto Tracker, landing page all render.

## H. Alternate: Cloudflare Pages

Cloudflare Pages can host the same Vite frontend: build `npm run build`, output `dist`.
Caveat: Pages Functions run on the Workers runtime, not Node. This project's API routes use
Node-only behavior (`@neondatabase/serverless` in node mode, Clerk's Node SDK), which needs
Workers-compatible adapters (`@neondatabase/serverless` in `ws`/`fetch` mode, `clerk-js` or
`@clerk/backend` with Workers support). Do not assume it works without testing — the route
code may need adaptation. Vercel is the supported path; use Cloudflare only for the static
frontend with a separately-hosted API.
