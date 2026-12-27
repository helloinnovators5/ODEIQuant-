BEGIN;

CREATE TABLE IF NOT EXISTS control_plane.developer_api_keys (
  id uuid PRIMARY KEY,
  prefix varchar(40) NOT NULL UNIQUE
    CHECK (prefix ~ '^odq_(sandbox|production)_[a-f0-9]{12}$'),
  token_hash bytea NOT NULL CHECK (octet_length(token_hash) = 32),
  environment text NOT NULL CHECK (environment IN ('sandbox', 'production')),
  tenant_id text NOT NULL CHECK (length(tenant_id) BETWEEN 1 AND 128),
  workspace_id text NOT NULL CHECK (length(workspace_id) BETWEEN 1 AND 128),
  scopes text[] NOT NULL CHECK (cardinality(scopes) BETWEEN 1 AND 64),
  created_by uuid NOT NULL REFERENCES control_plane.admin_users(id),
  created_at timestamptz NOT NULL,
  expires_at timestamptz,
  revoked_at timestamptz,
  CHECK (expires_at IS NULL OR expires_at > created_at),
  CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);

CREATE INDEX IF NOT EXISTS developer_api_keys_active_environment_idx
  ON control_plane.developer_api_keys (environment, created_at DESC)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS developer_api_keys_scopes_idx
  ON control_plane.developer_api_keys USING gin (scopes);

INSERT INTO control_plane.schema_migrations (version)
VALUES ('018_developer_api_key_lifecycle')
ON CONFLICT (version) DO NOTHING;

COMMIT;
