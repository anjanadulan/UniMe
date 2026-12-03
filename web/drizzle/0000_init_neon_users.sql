-- UniMe v0.2 (Neon Postgres + Better Auth): Users, Profiles, Verifications & Moderation
-- Run via `npm run db:migrate` or Neon SQL Editor.

-- 1. Better Auth Core Tables
CREATE TABLE IF NOT EXISTS public."user" (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  email_verified boolean NOT NULL DEFAULT false,
  image text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public."session" (
  id text PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  token text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  ip_address text,
  user_agent text,
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public."account" (
  id text PRIMARY KEY,
  account_id text NOT NULL,
  provider_id text NOT NULL,
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  access_token text,
  refresh_token text,
  id_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  password text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public."verification" (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_session_user_id ON public."session" (user_id);
CREATE INDEX IF NOT EXISTS idx_account_user_id ON public."account" (user_id);
CREATE INDEX IF NOT EXISTS idx_verification_identifier ON public."verification" (identifier);

-- 2. UniMe Enums
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('student', 'moderator', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.account_status AS ENUM ('active', 'restricted', 'suspended', 'deleted');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.verification_method AS ENUM ('google_uni_domain', 'student_id_card', 'moderator_vouch');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.verification_status AS ENUM ('pending', 'approved', 'rejected', 'expired');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.verification_badge AS ENUM ('unverified', 'pending', 'verified');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.contact_preference AS ENUM ('in_app', 'whatsapp_on_accept');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. UniMe Domain Tables
CREATE TABLE IF NOT EXISTS public.universities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  short_name text NOT NULL,
  allowed_email_domains text[] NOT NULL DEFAULT '{}'::text[],
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_profiles (
  user_id text PRIMARY KEY REFERENCES public."user"(id) ON DELETE CASCADE,
  role public.user_role NOT NULL DEFAULT 'student',
  account_status public.account_status NOT NULL DEFAULT 'active',
  status_reason text,
  handle text,
  display_name text NOT NULL,
  avatar_url text,
  avatar_seed text NOT NULL,
  bio text,
  university_id uuid REFERENCES public.universities(id) ON DELETE SET NULL,
  custom_university_name text,
  faculty text,
  degree_program text,
  intake_year smallint,
  skills text[] NOT NULL DEFAULT '{}'::text[],
  can_offer_services boolean NOT NULL DEFAULT false,
  whatsapp_number text,
  contact_preference public.contact_preference NOT NULL DEFAULT 'in_app',
  verification_status public.verification_badge NOT NULL DEFAULT 'unverified',
  verified_at timestamptz,
  onboarding_completed_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_user_profiles_handle_format
    CHECK (handle IS NULL OR handle ~ '^[a-z0-9_]{3,24}$'),
  CONSTRAINT chk_user_profiles_intake_year
    CHECK (intake_year IS NULL OR (intake_year BETWEEN 2015 AND 2040)),
  CONSTRAINT chk_user_profiles_bio_length
    CHECK (bio IS NULL OR char_length(bio) <= 280),
  CONSTRAINT chk_user_profiles_onboarding_complete
    CHECK (
      onboarding_completed_at IS NULL
      OR (handle IS NOT NULL AND (university_id IS NOT NULL OR custom_university_name IS NOT NULL))
    )
);

CREATE TABLE IF NOT EXISTS public.student_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  university_id uuid REFERENCES public.universities(id) ON DELETE SET NULL,
  custom_university_name text,
  method public.verification_method NOT NULL,
  status public.verification_status NOT NULL DEFAULT 'pending',
  uni_email text,
  student_reg_no_hash text,
  proof_object_key text,
  reviewed_by text REFERENCES public."user"(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  rejection_reason text,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_verifications_campus_present
    CHECK (university_id IS NOT NULL OR custom_university_name IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.user_moderation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  actor_user_id text NOT NULL REFERENCES public."user"(id) ON DELETE RESTRICT,
  action text NOT NULL,
  reason text NOT NULL,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Indexes & Partial Uniqueness
CREATE INDEX IF NOT EXISTS idx_universities_active
  ON public.universities (is_active, name);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_profiles_handle_lower
  ON public.user_profiles (lower(handle))
  WHERE handle IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_profiles_campus_verified
  ON public.user_profiles (university_id, verification_status, can_offer_services);

CREATE UNIQUE INDEX IF NOT EXISTS idx_verifications_approved_uni_email
  ON public.student_verifications (lower(uni_email))
  WHERE status = 'approved' AND uni_email IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_verifications_approved_reg_hash
  ON public.student_verifications (
    COALESCE(university_id::text, lower(custom_university_name)),
    student_reg_no_hash
  )
  WHERE status = 'approved' AND student_reg_no_hash IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_verifications_one_pending_per_user
  ON public.student_verifications (user_id)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_verifications_pending_queue
  ON public.student_verifications (created_at ASC)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_verifications_user_id
  ON public.student_verifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_moderation_events_target
  ON public.user_moderation_events (target_user_id, created_at DESC);

-- 5. Updated-at Trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_profiles_updated_at ON public.user_profiles;
CREATE TRIGGER trg_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
