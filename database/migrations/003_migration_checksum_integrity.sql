BEGIN;

-- Checksums make already-applied migration files tamper-evident on later runs.
-- Existing rows are backfilled by migrate.sh while it holds the migration lock.
ALTER TABLE control_plane.schema_migrations
  ADD COLUMN checksum_sha256 text;

ALTER TABLE control_plane.schema_migrations
  ADD CONSTRAINT schema_migrations_checksum_format
  CHECK (checksum_sha256 IS NULL OR checksum_sha256 ~ '^[0-9a-f]{64}$');

INSERT INTO control_plane.schema_migrations (version)
VALUES ('003_migration_checksum_integrity')
ON CONFLICT (version) DO NOTHING;

COMMIT;
