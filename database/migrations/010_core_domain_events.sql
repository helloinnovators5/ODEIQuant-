BEGIN;

CREATE TABLE control_plane.domain_events (
  event_id uuid PRIMARY KEY,
  event_type text NOT NULL
    CHECK (event_type ~ '^[a-z][a-z0-9_.-]{1,95}$'),
  event_version integer NOT NULL CHECK (event_version BETWEEN 1 AND 1000),
  aggregate_type text NOT NULL
    CHECK (aggregate_type ~ '^[A-Z][A-Za-z0-9]{1,63}$'),
  aggregate_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  actor_id uuid NOT NULL REFERENCES control_plane.admin_users(id),
  membership_id uuid NOT NULL REFERENCES control_plane.tenant_workspace_memberships(id),
  correlation_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL
    CHECK (jsonb_typeof(payload) = 'object' AND octet_length(payload::text) <= 65536),
  payload_sha256 char(64) NOT NULL
    CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
  CONSTRAINT domain_events_workspace_tenant_fk
    FOREIGN KEY (workspace_id, tenant_id)
    REFERENCES control_plane.workspaces(id, tenant_id)
);

CREATE INDEX domain_events_tenant_workspace_time_idx
  ON control_plane.domain_events (tenant_id, workspace_id, occurred_at DESC);
CREATE INDEX domain_events_aggregate_time_idx
  ON control_plane.domain_events (aggregate_type, aggregate_id, occurred_at);
CREATE INDEX domain_events_actor_time_idx
  ON control_plane.domain_events (actor_id, occurred_at DESC);

COMMENT ON TABLE control_plane.domain_events IS
  'Append-only tenant/workspace domain events. Every event is bound to an active administrator membership at insertion time.';
COMMENT ON COLUMN control_plane.domain_events.payload_sha256 IS
  'SHA-256 of the canonical JSON payload supplied by the trusted event-envelope factory.';

CREATE FUNCTION control_plane.enforce_domain_event_active_membership()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM control_plane.tenant_workspace_memberships AS membership
      INNER JOIN control_plane.tenants AS tenant
        ON tenant.id = membership.tenant_id
      INNER JOIN control_plane.workspaces AS workspace
        ON workspace.id = membership.workspace_id
       AND workspace.tenant_id = membership.tenant_id
      INNER JOIN control_plane.admin_users AS administrator
        ON administrator.id = membership.admin_user_id
     WHERE membership.id = NEW.membership_id
       AND membership.admin_user_id = NEW.actor_id
       AND membership.tenant_id = NEW.tenant_id
       AND membership.workspace_id = NEW.workspace_id
       AND membership.state = 'active'
       AND tenant.state = 'active'
       AND workspace.state = 'active'
       AND administrator.active = TRUE
  ) THEN
    RAISE EXCEPTION 'domain event requires an active tenant workspace membership'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER domain_events_active_membership_guard
  BEFORE INSERT ON control_plane.domain_events
  FOR EACH ROW EXECUTE FUNCTION control_plane.enforce_domain_event_active_membership();

CREATE TRIGGER domain_events_append_only
  BEFORE UPDATE OR DELETE ON control_plane.domain_events
  FOR EACH ROW EXECUTE FUNCTION control_plane.reject_history_mutation();

CREATE TRIGGER domain_events_no_truncate
  BEFORE TRUNCATE ON control_plane.domain_events
  FOR EACH STATEMENT EXECUTE FUNCTION control_plane.reject_history_mutation();

INSERT INTO control_plane.schema_migrations (version)
VALUES ('010_core_domain_events')
ON CONFLICT (version) DO NOTHING;

COMMIT;
