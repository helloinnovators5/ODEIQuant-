BEGIN;

-- Migration records are append-only. The runner may fill a checksum once,
-- but a stamped checksum and its migration identity can never be rewritten.
CREATE FUNCTION control_plane.enforce_schema_migration_immutability()
RETURNS trigger LANGUAGE plpgsql AS $migration$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'schema migration ledger is append-only'
      USING ERRCODE = '55000';
  END IF;

  IF NEW.version IS DISTINCT FROM OLD.version
     OR NEW.applied_at IS DISTINCT FROM OLD.applied_at
     OR (OLD.checksum_sha256 IS NOT NULL
         AND NEW.checksum_sha256 IS DISTINCT FROM OLD.checksum_sha256)
     OR (OLD.checksum_sha256 IS NULL AND NEW.checksum_sha256 IS NULL) THEN
    RAISE EXCEPTION 'schema migration identity and stamped checksum are immutable'
      USING ERRCODE = '55000';
  END IF;

  RETURN NEW;
END;
$migration$;

CREATE TRIGGER schema_migrations_append_only
  BEFORE UPDATE OR DELETE ON control_plane.schema_migrations
  FOR EACH ROW EXECUTE FUNCTION control_plane.enforce_schema_migration_immutability();

CREATE TRIGGER schema_migrations_no_truncate
  BEFORE TRUNCATE ON control_plane.schema_migrations
  FOR EACH STATEMENT EXECUTE FUNCTION control_plane.reject_history_mutation();

INSERT INTO control_plane.schema_migrations (version)
VALUES ('004_immutable_migration_ledger')
ON CONFLICT (version) DO NOTHING;

COMMIT;
