BEGIN;

-- Backend sessions store only SHA-256 digests of opaque browser credentials.
-- Raw session cookies and CSRF tokens must never be persisted.
ALTER TABLE control_plane.admin_users
  ADD CONSTRAINT admin_users_id_subject_uq UNIQUE (id, external_subject);

CREATE TABLE control_plane.admin_sessions (
  id uuid PRIMARY KEY,
  admin_user_id uuid NOT NULL,
  issuer text NOT NULL CHECK (length(trim(issuer)) BETWEEN 1 AND 500),
  external_subject text NOT NULL CHECK (length(trim(external_subject)) BETWEEN 1 AND 255),
  session_id_hash text NOT NULL UNIQUE
    CHECK (session_id_hash ~ '^[0-9a-f]{64}$'),
  csrf_token_hash text NOT NULL
    CHECK (csrf_token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  auth_time timestamptz NOT NULL,
  mfa_context text NOT NULL CHECK (length(trim(mfa_context)) BETWEEN 1 AND 256),
  idle_expires_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revocation_reason text,
  FOREIGN KEY (admin_user_id, external_subject)
    REFERENCES control_plane.admin_users (id, external_subject),
  CHECK (last_seen_at >= created_at),
  CHECK (auth_time <= created_at),
  CHECK (idle_expires_at > created_at),
  CHECK (expires_at > created_at),
  CHECK (idle_expires_at <= expires_at),
  CHECK ((revoked_at IS NULL AND revocation_reason IS NULL)
      OR (revoked_at IS NOT NULL AND length(trim(revocation_reason)) BETWEEN 1 AND 120))
);

CREATE TRIGGER admin_sessions_no_delete
  BEFORE DELETE ON control_plane.admin_sessions
  FOR EACH ROW EXECUTE FUNCTION control_plane.reject_history_mutation();

CREATE TRIGGER admin_sessions_no_truncate
  BEFORE TRUNCATE ON control_plane.admin_sessions
  FOR EACH STATEMENT EXECUTE FUNCTION control_plane.reject_history_mutation();

CREATE INDEX admin_sessions_active_by_user_idx
  ON control_plane.admin_sessions (admin_user_id, expires_at)
  WHERE revoked_at IS NULL;

CREATE INDEX admin_sessions_expiry_idx
  ON control_plane.admin_sessions (expires_at)
  WHERE revoked_at IS NULL;

CREATE FUNCTION control_plane.enforce_admin_session_lifecycle()
RETURNS trigger LANGUAGE plpgsql AS $session$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.admin_user_id IS DISTINCT FROM OLD.admin_user_id
     OR NEW.issuer IS DISTINCT FROM OLD.issuer
     OR NEW.external_subject IS DISTINCT FROM OLD.external_subject
     OR NEW.session_id_hash IS DISTINCT FROM OLD.session_id_hash
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.auth_time IS DISTINCT FROM OLD.auth_time
     OR NEW.mfa_context IS DISTINCT FROM OLD.mfa_context THEN
    RAISE EXCEPTION 'administrative session identity and authentication context are immutable'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.last_seen_at < OLD.last_seen_at
     OR NEW.idle_expires_at < OLD.idle_expires_at THEN
    RAISE EXCEPTION 'administrative session activity and idle expiry cannot move backwards'
      USING ERRCODE = '23514';
  END IF;

  IF OLD.revoked_at IS NOT NULL
     AND (NEW.revoked_at IS DISTINCT FROM OLD.revoked_at
       OR NEW.revocation_reason IS DISTINCT FROM OLD.revocation_reason) THEN
    RAISE EXCEPTION 'administrative session revocation is permanent'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.revoked_at IS NULL AND NEW.revocation_reason IS NOT NULL THEN
    RAISE EXCEPTION 'revocation reason requires a revoked session'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$session$;

CREATE TRIGGER admin_sessions_lifecycle_guard
  BEFORE UPDATE ON control_plane.admin_sessions
  FOR EACH ROW EXECUTE FUNCTION control_plane.enforce_admin_session_lifecycle();

INSERT INTO control_plane.schema_migrations (version)
VALUES ('007_admin_session_foundation')
ON CONFLICT (version) DO NOTHING;

COMMIT;
