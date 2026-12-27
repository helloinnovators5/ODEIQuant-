BEGIN;

-- Developer key management is separate from general admin access. These
-- permissions are not automatically assigned to any role.
INSERT INTO control_plane.permissions (id, permission_key, description) VALUES
  ('10000000-0000-4000-8000-000000000014', 'admin:developer-api-keys:read',
   'List API-key metadata for the active verified tenant and workspace.'),
  ('10000000-0000-4000-8000-000000000015', 'admin:developer-api-keys:manage',
   'Create, rotate and revoke tenant/workspace-scoped Developer Platform API keys.')
ON CONFLICT (permission_key) DO NOTHING;

INSERT INTO control_plane.schema_migrations (version)
VALUES ('020_developer_api_key_permissions')
ON CONFLICT (version) DO NOTHING;

COMMIT;
