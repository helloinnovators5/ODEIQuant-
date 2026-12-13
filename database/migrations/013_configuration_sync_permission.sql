BEGIN;

-- Sync requests are separately permissioned from inventory reads. No role
-- receives this permission automatically; deployment administrators must
-- grant it through the governed RBAC process.
INSERT INTO control_plane.permissions (id, permission_key, description)
VALUES (
  '10000000-0000-4000-8000-000000000010',
  'admin:configuration:sync',
  'Submit approved environment-variable synchronization requests to configured deployment providers.'
)
ON CONFLICT (permission_key) DO NOTHING;

INSERT INTO control_plane.schema_migrations (version)
VALUES ('013_configuration_sync_permission')
ON CONFLICT (version) DO NOTHING;

COMMIT;
