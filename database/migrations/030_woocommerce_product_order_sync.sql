BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS woocommerce_stores_scope_identity_idx
  ON control_plane.woocommerce_stores (id, tenant_id, workspace_id);

CREATE TABLE IF NOT EXISTS control_plane.woocommerce_sync_runs (
  id uuid PRIMARY KEY,
  store_id uuid NOT NULL,
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  resource_type text NOT NULL CHECK (resource_type IN ('products', 'orders')),
  state text NOT NULL CHECK (state IN ('running', 'completed', 'partial', 'failed')),
  pages_processed integer NOT NULL DEFAULT 0 CHECK (pages_processed >= 0),
  records_seen integer NOT NULL DEFAULT 0 CHECK (records_seen >= 0),
  records_created integer NOT NULL DEFAULT 0 CHECK (records_created >= 0),
  records_updated integer NOT NULL DEFAULT 0 CHECK (records_updated >= 0),
  records_replayed integer NOT NULL DEFAULT 0 CHECK (records_replayed >= 0),
  records_stale integer NOT NULL DEFAULT 0 CHECK (records_stale >= 0),
  records_conflicted integer NOT NULL DEFAULT 0 CHECK (records_conflicted >= 0),
  error_code text,
  created_by uuid NOT NULL REFERENCES control_plane.admin_users(id),
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz,
  FOREIGN KEY (store_id, tenant_id, workspace_id)
    REFERENCES control_plane.woocommerce_stores (id, tenant_id, workspace_id),
  CHECK (
    (state = 'running' AND completed_at IS NULL) OR
    (state IN ('completed', 'partial', 'failed') AND completed_at IS NOT NULL)
  ),
  CHECK (error_code IS NULL OR error_code ~ '^[A-Z][A-Z0-9_]{1,63}$')
);

CREATE INDEX IF NOT EXISTS woocommerce_sync_runs_scope_idx
  ON control_plane.woocommerce_sync_runs (tenant_id, workspace_id, store_id, started_at DESC);

CREATE TABLE IF NOT EXISTS control_plane.woocommerce_resource_mirror (
  store_id uuid NOT NULL,
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  resource_type text NOT NULL CHECK (resource_type IN ('products', 'orders')),
  external_id bigint NOT NULL CHECK (external_id > 0),
  source_modified_at timestamptz NOT NULL,
  content_sha256 char(64) NOT NULL CHECK (content_sha256 ~ '^[0-9a-f]{64}$'),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  synced_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (store_id, resource_type, external_id),
  FOREIGN KEY (store_id, tenant_id, workspace_id)
    REFERENCES control_plane.woocommerce_stores (id, tenant_id, workspace_id)
);

CREATE INDEX IF NOT EXISTS woocommerce_resource_mirror_scope_idx
  ON control_plane.woocommerce_resource_mirror (tenant_id, workspace_id, store_id, resource_type, external_id);

INSERT INTO control_plane.schema_migrations (version)
VALUES ('030_woocommerce_product_order_sync')
ON CONFLICT (version) DO NOTHING;

COMMIT;
