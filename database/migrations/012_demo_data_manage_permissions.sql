BEGIN;

-- Demo-data writes are separately permissioned from inventory reads. No role
-- receives these permissions automatically; administrators must grant them
-- through the governed role-assignment process.
INSERT INTO control_plane.permissions (id, permission_key, description) VALUES
  ('10000000-0000-4000-8000-000000000008', 'admin:demo-data:manage',
   'Enable, disable, show or hide registered synthetic demo datasets.'),
  ('10000000-0000-4000-8000-000000000009', 'admin:demo-data:remove',
   'Remove a registered synthetic demo dataset after explicit confirmation.')
ON CONFLICT (permission_key) DO NOTHING;

INSERT INTO control_plane.schema_migrations (version)
VALUES ('012_demo_data_manage_permissions')
ON CONFLICT (version) DO NOTHING;

COMMIT;
