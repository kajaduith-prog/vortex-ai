import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

let client: NeonQueryFunction<false, false> | null = null;

function db() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    client = neon(url);
  }
  return client;
}

/**
 * Works both as a tagged template (sql`SELECT ...`) and as a factory
 * (sql()`SELECT ...`) — both forms exist across the handlers.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function sql(strings?: TemplateStringsArray, ...values: unknown[]): any {
  const q = db();
  if (!strings) return q;
  return q(strings, ...values);
}

export const DEFAULT_DAILY_LIMIT = 200;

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

let schemaReady: Promise<void> | null = null;

/** Creates every table/column the app needs, so a fresh Neon database works with no manual migration. */
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const q = db();
      await q`CREATE TABLE IF NOT EXISTS users (
        id text PRIMARY KEY,
        email text NOT NULL,
        role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
        daily_limit integer NOT NULL DEFAULT 200 CHECK (daily_limit >= 1 AND daily_limit <= 100000),
        uncensored_mode boolean NOT NULL DEFAULT false,
        aggressive_mode boolean NOT NULL DEFAULT false,
        own_groq_key text,
        message_count integer NOT NULL DEFAULT 0,
        messages_reset_at timestamptz NOT NULL DEFAULT now(),
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      await q`CREATE TABLE IF NOT EXISTS settings (
        id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        uncensored_mode boolean NOT NULL DEFAULT true,
        aggressive_mode boolean NOT NULL DEFAULT false,
        groq_api_key text,
        logo_url text,
        coding_provider text NOT NULL DEFAULT 'groq',
        coding_api_key text,
        coding_base_url text,
        updated_at timestamptz NOT NULL DEFAULT now()
      )`;
      await q`ALTER TABLE settings ADD COLUMN IF NOT EXISTS coding_provider text NOT NULL DEFAULT 'groq'`;
      await q`ALTER TABLE settings ADD COLUMN IF NOT EXISTS coding_api_key text`;
      await q`ALTER TABLE settings ADD COLUMN IF NOT EXISTS coding_base_url text`;
      await q`ALTER TABLE settings ADD COLUMN IF NOT EXISTS gemini_api_key text`;
      await q`ALTER TABLE settings ADD COLUMN IF NOT EXISTS openrouter_api_key text`;
      await q`ALTER TABLE settings ADD COLUMN IF NOT EXISTS chat_provider text NOT NULL DEFAULT 'groq'`;
      await q`INSERT INTO settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING`;
      await q`CREATE TABLE IF NOT EXISTS chats (
        id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
        user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title text NOT NULL DEFAULT 'New chat',
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      await q`CREATE TABLE IF NOT EXISTS messages (
        id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
        chat_id text NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
        user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
        content text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      await q`CREATE TABLE IF NOT EXISTS projects (
        id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
        user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name text NOT NULL,
        description text,
        prompt text,
        files jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      await q`CREATE TABLE IF NOT EXISTS simulations (
        id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
        user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name text NOT NULL DEFAULT 'Simulation',
        params jsonb NOT NULL DEFAULT '{}'::jsonb,
        result jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now()
      )`;
      await q`ALTER TABLE messages ADD COLUMN IF NOT EXISTS images jsonb`;
      await q`CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages (chat_id, created_at)`;
      await q`CREATE INDEX IF NOT EXISTS idx_chats_user ON chats (user_id, created_at DESC)`;
      await q`CREATE INDEX IF NOT EXISTS idx_projects_user ON projects (user_id, created_at DESC)`;
      await q`CREATE INDEX IF NOT EXISTS idx_simulations_user ON simulations (user_id, created_at DESC)`;
    })().catch((err) => {
      schemaReady = null; // retry on next request
      throw err;
    });
  }
  return schemaReady;
}

export async function getProfile(clerkUserId: string): Promise<Profile | null> {
  await ensureSchema();
  const rows = await sql`SELECT * FROM users WHERE id = ${clerkUserId}`;
  return rows[0] ?? null;
}

export async function getSettingsRow() {
  await ensureSchema();
  const rows = await sql`SELECT * FROM settings WHERE id = 1`;
  return rows[0] ?? null;
}

/** Public shape of the signed-in user's profile, merged with app-wide flags. */
export async function getProfileView(clerkUserId: string) {
  await ensureSchema();
  const rows = await sql`
    SELECT u.id, u.email, u.role, u.daily_limit, u.message_count, u.messages_reset_at,
           u.own_groq_key IS NOT NULL AS own_key_set,
           s.uncensored_mode, s.aggressive_mode,
           s.coding_provider, s.coding_api_key IS NOT NULL AS coding_key_set
    FROM users u LEFT JOIN settings s ON s.id = 1
    WHERE u.id = ${clerkUserId}`;
  const row = rows[0];
  if (!row) return null;
  // A stale 24h window reads as zero used, matching how api/chat.ts enforces it.
  const expired = new Date(row.messages_reset_at).getTime() < Date.now() - 24 * 3600 * 1000;
  return {
    ...row,
    message_count: expired ? 0 : row.message_count,
    unlimited: row.role === 'admin',
    uncensored_mode: row.uncensored_mode ?? true,
    aggressive_mode: row.aggressive_mode ?? false,
    coding_provider: row.coding_provider ?? 'groq',
    coding_key_set: row.coding_key_set ?? false,
  };
}
