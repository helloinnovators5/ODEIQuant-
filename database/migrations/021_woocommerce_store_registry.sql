BEGIN;

-- WooCommerce connection credentials are held by an external secret provider.
-- This registry stores opaque references only; raw consumer keys/secrets and
-- webhook signing secrets must never be persisted in this table.
CREATE TABLE IF NOT EXISTS control_plane.woocommerce_stores (
  id uuid PRIMARY KEY,
  tenant_id text NOT NULL CHECK (length(tenant_id) BETWEEN 1 AND 128),
  workspace_id text NOT NULL CHECK (length(workspace_id) BETWEEN 1 AND 128),
  store_url text NOT NULL CHECK (store_url ~ '^https://'),
  consumer_key_reference varchar(256) NOT NULL,
  consumer_secret_reference varchar(256) NOT NULL,
  webhook_secret_reference varchar(256) NOT NULL,
  status text NOT NULL CHECK (status IN ('active', 'suspended', 'disconnected')),
  created_by uuid NOT NULL REFERENCES control_plane.admin_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, workspace_id, store_url),
  CHECK (consumer_key_reference ~ '^[A-Za-z0-9][A-Za-z0-9._:/-]{2,255}$'),
  CHECK (consumer_secret_reference ~ '^[A-Za-z0-9][A-Za-z0-9._:/-]{2,255}$'),
  CHECK (webhook_secret_reference ~ '^[A-Za-z0-9][A-Za-z0-9._:/-]{2,255}$')
);

CREATE INDEX IF NOT EXISTS woocommerce_stores_scope_idx
  ON control_plane.woocommerce_stores (tenant_id, workspace_id, status, created_at DESC);

INSERT INTO control_plane.schema_migrations (version)
VALUES ('021_woocommerce_store_registry')
ON CONFLICT (version) DO NOTHING;

COMMIT;
