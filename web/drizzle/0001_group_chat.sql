-- UniMe v0.3: All-In Campus Group Chat (chat_rooms & chat_messages)
-- Run via `npm run db:migrate` or Neon SQL Editor.

CREATE TABLE IF NOT EXISTS public.chat_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_rooms_active
  ON public.chat_rooms (is_active, slug);

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.chat_rooms(id) ON DELETE CASCADE,
  sender_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  body text NOT NULL,
  reply_to_id uuid REFERENCES public.chat_messages(id) ON DELETE SET NULL,
  deleted_at timestamptz,
  deleted_by text REFERENCES public."user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_chat_messages_body_length CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000)
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_room_timeline
  ON public.chat_messages (room_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_chat_messages_sender_recent
  ON public.chat_messages (sender_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_chat_messages_room_deleted
  ON public.chat_messages (room_id, deleted_at DESC)
  WHERE deleted_at IS NOT NULL;

-- Seed default all-in campus lounge room
INSERT INTO public.chat_rooms (slug, name, description, is_active)
VALUES (
  'general',
  'Campus Lounge',
  'All-in student group chat across Sri Lankan universities. English & emojis only.',
  true
)
ON CONFLICT (slug) DO NOTHING;
