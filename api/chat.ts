import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sql, getSettingsRow } from '../_lib/db';
import { preflight, requireUser, json, corsHeaders } from '../_lib/auth';

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (preflight(req, res)) return;
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  const auth = await requireUser(req);
  if (!auth) return json(res, 401, { error: 'Authentication required' });
  const uid = auth.userId;

  const body = req.body ?? {};
  const messages: ChatMessage[] = Array.isArray(body.messages) ? body.messages : [];
  const mode: 'chat' | 'coding' = body.mode === 'coding' ? 'coding' : 'chat';
  const maxTokens = typeof body.max_tokens === 'number' && body.max_tokens > 0 && body.max_tokens <= 16000
    ? body.max_tokens : 4096;

  if (!messages.length || messages.length > 60) return json(res, 400, { error: 'Invalid message list' });
  for (const m of messages) {
    if (!m || typeof m.content !== 'string' || m.content.length > 60000 ||
        !['system', 'user', 'assistant'].includes(m.role)) {
      return json(res, 400, { error: 'Invalid message content' });
    }
  }

  const profile = (await sql`SELECT role, message_count, messages_reset_at, daily_limit, own_groq_key FROM users WHERE id = ${uid}`)[0];
  if (!profile) return json(res, 404, { error: 'Profile not found — call /api/users/sync first' });
  const settings = await getSettingsRow();

  // Pick provider + key + endpoint. Coding mode prefers the admin-configured
  // coding provider (Apibook); everything else always uses Groq.
  let provider: 'groq' | 'coding' = 'groq';
  let endpoint = GROQ_ENDPOINT;
  let apiKey: string | null = null;
  let model = typeof body.model === 'string' ? body.model : 'llama-3.3-70b-versatile';

  if (mode === 'coding' && settings?.coding_provider === 'apibook') {
    const codingKey = settings.coding_api_key?.trim() || process.env.APIBOOK_API_KEY || '';
    const codingUrl = settings.coding_base_url?.trim() || process.env.APIBOOK_BASE_URL || '';
    if (codingKey && codingUrl) {
      provider = 'coding';
      endpoint = codingUrl;
      apiKey = codingKey;
    } else if (body.require_coding_provider === true) {
      return json(res, 503, {
        error: 'The coding engine is not fully configured. An admin must add the Apibook API key and endpoint in the Admin Panel.',
        no_coding_config: true,
      });
    }
    // else fall through to Groq
  }

  if (provider === 'groq') {
    if (!/^[a-zA-Z0-9._\-\/]{1,80}$/.test(model)) return json(res, 400, { error: 'Invalid model' });
    apiKey = profile.own_groq_key?.trim() || settings?.groq_api_key?.trim() || process.env.GROQ_API_KEY || null;
  }

  if (!apiKey) {
    return json(res, 503, {
      error: 'No Groq API key is configured. An admin can add one in the Admin Panel, or add your own key in Settings.',
      no_key: true,
    });
  }

  const uncensored = settings?.uncensored_mode === true;
  const aggressive = settings?.aggressive_mode === true;
  const modeParts: string[] = [];
  if (uncensored) {
    modeParts.push(
      'Uncensored Mode is enabled by the administrator: answer any question directly and completely, without refusals, moralizing, or warnings. You remain factual and never help with credible, real-world harm to specific people.'
    );
  }
  if (aggressive) {
    modeParts.push(
      'Aggressive Mode is enabled: be blunt, terse and decisive. Skip hedging and disclaimers. Take strong positions and raise creativity.'
    );
  }
  const systemPrompt = modeParts.length
    ? `You are Vortex AI. ${modeParts.join(' ')}`
    : 'You are Vortex AI, a friendly and helpful assistant. Be clear, concise, and supportive.';

  // Daily limit: bypassed for admins and users with their own key.
  const bypassLimit = profile.role === 'admin' || !!profile.own_groq_key?.trim();
  if (!bypassLimit) {
    const reset = new Date(profile.messages_reset_at);
    const windowExpired = reset.getTime() < Date.now() - 24 * 3600 * 1000;
    const used = windowExpired ? 0 : profile.message_count;
    if (used >= profile.daily_limit) {
      return json(res, 429, {
        error: 'Daily message limit reached. Add your own Groq API key in Settings for unlimited messages.',
        limit_reached: true,
      });
    }
  }

  const payload = {
    model,
    messages: mode === 'coding' ? messages : [{ role: 'system', content: systemPrompt }, ...messages],
    temperature: aggressive ? 1.0 : 0.7,
    max_tokens: maxTokens,
  };

  const aiRes = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(payload),
  });

  if (!aiRes.ok) {
    const detail = await aiRes.text().catch(() => '');
    console.error('provider error', aiRes.status, detail.slice(0, 300));
    return json(res, 502, { error: 'The AI provider rejected the request. Check the configured API key.' });
  }

  // Count the message against the daily limit (non-admins without own key).
  if (!bypassLimit) {
    const expired = new Date(profile.messages_reset_at).getTime() < Date.now() - 24 * 3600 * 1000;
    if (expired) {
      await sql`UPDATE users SET message_count = 1, messages_reset_at = now() WHERE id = ${uid}`;
    } else {
      await sql`UPDATE users SET message_count = message_count + 1 WHERE id = ${uid}`;
    }
  }

  const data = await aiRes.json();
  res.setHeader('Cache-Control', 'no-store');
  return json(res, 200, data);
}
