BEGIN;

-- Notice Board permissions are not granted automatically. Operators grant
-- them through the governed RBAC role-assignment workflow.
INSERT INTO control_plane.permissions (id, permission_key, description) VALUES
  ('10000000-0000-4000-8000-000000000012', 'admin:notice:read',
   'Read published Notice Board announcements within the active verified workspace.'),
  ('10000000-0000-4000-8000-000000000013', 'admin:notice:manage',
   'Create, publish, archive and manage Notice Board announcements within the active verified workspace.')
ON CONFLICT (permission_key) DO NOTHING;

INSERT INTO control_plane.schema_migrations (version)
VALUES ('019_notice_board_permissions')
ON CONFLICT (version) DO NOTHING;

COMMIT;
