import type { VercelRequest, VercelResponse } from '@vercel/node';
import { preflight, json, corsHeaders } from './_lib/auth.js';

// GET /api/crypto — server-side proxy for CoinGecko, attaching the optional
// COINGECKO_API_KEY (demo or pro) so users never hit rate limits from the browser.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (preflight(req, res)) return;
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' });

  const key = process.env.COINGECKO_API_KEY?.trim();
  const isPro = !!key && key.startsWith('CG-') === false && process.env.COINGECKO_API_LEVEL === 'pro';
  const url = new URL('https://api.coingecko.com/api/v3/coins/markets');
  url.searchParams.set('vs_currency', 'usd');
  url.searchParams.set('order', 'market_cap_desc');
  url.searchParams.set('per_page', '50');
  url.searchParams.set('page', '1');
  url.searchParams.set('sparkline', 'false');
  url.searchParams.set('price_change_percentage', '24h');

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (key) {
    if (isPro) headers['x-cg-pro-api-key'] = key;
    else headers['x-cg-demo-api-key'] = key;
  }

  try {
    const upstream = await fetch(url.toString(), { headers });
    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => '');
      console.error('coingecko error', upstream.status, detail.slice(0, 200));
      return json(res, 502, { error: `Market data unavailable (HTTP ${upstream.status})` });
    }
    const data = await upstream.json();
    res.setHeader('Cache-Control', 'public, max-age=30');
    return json(res, 200, { ...corsHeaders, coins: data });
  } catch (err) {
    return json(res, 502, { error: `Market data unavailable: ${(err as Error).message}` });
  }
}
