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

export async function getSettingsRow() {
  const rows = await sql()`SELECT * FROM settings WHERE id = 1`;
  return rows[0] ?? null;
}
