BEGIN;

CREATE TYPE control_plane.tenant_state AS ENUM ('active', 'suspended', 'closed');
CREATE TYPE control_plane.workspace_state AS ENUM ('active', 'suspended', 'archived');
CREATE TYPE control_plane.membership_state AS ENUM ('active', 'suspended', 'revoked');

CREATE TABLE control_plane.tenants (
  id uuid PRIMARY KEY,
  tenant_key text NOT NULL UNIQUE
    CHECK (tenant_key ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  display_name text NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 160),
  state control_plane.tenant_state NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE control_plane.workspaces (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES control_plane.tenants(id),
  workspace_key text NOT NULL
    CHECK (workspace_key ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  display_name text NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 160),
  state control_plane.workspace_state NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, workspace_key),
  UNIQUE (id, tenant_id)
);

CREATE TABLE control_plane.tenant_workspace_memberships (
  id uuid PRIMARY KEY,
  admin_user_id uuid NOT NULL REFERENCES control_plane.admin_users(id),
  tenant_id uuid NOT NULL REFERENCES control_plane.tenants(id),
  workspace_id uuid NOT NULL,
  role_key text NOT NULL CHECK (role_key IN
    ('tenant_owner', 'tenant_admin', 'workspace_admin', 'workspace_member', 'workspace_viewer')),
  state control_plane.membership_state NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  CONSTRAINT membership_workspace_tenant_fk
    FOREIGN KEY (workspace_id, tenant_id)
    REFERENCES control_plane.workspaces(id, tenant_id),
  CONSTRAINT membership_revocation_timestamp_ck
    CHECK ((state = 'revoked' AND revoked_at IS NOT NULL)
        OR (state <> 'revoked' AND revoked_at IS NULL)),
  UNIQUE (admin_user_id, workspace_id)
);

CREATE INDEX tenant_memberships_active_principal_idx
  ON control_plane.tenant_workspace_memberships (admin_user_id, workspace_id)
  WHERE state = 'active';
CREATE INDEX tenant_memberships_tenant_workspace_idx
  ON control_plane.tenant_workspace_memberships (tenant_id, workspace_id, state);

INSERT INTO control_plane.schema_migrations (version)
VALUES ('007_tenant_workspace_memberships')
ON CONFLICT (version) DO NOTHING;

COMMIT;
