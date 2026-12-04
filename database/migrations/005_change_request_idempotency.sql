BEGIN;

ALTER TABLE control_plane.change_requests
  ADD COLUMN idempotency_key text;

ALTER TABLE control_plane.change_requests
  ADD CONSTRAINT change_requests_idempotency_key_valid
  CHECK (
    idempotency_key IS NULL
    OR (
      length(idempotency_key) BETWEEN 16 AND 128
      AND idempotency_key ~ '^[A-Za-z0-9._:-]+$'
    )
  );

CREATE UNIQUE INDEX change_requests_requester_idempotency_key_uq
  ON control_plane.change_requests (requester_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE OR REPLACE FUNCTION control_plane.reject_change_request_mutation()
RETURNS trigger LANGUAGE plpgsql AS $request$
BEGIN
  IF NEW.requester_id IS DISTINCT FROM OLD.requester_id
     OR NEW.operation IS DISTINCT FROM OLD.operation
     OR NEW.target_reference IS DISTINCT FROM OLD.target_reference
     OR NEW.request_fingerprint IS DISTINCT FROM OLD.request_fingerprint
     OR NEW.change_reason IS DISTINCT FROM OLD.change_reason
     OR NEW.payload IS DISTINCT FROM OLD.payload
     OR NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'change request contents, fingerprint and idempotency key are immutable'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$request$;

INSERT INTO control_plane.schema_migrations (version)
VALUES ('005_change_request_idempotency')
ON CONFLICT (version) DO NOTHING;

COMMIT;
