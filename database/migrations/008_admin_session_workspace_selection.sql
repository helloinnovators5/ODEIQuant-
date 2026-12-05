BEGIN;

-- Workspace selection is server-side session state. A browser may request a
-- workspace UUID as a selector, but the database only stores it when the
-- authenticated administrator has an active membership in that workspace.
ALTER TABLE control_plane.admin_sessions
  ADD COLUMN selected_workspace_id uuid,
  ADD CONSTRAINT admin_sessions_selected_workspace_fk
    FOREIGN KEY (selected_workspace_id)
    REFERENCES control_plane.workspaces (id)
    ON DELETE RESTRICT;

CREATE INDEX admin_sessions_selected_workspace_idx
  ON control_plane.admin_sessions (admin_user_id, selected_workspace_id)
  WHERE revoked_at IS NULL AND selected_workspace_id IS NOT NULL;

CREATE FUNCTION control_plane.enforce_admin_session_workspace_membership()
RETURNS trigger LANGUAGE plpgsql AS $workspace$
BEGIN
  IF NEW.selected_workspace_id IS NOT NULL
     AND NEW.selected_workspace_id IS DISTINCT FROM OLD.selected_workspace_id
     AND NOT EXISTS (
       SELECT 1
         FROM control_plane.tenant_workspace_memberships AS membership
         INNER JOIN control_plane.tenants AS tenant
           ON tenant.id = membership.tenant_id
          AND tenant.state = 'active'
         INNER JOIN control_plane.workspaces AS workspace
           ON workspace.id = membership.workspace_id
          AND workspace.tenant_id = tenant.id
          AND workspace.state = 'active'
        WHERE membership.admin_user_id = NEW.admin_user_id
          AND membership.workspace_id = NEW.selected_workspace_id
          AND membership.state = 'active'
     ) THEN
    RAISE EXCEPTION 'selected workspace requires an active tenant membership'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$workspace$;

CREATE TRIGGER admin_sessions_workspace_membership_guard
  BEFORE UPDATE OF selected_workspace_id ON control_plane.admin_sessions
  FOR EACH ROW EXECUTE FUNCTION control_plane.enforce_admin_session_workspace_membership();

INSERT INTO control_plane.schema_migrations (version)
VALUES ('008_admin_session_workspace_selection')
ON CONFLICT (version) DO NOTHING;

COMMIT;
