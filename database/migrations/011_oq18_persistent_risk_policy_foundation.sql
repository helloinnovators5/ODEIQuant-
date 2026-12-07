BEGIN;

-- OQ-18 persistent risk state is tenant/workspace scoped. New workspaces begin
-- with execution disabled and the kill switch engaged (fail closed).
CREATE TABLE control_plane.risk_policy_state (
  tenant_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  policy_version bigint NOT NULL DEFAULT 1 CHECK (policy_version > 0),
  kill_switch_enabled boolean NOT NULL DEFAULT true,
  execution_enabled boolean NOT NULL DEFAULT false,
  max_order_notional numeric(38,18) NOT NULL DEFAULT 0
    CHECK (max_order_notional >= 0),
  max_gross_exposure numeric(38,18) NOT NULL DEFAULT 0
    CHECK (max_gross_exposure >= 0),
  max_daily_loss numeric(38,18) NOT NULL DEFAULT 0
    CHECK (max_daily_loss >= 0),
  max_drawdown numeric(12,10) NOT NULL DEFAULT 0
    CHECK (max_drawdown >= 0 AND max_drawdown <= 1),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id),
  UNIQUE (workspace_id, tenant_id),
  CONSTRAINT risk_policy_workspace_tenant_fk
    FOREIGN KEY (workspace_id, tenant_id)
    REFERENCES control_plane.workspaces(id, tenant_id)
);

CREATE TABLE control_plane.risk_policy_events (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  policy_version bigint NOT NULL CHECK (policy_version > 1),
  actor_admin_user_id uuid NOT NULL REFERENCES control_plane.admin_users(id),
  change_request_id uuid REFERENCES control_plane.change_requests(id),
  change_reason text NOT NULL CHECK (length(trim(change_reason)) BETWEEN 10 AND 500),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[a-f0-9]{64}$'),
  kill_switch_enabled boolean NOT NULL,
  execution_enabled boolean NOT NULL,
  max_order_notional numeric(38,18) NOT NULL CHECK (max_order_notional >= 0),
  max_gross_exposure numeric(38,18) NOT NULL CHECK (max_gross_exposure >= 0),
  max_daily_loss numeric(38,18) NOT NULL CHECK (max_daily_loss >= 0),
  max_drawdown numeric(12,10) NOT NULL CHECK (max_drawdown >= 0 AND max_drawdown <= 1),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT risk_policy_event_workspace_fk
    FOREIGN KEY (workspace_id, tenant_id)
    REFERENCES control_plane.workspaces(id, tenant_id),
  UNIQUE (workspace_id, policy_version)
);

CREATE INDEX risk_policy_events_tenant_workspace_time_idx
  ON control_plane.risk_policy_events (tenant_id, workspace_id, occurred_at DESC);

CREATE FUNCTION control_plane.initialize_workspace_risk_policy()
RETURNS trigger LANGUAGE plpgsql AS $workspace$
BEGIN
  INSERT INTO control_plane.risk_policy_state (tenant_id, workspace_id)
  VALUES (NEW.tenant_id, NEW.id);
  RETURN NEW;
END;
$workspace$;

CREATE TRIGGER workspace_risk_policy_default
  AFTER INSERT ON control_plane.workspaces
  FOR EACH ROW EXECUTE FUNCTION control_plane.initialize_workspace_risk_policy();

INSERT INTO control_plane.risk_policy_state (tenant_id, workspace_id)
SELECT tenant_id, id FROM control_plane.workspaces
ON CONFLICT (workspace_id) DO NOTHING;

CREATE FUNCTION control_plane.apply_risk_policy_event()
RETURNS trigger LANGUAGE plpgsql AS $risk_event$
DECLARE
  current_version bigint;
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM control_plane.admin_users admin
      JOIN control_plane.tenants tenant
        ON tenant.id = NEW.tenant_id AND tenant.state = 'active'
      JOIN control_plane.workspaces workspace
        ON workspace.id = NEW.workspace_id
       AND workspace.tenant_id = NEW.tenant_id
       AND workspace.state = 'active'
      JOIN control_plane.tenant_workspace_memberships membership
        ON membership.admin_user_id = admin.id
       AND membership.tenant_id = NEW.tenant_id
       AND membership.workspace_id = NEW.workspace_id
       AND membership.state = 'active'
     WHERE admin.id = NEW.actor_admin_user_id
       AND admin.active = true
  ) THEN
    RAISE EXCEPTION 'risk policy actor requires active tenant/workspace membership'
      USING ERRCODE = '23514';
  END IF;

  SELECT policy_version INTO current_version
    FROM control_plane.risk_policy_state
   WHERE workspace_id = NEW.workspace_id
     AND tenant_id = NEW.tenant_id
   FOR UPDATE;

  IF current_version IS NULL OR NEW.policy_version <> current_version + 1 THEN
    RAISE EXCEPTION 'risk policy event version must advance exactly once'
      USING ERRCODE = '23514';
  END IF;

  UPDATE control_plane.risk_policy_state
     SET policy_version = NEW.policy_version,
         kill_switch_enabled = NEW.kill_switch_enabled,
         execution_enabled = NEW.execution_enabled,
         max_order_notional = NEW.max_order_notional,
         max_gross_exposure = NEW.max_gross_exposure,
         max_daily_loss = NEW.max_daily_loss,
         max_drawdown = NEW.max_drawdown,
         updated_at = NEW.occurred_at
   WHERE workspace_id = NEW.workspace_id
     AND tenant_id = NEW.tenant_id;

  RETURN NEW;
END;
$risk_event$;

CREATE TRIGGER risk_policy_event_applies_state
  BEFORE INSERT ON control_plane.risk_policy_events
  FOR EACH ROW EXECUTE FUNCTION control_plane.apply_risk_policy_event();

CREATE FUNCTION control_plane.reject_direct_risk_policy_state_mutation()
RETURNS trigger LANGUAGE plpgsql AS $risk_state$
BEGIN
  IF TG_OP = 'DELETE' OR pg_trigger_depth() < 2 THEN
    RAISE EXCEPTION 'risk policy state is changed only by an immutable policy event'
      USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$risk_state$;

CREATE TRIGGER risk_policy_state_event_only
  BEFORE UPDATE OR DELETE ON control_plane.risk_policy_state
  FOR EACH ROW EXECUTE FUNCTION control_plane.reject_direct_risk_policy_state_mutation();

CREATE TRIGGER risk_policy_events_append_only
  BEFORE UPDATE OR DELETE ON control_plane.risk_policy_events
  FOR EACH ROW EXECUTE FUNCTION control_plane.reject_history_mutation();
CREATE TRIGGER risk_policy_events_no_truncate
  BEFORE TRUNCATE ON control_plane.risk_policy_events
  FOR EACH STATEMENT EXECUTE FUNCTION control_plane.reject_history_mutation();

INSERT INTO control_plane.schema_migrations (version)
VALUES ('011_oq18_persistent_risk_policy_foundation');

COMMIT;
