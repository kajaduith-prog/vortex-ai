-- Vortex AI schema on Neon (plain Postgres, no RLS — all access is via the
-- serverless API which scopes every query by the authenticated Clerk user id).

CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,                       -- Clerk user id, e.g. user_2abc...
  email text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  daily_limit integer NOT NULL DEFAULT 200 CHECK (daily_limit >= 1 AND daily_limit <= 100000),
  uncensored_mode boolean NOT NULL DEFAULT false,  -- reserved for per-user override
  aggressive_mode boolean NOT NULL DEFAULT false,  -- reserved for per-user override
  own_groq_key text,
  message_count integer NOT NULL DEFAULT 0,
  messages_reset_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  uncensored_mode boolean NOT NULL DEFAULT false,
  aggressive_mode boolean NOT NULL DEFAULT false,
  groq_api_key text,
  logo_url text,
  coding_provider text NOT NULL DEFAULT 'apibook' CHECK (coding_provider IN ('apibook', 'groq')),
  coding_api_key text,
  coding_base_url text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chats (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'New chat',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  chat_id text NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projects (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  prompt text,
  files jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS simulations (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'Simulation',
  params jsonb NOT NULL DEFAULT '{}'::jsonb,
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages (chat_id, created_at);
CREATE INDEX IF NOT EXISTS idx_chats_user ON chats (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_projects_user ON projects (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_simulations_user ON simulations (user_id, created_at DESC);
