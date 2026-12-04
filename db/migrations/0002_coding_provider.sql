-- Coding provider settings (Apibook or Groq) for the Coding Agent.
-- Additive; columns already exist in fresh installs via 0001, this migration
-- is for databases created before coding support was added.

ALTER TABLE settings
  ADD COLUMN IF NOT EXISTS coding_provider text NOT NULL DEFAULT 'apibook',
  ADD COLUMN IF NOT EXISTS coding_api_key text,
  ADD COLUMN IF NOT EXISTS coding_base_url text;

ALTER TABLE settings DROP CONSTRAINT IF EXISTS settings_coding_provider_check;
ALTER TABLE settings
  ADD CONSTRAINT settings_coding_provider_check
  CHECK (coding_provider IN ('apibook', 'groq'));
