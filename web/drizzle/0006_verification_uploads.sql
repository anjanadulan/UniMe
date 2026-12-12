-- Temporary proof registry and durable deletion queue. These rows must survive
-- removal of their user until the private object has actually been removed.
CREATE TABLE IF NOT EXISTS verification_uploads (
  object_key text PRIMARY KEY,
  user_id text NOT NULL,
  stage text NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '1 hour'),
  CONSTRAINT chk_upload_stage CHECK (stage IN ('uploading', 'ready', 'retired'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_verification_uploads_current
  ON verification_uploads (user_id) WHERE stage <> 'retired';

CREATE INDEX IF NOT EXISTS idx_verification_uploads_expiry
  ON verification_uploads (expires_at);

CREATE INDEX IF NOT EXISTS idx_verifications_proof_key
  ON student_verifications (proof_object_key) WHERE proof_object_key IS NOT NULL;
