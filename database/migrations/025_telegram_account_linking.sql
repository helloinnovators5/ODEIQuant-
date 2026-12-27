BEGIN;

CREATE TABLE IF NOT EXISTS control_plane.telegram_account_link_challenges (
  id uuid PRIMARY KEY,
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  admin_user_id uuid NOT NULL REFERENCES control_plane.admin_users(id) ON DELETE CASCADE,
  token_digest char(64) NOT NULL UNIQUE CHECK (token_digest ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL,
  consumed_at timestamptz,
  telegram_user_id text,
  telegram_username text,
  linked_at timestamptz,
  revoked_at timestamptz,
  CHECK (expires_at > created_at),
  CHECK (
    (telegram_user_id IS NULL AND linked_at IS NULL) OR
    (telegram_user_id IS NOT NULL AND linked_at IS NOT NULL AND consumed_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS telegram_account_link_pending_idx
  ON control_plane.telegram_account_link_challenges (tenant_id, workspace_id, admin_user_id, expires_at)
  WHERE consumed_at IS NULL AND revoked_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS telegram_account_link_user_unique
  ON control_plane.telegram_account_link_challenges (tenant_id, workspace_id, admin_user_id)
  WHERE telegram_user_id IS NOT NULL AND revoked_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS telegram_account_link_telegram_unique
  ON control_plane.telegram_account_link_challenges (tenant_id, workspace_id, telegram_user_id)
  WHERE telegram_user_id IS NOT NULL AND revoked_at IS NULL;

INSERT INTO control_plane.schema_migrations (version)
VALUES ('025_telegram_account_linking')
ON CONFLICT (version) DO NOTHING;

COMMIT;
