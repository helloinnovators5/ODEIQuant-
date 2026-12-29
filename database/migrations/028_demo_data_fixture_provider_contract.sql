BEGIN;

-- A dataset must identify the trusted server-side fixture provider that owns
-- its domain records. Existing datasets remain explicitly unconfigured until
-- an operator registers a provider; destructive lifecycle actions fail closed.
ALTER TABLE demo_data.datasets
  ADD COLUMN IF NOT EXISTS provider_key text NOT NULL DEFAULT 'unconfigured';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'demo_data_datasets_provider_key_check'
       AND conrelid = 'demo_data.datasets'::regclass
  ) THEN
    ALTER TABLE demo_data.datasets
      ADD CONSTRAINT demo_data_datasets_provider_key_check
      CHECK (provider_key ~ '^[a-z][a-z0-9._-]{1,63}$');
  END IF;
END $$;

ALTER TABLE demo_data.operations
  DROP CONSTRAINT IF EXISTS operations_action_check;

ALTER TABLE demo_data.operations
  ADD CONSTRAINT operations_action_check
  CHECK (action IN ('enable', 'disable', 'show', 'hide', 'seed', 'reset', 'remove'));

INSERT INTO control_plane.schema_migrations (version)
VALUES ('028_demo_data_fixture_provider_contract')
ON CONFLICT (version) DO NOTHING;

COMMIT;
