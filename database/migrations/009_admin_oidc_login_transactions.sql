BEGIN;

CREATE TABLE control_plane.admin_oidc_login_transactions (
  id uuid PRIMARY KEY,
  state_hash text NOT NULL UNIQUE CHECK (state_hash ~ '^[0-9a-f]{64}$'),
  issuer text NOT NULL CHECK (length(trim(issuer)) BETWEEN 1 AND 500),
  redirect_uri text NOT NULL CHECK (length(trim(redirect_uri)) BETWEEN 1 AND 2_048),
  encrypted_payload bytea NOT NULL CHECK (octet_length(encrypted_payload) BETWEEN 1 AND 16_384),
  encryption_key_reference text NOT NULL CHECK (length(trim(encryption_key_reference)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  CHECK (expires_at > created_at),
  CHECK (consumed_at IS NULL OR consumed_at >= created_at)
);

CREATE INDEX admin_oidc_login_transactions_expiry_idx
  ON control_plane.admin_oidc_login_transactions (expires_at)
  WHERE consumed_at IS NULL;

CREATE TRIGGER admin_oidc_login_transactions_no_delete
  BEFORE DELETE ON control_plane.admin_oidc_login_transactions
  FOR EACH ROW EXECUTE FUNCTION control_plane.reject_history_mutation();

CREATE TRIGGER admin_oidc_login_transactions_no_truncate
  BEFORE TRUNCATE ON control_plane.admin_oidc_login_transactions
  FOR EACH STATEMENT EXECUTE FUNCTION control_plane.reject_history_mutation();

CREATE FUNCTION control_plane.enforce_admin_oidc_login_transaction_lifecycle()
RETURNS trigger LANGUAGE plpgsql AS $oidc$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.state_hash IS DISTINCT FROM OLD.state_hash
     OR NEW.issuer IS DISTINCT FROM OLD.issuer
     OR NEW.redirect_uri IS DISTINCT FROM OLD.redirect_uri
     OR NEW.encrypted_payload IS DISTINCT FROM OLD.encrypted_payload
     OR NEW.encryption_key_reference IS DISTINCT FROM OLD.encryption_key_reference
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.expires_at IS DISTINCT FROM OLD.expires_at THEN
    RAISE EXCEPTION 'OIDC login transaction material is immutable'
      USING ERRCODE = '23514';
  END IF;
  IF OLD.consumed_at IS NOT NULL
     AND NEW.consumed_at IS DISTINCT FROM OLD.consumed_at THEN
    RAISE EXCEPTION 'OIDC login transaction consumption is permanent'
      USING ERRCODE = '23514';
  END IF;
  IF OLD.consumed_at IS NULL AND NEW.consumed_at IS NULL THEN
    RAISE EXCEPTION 'OIDC login transaction updates must consume the transaction'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$oidc$;

CREATE TRIGGER admin_oidc_login_transactions_lifecycle_guard
  BEFORE UPDATE ON control_plane.admin_oidc_login_transactions
  FOR EACH ROW EXECUTE FUNCTION control_plane.enforce_admin_oidc_login_transaction_lifecycle();

INSERT INTO control_plane.schema_migrations (version)
VALUES ('009_admin_oidc_login_transactions')
ON CONFLICT (version) DO NOTHING;

COMMIT;
