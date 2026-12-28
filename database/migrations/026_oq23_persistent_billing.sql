BEGIN;

CREATE TABLE IF NOT EXISTS control_plane.billing_subscriptions (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES control_plane.tenants(id),
  workspace_id uuid NOT NULL,
  plan_key text NOT NULL CHECK (plan_key ~ '^[a-z0-9][a-z0-9._-]{1,63}$'),
  state text NOT NULL CHECK (state IN ('trialing', 'active', 'past_due', 'suspended', 'cancelled')),
  currency varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3},
  price_minor bigint NOT NULL CHECK (price_minor BETWEEN 0 AND 9007199254740991),
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid NOT NULL REFERENCES control_plane.admin_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT billing_subscription_workspace_tenant_fk
    FOREIGN KEY (workspace_id, tenant_id)
    REFERENCES control_plane.workspaces(id, tenant_id),
  CHECK (period_end > period_start),
  UNIQUE (id, tenant_id, workspace_id)
);

CREATE INDEX IF NOT EXISTS billing_subscriptions_scope_state_idx
  ON control_plane.billing_subscriptions (tenant_id, workspace_id, state, updated_at DESC);

CREATE TABLE IF NOT EXISTS control_plane.billing_invoices (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES control_plane.tenants(id),
  workspace_id uuid NOT NULL,
  subscription_id uuid NOT NULL,
  invoice_number text NOT NULL CHECK (invoice_number ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{0,63}$'),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  line_items jsonb NOT NULL
    CHECK (
      CASE
        WHEN jsonb_typeof(line_items) = 'array'
        THEN jsonb_array_length(line_items) BETWEEN 1 AND 100
        ELSE false
      END
    ),
  tax_bps integer NOT NULL CHECK (tax_bps BETWEEN 0 AND 5000),
  subtotal_minor bigint NOT NULL CHECK (subtotal_minor BETWEEN -9007199254740991 AND 9007199254740991),
  tax_minor bigint NOT NULL CHECK (tax_minor BETWEEN -9007199254740991 AND 9007199254740991),
  total_minor bigint NOT NULL CHECK (total_minor BETWEEN -9007199254740991 AND 9007199254740991),
  status text NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'void')),
  due_at timestamptz,
  created_by uuid NOT NULL REFERENCES control_plane.admin_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT billing_invoice_subscription_scope_fk
    FOREIGN KEY (subscription_id, tenant_id, workspace_id)
    REFERENCES control_plane.billing_subscriptions(id, tenant_id, workspace_id),
  UNIQUE (tenant_id, workspace_id, invoice_number)
);

CREATE INDEX IF NOT EXISTS billing_invoices_scope_created_idx
  ON control_plane.billing_invoices (tenant_id, workspace_id, created_at DESC, id DESC);

INSERT INTO control_plane.schema_migrations (version)
VALUES ('026_oq23_persistent_billing')
ON CONFLICT (version) DO NOTHING;

COMMIT;
),
  price_minor bigint NOT NULL CHECK (price_minor BETWEEN 0 AND 9007199254740991),
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid NOT NULL REFERENCES control_plane.admin_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT billing_subscription_workspace_tenant_fk
    FOREIGN KEY (workspace_id, tenant_id)
    REFERENCES control_plane.workspaces(id, tenant_id),
  CHECK (period_end > period_start),
  UNIQUE (id, tenant_id, workspace_id)
);

CREATE INDEX IF NOT EXISTS billing_subscriptions_scope_state_idx
  ON control_plane.billing_subscriptions (tenant_id, workspace_id, state, updated_at DESC);

CREATE TABLE IF NOT EXISTS control_plane.billing_invoices (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES control_plane.tenants(id),
  workspace_id uuid NOT NULL,
  subscription_id uuid NOT NULL,
  invoice_number text NOT NULL CHECK (invoice_number ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{0,63}$'),
  currency varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3},
  line_items jsonb NOT NULL
    CHECK (jsonb_typeof(line_items) = 'array'
       AND jsonb_array_length(line_items) BETWEEN 1 AND 100),
  tax_bps integer NOT NULL CHECK (tax_bps BETWEEN 0 AND 5000),
  subtotal_minor bigint NOT NULL CHECK (subtotal_minor BETWEEN -9007199254740991 AND 9007199254740991),
  tax_minor bigint NOT NULL CHECK (tax_minor BETWEEN -9007199254740991 AND 9007199254740991),
  total_minor bigint NOT NULL CHECK (total_minor BETWEEN -9007199254740991 AND 9007199254740991),
  status text NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'void')),
  due_at timestamptz,
  created_by uuid NOT NULL REFERENCES control_plane.admin_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT billing_invoice_subscription_scope_fk
    FOREIGN KEY (subscription_id, tenant_id, workspace_id)
    REFERENCES control_plane.billing_subscriptions(id, tenant_id, workspace_id),
  UNIQUE (tenant_id, workspace_id, invoice_number)
);

CREATE INDEX IF NOT EXISTS billing_invoices_scope_created_idx
  ON control_plane.billing_invoices (tenant_id, workspace_id, created_at DESC, id DESC);

INSERT INTO control_plane.schema_migrations (version)
VALUES ('026_oq23_persistent_billing')
ON CONFLICT (version) DO NOTHING;

COMMIT;
),
  line_items jsonb NOT NULL
    CHECK (jsonb_typeof(line_items) = 'array'
       AND jsonb_array_length(line_items) BETWEEN 1 AND 100),
  tax_bps integer NOT NULL CHECK (tax_bps BETWEEN 0 AND 5000),
  subtotal_minor bigint NOT NULL CHECK (subtotal_minor BETWEEN -9007199254740991 AND 9007199254740991),
  tax_minor bigint NOT NULL CHECK (tax_minor BETWEEN -9007199254740991 AND 9007199254740991),
  total_minor bigint NOT NULL CHECK (total_minor BETWEEN -9007199254740991 AND 9007199254740991),
  status text NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'void')),
  due_at timestamptz,
  created_by uuid NOT NULL REFERENCES control_plane.admin_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT billing_invoice_subscription_scope_fk
    FOREIGN KEY (subscription_id, tenant_id, workspace_id)
    REFERENCES control_plane.billing_subscriptions(id, tenant_id, workspace_id),
  UNIQUE (tenant_id, workspace_id, invoice_number)
);

CREATE INDEX IF NOT EXISTS billing_invoices_scope_created_idx
  ON control_plane.billing_invoices (tenant_id, workspace_id, created_at DESC, id DESC);

INSERT INTO control_plane.schema_migrations (version)
VALUES ('026_oq23_persistent_billing')
ON CONFLICT (version) DO NOTHING;

COMMIT;
