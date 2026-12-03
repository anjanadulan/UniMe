-- UniMe v0.2.1: Add structured non-PII AI ID pre-check metadata column
ALTER TABLE public.student_verifications
  ADD COLUMN IF NOT EXISTS ai_precheck jsonb;
