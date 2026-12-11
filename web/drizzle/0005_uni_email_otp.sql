-- UniMe: Add 'uni_email_otp' verification method for Brevo/Resend student mail OTP
-- Run via `npm run db:migrate` or Neon SQL Editor.

ALTER TYPE public.verification_method ADD VALUE IF NOT EXISTS 'uni_email_otp';
