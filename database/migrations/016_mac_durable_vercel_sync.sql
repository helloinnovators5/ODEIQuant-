BEGIN;

ALTER TABLE control_plane.approvals
  ADD COLUMN IF NOT EXISTS scope text,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'approvals_scope_format'
       AND conrelid = 'control_plane.approvals'::regclass
  ) THEN
    ALTER TABLE control_plane.approvals
      ADD CONSTRAINT approvals_scope_format
      CHECK (scope IS NULL OR scope ~ '^[a-z][a-z0-9:._-]{2,127}$');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'approvals_expiry_after_decision'
       AND conrelid = 'control_plane.approvals'::regclass
  ) THEN
    ALTER TABLE control_plane.approvals
      ADD CONSTRAINT approvals_expiry_after_decision
      CHECK (expires_at IS NULL OR expires_at > decided_at);
  END IF;
END;
$migration$;

CREATE INDEX IF NOT EXISTS approvals_active_scope_idx
  ON control_plane.approvals (change_request_id, scope, expires_at DESC)
  WHERE decision = 'approved';

CREATE TABLE IF NOT EXISTS control_plane.vercel_environment_sync_executions (
  request_id uuid PRIMARY KEY REFERENCES control_plane.change_requests(id),
  execution_id uuid NOT NULL UNIQUE,
  worker_id text NOT NULL CHECK (length(worker_id) BETWEEN 3 AND 128),
  state text NOT NULL CHECK (state IN ('running', 'completed', 'failed', 'partial')),
  attempt_count integer NOT NULL DEFAULT 1 CHECK (attempt_count BETWEEN 1 AND 1000),
  lease_expires_at timestamptz,
  applied_results jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(applied_results) = 'array' AND jsonb_array_length(applied_results) <= 50),
  error_code text CHECK (error_code IS NULL OR error_code ~ '^[a-z][a-z0-9_]{2,100}$'),
  reconciliation_required boolean NOT NULL DEFAULT false,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((state = 'running' AND lease_expires_at IS NOT NULL AND completed_at IS NULL)
      OR (state <> 'running' AND lease_expires_at IS NULL AND completed_at IS NOT NULL)),
  CHECK (state <> 'completed' OR (error_code IS NULL AND reconciliation_required = false)),
  CHECK (state <> 'partial' OR reconciliation_required = true)
);

CREATE INDEX IF NOT EXISTS vercel_sync_execution_state_idx
  ON control_plane.vercel_environment_sync_executions (state, lease_expires_at)
  WHERE state IN ('running', 'failed', 'partial');

INSERT INTO control_plane.schema_migrations (version)
VALUES ('016_mac_durable_vercel_sync')
ON CONFLICT (version) DO NOTHING;

COMMIT;
