BEGIN;

-- Keep the permission vocabulary in the database so API authorization checks
-- cannot silently depend on out-of-band permission-name creation. This seeds
-- definitions only: it deliberately grants no permission to any role or user.
INSERT INTO control_plane.permissions (id, permission_key, description) VALUES
  ('10000000-0000-4000-8000-000000000001', 'admin:read',
   'Read the authoritative module registry and Master Admin Dashboard.'),
  ('10000000-0000-4000-8000-000000000002', 'admin:configuration:read',
   'Read allowlisted environment configuration metadata and opaque secret references.'),
  ('10000000-0000-4000-8000-000000000003', 'admin:demo-data:read',
   'Read isolated synthetic Demo Data metadata.'),
  ('10000000-0000-4000-8000-000000000004', 'admin:change_request:read',
   'Read sanitized change-request approval queue summaries.'),
  ('10000000-0000-4000-8000-000000000005', 'admin:change_request:create',
   'Submit a governed change request for independent approval.'),
  ('10000000-0000-4000-8000-000000000006', 'admin:change_request:decide',
   'Approve or reject a change request subject to separation of duties.'),
  ('10000000-0000-4000-8000-000000000007', 'admin:change_request:cancel',
   'Cancel an eligible change request.')
ON CONFLICT (permission_key) DO NOTHING;

INSERT INTO control_plane.schema_migrations (version)
VALUES ('006_admin_permission_catalog')
ON CONFLICT (version) DO NOTHING;

COMMIT;
