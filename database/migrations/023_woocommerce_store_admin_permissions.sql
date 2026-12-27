BEGIN;

-- These permissions are intentionally not assigned to any role automatically.
-- Operators grant them through the governed RBAC role-assignment workflow.
INSERT INTO control_plane.permissions (id, permission_key, description) VALUES
  ('10000000-0000-4000-8000-000000000014', 'admin:woocommerce:read',
   'Read WooCommerce stores registered to the active verified workspace.'),
  ('10000000-0000-4000-8000-000000000015', 'admin:woocommerce:manage',
   'Register, suspend, reconnect or disconnect WooCommerce stores in the active verified workspace.')
ON CONFLICT (permission_key) DO NOTHING;

INSERT INTO control_plane.schema_migrations (version)
VALUES ('023_woocommerce_store_admin_permissions')
ON CONFLICT (version) DO NOTHING;

COMMIT;
