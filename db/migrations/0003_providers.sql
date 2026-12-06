-- 0003: Add Gemini + OpenRouter provider support
-- Adds key columns and a preferred chat provider to the settings row.

ALTER TABLE settings ADD COLUMN IF NOT EXISTS gemini_api_key text;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS openrouter_api_key text;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS chat_provider text NOT NULL DEFAULT 'groq'
  CHECK (chat_provider IN ('groq', 'gemini', 'openrouter'));
