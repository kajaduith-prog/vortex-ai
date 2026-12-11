# API keys — setup and troubleshooting

All keys are set as environment variables in Vercel: **Settings → Environment Variables → add → Redeploy**. Values only take effect after a redeploy.

## Providers

| Lane | Env var | Where to get it | Free tier |
|---|---|---|---|
| Chat (primary) | `GROQ_API_KEY` | https://console.groq.com/keys | Yes, rate-limited |
| Vision + image editing | `GEMINI_API_KEY` (or `GOOGLE_GENERATIVE_AI_API_KEY`) | https://aistudio.google.com/app/apikey | Yes |
| Chat fallback | `OPENROUTER_API_KEY` | https://openrouter.ai/keys | Some free models |
| Coding engine | `APIBOOK_API_KEY` + `APIBOOK_BASE_URL` | Apibook dashboard | Varies |
| Crypto (optional) | `COINGECKO_API_KEY` | https://www.coingecko.com/en/api | Demo key raises limits |
| Quota store (optional) | `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` | https://console.upstash.com | Free tier |
| Private repos (optional) | `GITHUB_PAT` | https://github.com/settings/tokens | Free |

## Troubleshooting

### 401 Unauthorized
- The key is missing or wrong. Re-copy the value — no quotes, no spaces.
- Check the env var name matches exactly (e.g. `GROQ_API_KEY`, not `GROQ_KEY`).
- Did you redeploy after adding it?

### 403 Forbidden
- The key is valid but the plan/model is not allowed (e.g. a Gemini model not enabled for your key).
- GitHub: unauthenticated requests are heavily limited; add `GITHUB_PAT` and redeploy.

### 429 Rate limited
- The provider rejected the request for volume. The app automatically switches to the next configured provider.
- If all providers are limited, the app shows a "rate limited" notice — wait a minute and retry.
- Groq free-tier limits are per key: if many users share the same key, ask users to add their own key in Settings → Keys.

## Checking what is configured

`GET /api/vx/health` returns presence-only booleans (true/false, never key values) for every lane.