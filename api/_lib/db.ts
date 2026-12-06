import { neon } from '@neondatabase/serverless';

let cached: ReturnType<typeof neon> | null = null;

export function sql() {
  if (!cached) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    cached = neon(url);
  }
  return cached;
}

export type Profile = {
  id: string;
  email: string;
  role: 'user' | 'admin';
  message_count: number;
  messages_reset_at: string;
  daily_limit: number;
  own_groq_key: string | null;
  created_at: string;
};

export type AppSettings = {
  uncensored_mode: boolean;
  aggressive_mode: boolean;
  groq_key_set: boolean;
  coding_provider: 'apibook' | 'groq';
  coding_key_set: boolean;
  coding_base_url_set: boolean;
};

export async function getProfile(clerkUserId: string): Promise<Profile | null> {
  const rows = await sql()`SELECT * FROM users WHERE id = ${clerkUserId}`;
  return rows[0] ?? null;
}

let schemaReady = false;

// Adds newer columns on first use so a pre-existing database keeps working
// without manual migrations.
async function ensureSchema() {
  if (schemaReady) return;
  await sql()`ALTER TABLE settings ADD COLUMN IF NOT EXISTS gemini_api_key text`;
  await sql()`ALTER TABLE settings ADD COLUMN IF NOT EXISTS openrouter_api_key text`;
  await sql()`ALTER TABLE settings ADD COLUMN IF NOT EXISTS chat_provider text NOT NULL DEFAULT 'groq'`;
  schemaReady = true;
}

export async function getSettingsRow() {
  await ensureSchema();
  const rows = await sql()`SELECT * FROM settings WHERE id = 1`;
  return rows[0] ?? null;
}
