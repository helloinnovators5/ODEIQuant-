BEGIN;

CREATE TABLE IF NOT EXISTS control_plane.notices (
  id uuid PRIMARY KEY,
  tenant_id text NOT NULL CHECK (length(tenant_id) BETWEEN 1 AND 128),
  workspace_id text NOT NULL CHECK (length(workspace_id) BETWEEN 1 AND 128),
  title varchar(180) NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 180),
  body text NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 20000),
  summary varchar(500) NOT NULL DEFAULT '',
  category varchar(64) NOT NULL DEFAULT 'general',
  audience jsonb NOT NULL DEFAULT '{"type":"all","ids":[]}'::jsonb
    CHECK (jsonb_typeof(audience) = 'object'),
  publish_at timestamptz,
  expires_at timestamptz,
  pinned boolean NOT NULL DEFAULT false,
  requires_acknowledgement boolean NOT NULL DEFAULT false,
  status text NOT NULL CHECK (status IN ('draft', 'scheduled', 'published', 'expired', 'archived')),
  created_by uuid NOT NULL REFERENCES control_plane.admin_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at IS NULL OR publish_at IS NULL OR expires_at > publish_at)
);

CREATE INDEX IF NOT EXISTS notices_tenant_workspace_feed_idx
  ON control_plane.notices (tenant_id, workspace_id, status, publish_at DESC, created_at DESC)
  WHERE status IN ('scheduled', 'published');

CREATE TABLE IF NOT EXISTS control_plane.notice_acknowledgements (
  notice_id uuid NOT NULL REFERENCES control_plane.notices(id) ON DELETE CASCADE,
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  user_id uuid NOT NULL,
  acknowledged_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (notice_id, user_id)
);

CREATE INDEX IF NOT EXISTS notice_acknowledgements_scope_idx
  ON control_plane.notice_acknowledgements (tenant_id, workspace_id, acknowledged_at DESC);

INSERT INTO control_plane.schema_migrations (version)
VALUES ('017_notice_board_persistence')
ON CONFLICT (version) DO NOTHING;

COMMIT;
