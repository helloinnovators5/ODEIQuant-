BEGIN;

-- MAC may submit variable metadata changes for independent approval. The
-- permission is not granted to any role automatically.
INSERT INTO control_plane.permissions (id, permission_key, description)
VALUES (
  '10000000-0000-4000-8000-000000000011',
  'admin:configuration:manage',
  'Submit environment-variable metadata and secret-reference changes for independent approval.'
)
ON CONFLICT (permission_key) DO NOTHING;

INSERT INTO control_plane.schema_migrations (version)
VALUES ('014_configuration_variable_management_permission')
ON CONFLICT (version) DO NOTHING;

COMMIT;
