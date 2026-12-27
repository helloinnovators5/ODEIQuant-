BEGIN;

CREATE TABLE IF NOT EXISTS control_plane.developer_api_quota_usage (
  key_id uuid PRIMARY KEY
    REFERENCES control_plane.developer_api_keys(id) ON DELETE CASCADE,
  window_start_ms bigint NOT NULL CHECK (window_start_ms >= 0),
  window_duration_ms bigint NOT NULL CHECK (window_duration_ms BETWEEN 1000 AND 86400000),
  quota_limit bigint NOT NULL CHECK (quota_limit BETWEEN 1 AND 1000000000),
  used bigint NOT NULL CHECK (used >= 1),
  last_request_allowed boolean NOT NULL,
  updated_at timestamptz NOT NULL,
  CHECK (used <= 1000000000)
);

INSERT INTO control_plane.schema_migrations (version)
VALUES ('023_developer_api_quota_usage')
ON CONFLICT (version) DO NOTHING;

COMMIT;
