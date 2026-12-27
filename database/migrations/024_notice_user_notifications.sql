BEGIN;

CREATE TABLE IF NOT EXISTS control_plane.notice_user_notifications (
  id uuid PRIMARY KEY,
  notice_id uuid NOT NULL REFERENCES control_plane.notices(id) ON DELETE CASCADE,
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  recipient_user_id uuid NOT NULL REFERENCES control_plane.admin_users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  read_at timestamptz,
  UNIQUE (notice_id, recipient_user_id)
);

CREATE INDEX IF NOT EXISTS notice_user_notifications_inbox_idx
  ON control_plane.notice_user_notifications
    (tenant_id, workspace_id, recipient_user_id, created_at DESC, id DESC);

INSERT INTO control_plane.schema_migrations (version)
VALUES ('024_notice_user_notifications')
ON CONFLICT (version) DO NOTHING;

COMMIT;
