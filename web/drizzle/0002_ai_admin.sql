-- UniMe v0.4: UniMe AI Admin Settings, Per-User Quota Overrides & Privacy-Safe Usage Counters
-- Chats remain 100% local in browser localStorage; only aggregate prompt counts & config are stored.

CREATE TABLE IF NOT EXISTS public.ai_settings (
  id text PRIMARY KEY DEFAULT 'default',
  enabled boolean NOT NULL DEFAULT true,
  smart_model text NOT NULL DEFAULT 'gemini-2.5-flash',
  fast_model text NOT NULL DEFAULT 'gemini-2.5-flash-lite',
  daily_limit integer NOT NULL DEFAULT 30,
  cooldown_ms integer NOT NULL DEFAULT 3000,
  disabled_message text,
  updated_by text REFERENCES public."user"(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_ai_settings_singleton CHECK (id = 'default'),
  CONSTRAINT chk_ai_settings_daily_limit CHECK (daily_limit BETWEEN 5 AND 500),
  CONSTRAINT chk_ai_settings_cooldown_ms CHECK (cooldown_ms BETWEEN 1000 AND 30000)
);

INSERT INTO public.ai_settings (id, enabled, smart_model, fast_model, daily_limit, cooldown_ms)
VALUES ('default', true, 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 30, 3000)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.ai_user_quotas (
  user_id text PRIMARY KEY REFERENCES public."user"(id) ON DELETE CASCADE,
  daily_limit integer NOT NULL,
  note text,
  updated_by text REFERENCES public."user"(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_ai_user_quotas_daily_limit CHECK (daily_limit BETWEEN 0 AND 500)
);

CREATE TABLE IF NOT EXISTS public.ai_usage_daily (
  day text NOT NULL,
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  prompt_count integer NOT NULL DEFAULT 0,
  smart_count integer NOT NULL DEFAULT 0,
  fast_count integer NOT NULL DEFAULT 0,
  last_prompt_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day, user_id),
  CONSTRAINT chk_ai_usage_daily_counts CHECK (prompt_count >= 0 AND smart_count >= 0 AND fast_count >= 0)
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_daily_user
  ON public.ai_usage_daily (user_id, day DESC);

CREATE INDEX IF NOT EXISTS idx_ai_usage_daily_day
  ON public.ai_usage_daily (day DESC);
