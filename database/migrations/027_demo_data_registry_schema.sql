BEGIN;

-- Durable metadata for synthetic fixture datasets. This registry never stores
-- production customer records or fixture payloads; a separate fixture engine
-- must own creation and reset of the domain records represented by a dataset.
CREATE SCHEMA IF NOT EXISTS demo_data;

CREATE TABLE IF NOT EXISTS demo_data.datasets (
  id uuid PRIMARY KEY,
  scope_id text NOT NULL CHECK (length(scope_id) BETWEEN 1 AND 200),
  synthetic boolean NOT NULL DEFAULT TRUE CHECK (synthetic IS TRUE),
  state text NOT NULL DEFAULT 'ready'
    CHECK (state IN ('ready', 'hidden', 'disabled', 'seeding', 'resetting', 'removing', 'failed')),
  removed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (removed_at IS NULL OR state = 'removing' OR state = 'failed')
);

CREATE INDEX IF NOT EXISTS demo_data_datasets_scope_state_idx
  ON demo_data.datasets (scope_id, state, created_at DESC)
  WHERE removed_at IS NULL;

CREATE TABLE IF NOT EXISTS demo_data.operations (
  id uuid PRIMARY KEY,
  dataset_id uuid NOT NULL REFERENCES demo_data.datasets(id),
  actor_id uuid NOT NULL REFERENCES control_plane.admin_users(id),
  action text NOT NULL CHECK (action IN ('enable', 'disable', 'show', 'hide', 'remove')),
  idempotency_key varchar(128) NOT NULL
    CHECK (length(idempotency_key) BETWEEN 16 AND 128)
    CHECK (idempotency_key ~ '^[A-Za-z0-9._:-]+$'),
  state text NOT NULL CHECK (state IN ('accepted', 'running', 'succeeded', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (actor_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS demo_data_operations_dataset_created_idx
  ON demo_data.operations (dataset_id, created_at DESC, id DESC);

INSERT INTO control_plane.schema_migrations (version)
VALUES ('027_demo_data_registry_schema')
ON CONFLICT (version) DO NOTHING;

COMMIT;
