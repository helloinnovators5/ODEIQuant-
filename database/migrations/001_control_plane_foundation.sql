BEGIN;

CREATE SCHEMA IF NOT EXISTS control_plane;
CREATE SCHEMA IF NOT EXISTS demo_data;

CREATE TYPE control_plane.module_status AS ENUM
  ('Not started', 'In progress', 'Blocked', 'In review', 'Verified built');
CREATE TYPE control_plane.job_state AS ENUM
  ('queued', 'awaiting-approval', 'running', 'succeeded', 'failed', 'rejected');
CREATE TYPE control_plane.environment_scope AS ENUM ('development', 'preview', 'production');

CREATE TABLE control_plane.schema_migrations (
  version text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE control_plane.admin_users (
  id uuid PRIMARY KEY,
  external_subject text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE control_plane.roles (
  id uuid PRIMARY KEY,
  role_key text NOT NULL UNIQUE,
  description text NOT NULL
);

CREATE TABLE control_plane.permissions (
  id uuid PRIMARY KEY,
  permission_key text NOT NULL UNIQUE,
  description text NOT NULL
);

CREATE TABLE control_plane.role_permissions (
  role_id uuid NOT NULL REFERENCES control_plane.roles(id),
  permission_id uuid NOT NULL REFERENCES control_plane.permissions(id),
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE control_plane.role_assignments (
  user_id uuid NOT NULL REFERENCES control_plane.admin_users(id),
  role_id uuid NOT NULL REFERENCES control_plane.roles(id),
  assigned_by uuid REFERENCES control_plane.admin_users(id),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE control_plane.module_registry (
  module_id text PRIMARY KEY CHECK (module_id ~ '^OQ-(0[1-9]|1[0-9]|2[0-4])$'),
  name text NOT NULL,
  division text NOT NULL,
  status control_plane.module_status NOT NULL DEFAULT 'Not started',
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  owner_user_id uuid REFERENCES control_plane.admin_users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE control_plane.module_evidence (
  id uuid PRIMARY KEY,
  module_id text NOT NULL REFERENCES control_plane.module_registry(module_id),
  module_version integer NOT NULL CHECK (module_version > 0),
  evidence_kind text NOT NULL CHECK (evidence_kind IN
    ('implementation_deployed', 'unit_tests', 'integration_tests',
     'security_review', 'acceptance_signoff', 'runtime_health')),
  outcome text NOT NULL CHECK (outcome IN ('pass', 'approved', 'healthy')),
  reference text NOT NULL CHECK (length(reference) BETWEEN 1 AND 500),
  recorded_by uuid REFERENCES control_plane.admin_users(id),
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE control_plane.environment_config (
  id uuid PRIMARY KEY,
  variable_name text NOT NULL CHECK (variable_name ~ '^[A-Z][A-Z0-9_]{1,127}$'),
  classification text NOT NULL CHECK (classification IN ('public', 'internal', 'confidential', 'secret')),
  scope text NOT NULL,
  environment control_plane.environment_scope NOT NULL,
  secret_reference text NOT NULL CHECK (length(secret_reference) BETWEEN 1 AND 500),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  sync_state text NOT NULL DEFAULT 'not-synced'
    CHECK (sync_state IN ('not-synced', 'queued', 'synced', 'drifted', 'failed')),
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (variable_name, scope, environment)
);

CREATE TABLE control_plane.change_requests (
  id uuid PRIMARY KEY,
  requester_id uuid NOT NULL REFERENCES control_plane.admin_users(id),
  operation text NOT NULL,
  target_reference text NOT NULL,
  request_fingerprint text NOT NULL CHECK (length(request_fingerprint) = 64),
  change_reason text NOT NULL CHECK (length(trim(change_reason)) BETWEEN 10 AND 500),
  payload jsonb NOT NULL,
  state text NOT NULL DEFAULT 'awaiting-approval'
    CHECK (state IN ('awaiting-approval', 'approved', 'rejected', 'cancelled', 'executing', 'completed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE control_plane.approvals (
  id uuid PRIMARY KEY,
  change_request_id uuid NOT NULL REFERENCES control_plane.change_requests(id),
  approver_id uuid NOT NULL REFERENCES control_plane.admin_users(id),
  request_fingerprint text NOT NULL CHECK (length(request_fingerprint) = 64),
  decision text NOT NULL CHECK (decision IN ('approved', 'rejected')),
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 3 AND 500),
  decided_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (change_request_id, approver_id)
);

CREATE FUNCTION control_plane.reject_change_request_mutation()
RETURNS trigger LANGUAGE plpgsql AS $request$
BEGIN
  IF NEW.requester_id IS DISTINCT FROM OLD.requester_id
     OR NEW.operation IS DISTINCT FROM OLD.operation
     OR NEW.target_reference IS DISTINCT FROM OLD.target_reference
     OR NEW.request_fingerprint IS DISTINCT FROM OLD.request_fingerprint
     OR NEW.change_reason IS DISTINCT FROM OLD.change_reason
     OR NEW.payload IS DISTINCT FROM OLD.payload
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'change request contents and fingerprint are immutable'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$request$;

CREATE TRIGGER change_request_payload_immutable
  BEFORE UPDATE ON control_plane.change_requests
  FOR EACH ROW EXECUTE FUNCTION control_plane.reject_change_request_mutation();

CREATE FUNCTION control_plane.reject_self_approval()
RETURNS trigger LANGUAGE plpgsql AS $approval$
DECLARE
  requester uuid;
  expected_fingerprint text;
  request_state text;
BEGIN
  SELECT requester_id, request_fingerprint, state
    INTO requester, expected_fingerprint, request_state
  FROM control_plane.change_requests
  WHERE id = NEW.change_request_id
  FOR UPDATE;
  IF requester IS NULL OR requester = NEW.approver_id THEN
    RAISE EXCEPTION 'requester cannot approve their own change request'
      USING ERRCODE = '23514';
  END IF;
  IF request_state <> 'awaiting-approval' THEN
    RAISE EXCEPTION 'change request is not awaiting approval'
      USING ERRCODE = '23514';
  END IF;
  IF NEW.request_fingerprint IS DISTINCT FROM expected_fingerprint THEN
    RAISE EXCEPTION 'approval fingerprint does not match immutable request'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$approval$;

CREATE TRIGGER approval_separation_of_duties
  BEFORE INSERT ON control_plane.approvals
  FOR EACH ROW EXECUTE FUNCTION control_plane.reject_self_approval();

CREATE FUNCTION control_plane.enforce_change_request_state_transition()
RETURNS trigger LANGUAGE plpgsql AS $state$
DECLARE approved_decision text;
BEGIN
  IF NEW.state = OLD.state THEN
    RETURN NEW;
  END IF;

  IF NEW.state IN ('approved', 'rejected') THEN
    SELECT decision INTO approved_decision
    FROM control_plane.approvals
    WHERE change_request_id = NEW.id
      AND decision = NEW.state
    LIMIT 1;
    IF approved_decision IS NULL THEN
      RAISE EXCEPTION 'approval or rejection state requires a matching immutable approval record'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF (OLD.state = 'awaiting-approval' AND NEW.state = 'cancelled')
     OR (OLD.state = 'approved' AND NEW.state IN ('executing', 'cancelled'))
     OR (OLD.state = 'executing' AND NEW.state IN ('completed', 'failed'))
     OR (OLD.state = 'failed' AND NEW.state IN ('executing', 'cancelled')) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'invalid change-request state transition: % -> %', OLD.state, NEW.state
    USING ERRCODE = '23514';
END;
$state$;

CREATE TRIGGER change_request_state_machine
  BEFORE UPDATE OF state ON control_plane.change_requests
  FOR EACH ROW EXECUTE FUNCTION control_plane.enforce_change_request_state_transition();

CREATE FUNCTION control_plane.apply_approval_decision()
RETURNS trigger LANGUAGE plpgsql AS $decision$
BEGIN
  UPDATE control_plane.change_requests
  SET state = NEW.decision, updated_at = clock_timestamp()
  WHERE id = NEW.change_request_id;
  RETURN NEW;
END;
$decision$;

CREATE TRIGGER approval_applies_decision
  AFTER INSERT ON control_plane.approvals
  FOR EACH ROW EXECUTE FUNCTION control_plane.apply_approval_decision();

CREATE TABLE control_plane.jobs (
  id uuid PRIMARY KEY,
  actor_id uuid NOT NULL REFERENCES control_plane.admin_users(id),
  operation_scope text NOT NULL,
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 16 AND 128),
  request_fingerprint text NOT NULL CHECK (length(request_fingerprint) = 64),
  state control_plane.job_state NOT NULL DEFAULT 'queued',
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  lease_expires_at timestamptz,
  provider_reference text,
  sanitized_result jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (actor_id, operation_scope, idempotency_key)
);

CREATE TABLE control_plane.audit_events (
  id uuid PRIMARY KEY,
  actor_id uuid REFERENCES control_plane.admin_users(id),
  action text NOT NULL,
  target_reference text NOT NULL,
  outcome text NOT NULL,
  request_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE demo_data.datasets (
  id uuid PRIMARY KEY,
  scope_id text NOT NULL,
  synthetic boolean NOT NULL DEFAULT true CHECK (synthetic IS TRUE),
  state text NOT NULL DEFAULT 'disabled'
    CHECK (state IN ('ready', 'hidden', 'disabled', 'seeding', 'resetting', 'removing', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  removed_at timestamptz
);

CREATE TABLE demo_data.operations (
  id uuid PRIMARY KEY,
  dataset_id uuid NOT NULL REFERENCES demo_data.datasets(id),
  actor_id uuid NOT NULL REFERENCES control_plane.admin_users(id),
  action text NOT NULL CHECK (action IN ('enable', 'disable', 'show', 'hide', 'seed', 'reset', 'remove')),
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 16 AND 128),
  state control_plane.job_state NOT NULL DEFAULT 'queued',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (actor_id, idempotency_key)
);

CREATE FUNCTION control_plane.reject_history_mutation()
RETURNS trigger LANGUAGE plpgsql AS $history$
BEGIN
  RAISE EXCEPTION 'append-only record: % is prohibited', TG_OP
    USING ERRCODE = '55000';
END;
$history$;

CREATE TRIGGER module_evidence_append_only
  BEFORE UPDATE OR DELETE ON control_plane.module_evidence
  FOR EACH ROW EXECUTE FUNCTION control_plane.reject_history_mutation();
CREATE TRIGGER module_evidence_no_truncate
  BEFORE TRUNCATE ON control_plane.module_evidence
  FOR EACH STATEMENT EXECUTE FUNCTION control_plane.reject_history_mutation();
CREATE TRIGGER approvals_append_only
  BEFORE UPDATE OR DELETE ON control_plane.approvals
  FOR EACH ROW EXECUTE FUNCTION control_plane.reject_history_mutation();
CREATE TRIGGER approvals_no_truncate
  BEFORE TRUNCATE ON control_plane.approvals
  FOR EACH STATEMENT EXECUTE FUNCTION control_plane.reject_history_mutation();
CREATE TRIGGER audit_events_append_only
  BEFORE UPDATE OR DELETE ON control_plane.audit_events
  FOR EACH ROW EXECUTE FUNCTION control_plane.reject_history_mutation();
CREATE TRIGGER audit_events_no_truncate
  BEFORE TRUNCATE ON control_plane.audit_events
  FOR EACH STATEMENT EXECUTE FUNCTION control_plane.reject_history_mutation();

CREATE FUNCTION control_plane.enforce_verified_module_evidence()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  required_count integer;
BEGIN
  IF NEW.status = 'Verified built' AND
     (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status OR OLD.version IS DISTINCT FROM NEW.version) THEN
    SELECT count(DISTINCT evidence_kind) INTO required_count
    FROM control_plane.module_evidence
    WHERE module_id = NEW.module_id
      AND module_version = NEW.version
      AND (
        (evidence_kind IN ('implementation_deployed', 'unit_tests', 'integration_tests')
          AND outcome = 'pass')
        OR (evidence_kind = 'security_review' AND outcome = 'approved')
        OR (evidence_kind = 'acceptance_signoff' AND outcome = 'approved')
        OR (evidence_kind = 'runtime_health' AND outcome = 'healthy')
      );
    IF required_count <> 6 THEN
      RAISE EXCEPTION 'module % cannot be Verified built: six current evidence gates are required', NEW.module_id
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER module_verified_evidence_gate
  BEFORE INSERT OR UPDATE OF status, version ON control_plane.module_registry
  FOR EACH ROW EXECUTE FUNCTION control_plane.enforce_verified_module_evidence();

INSERT INTO control_plane.module_registry (module_id, name, division) VALUES
  ('OQ-01', 'Quant Core', 'Platform foundation'),
  ('OQ-02', 'Identity & Access', 'Platform foundation'),
  ('OQ-03', 'Quant Administration', 'Platform foundation'),
  ('OQ-04', 'Compliance & Governance', 'Platform foundation'),
  ('OQ-05', 'Market Data Engine', 'Market intelligence'),
  ('OQ-06', 'Market Intelligence', 'Market intelligence'),
  ('OQ-07', 'Technical Analysis', 'Research and strategy'),
  ('OQ-08', 'Quant Research Lab', 'Research and strategy'),
  ('OQ-09', 'AI Quant Engine', 'Research and strategy'),
  ('OQ-10', 'Strategy Studio', 'Research and strategy'),
  ('OQ-11', 'Algorithmic Trading Engine', 'Execution and simulation'),
  ('OQ-12', 'Arbitrage Engine', 'Execution and simulation'),
  ('OQ-13', 'Backtesting Engine', 'Execution and simulation'),
  ('OQ-14', 'Paper Trading', 'Execution and simulation'),
  ('OQ-15', 'Order Management System', 'Execution and simulation'),
  ('OQ-16', 'Exchange & Broker Gateway', 'Execution and simulation'),
  ('OQ-17', 'Portfolio Management', 'Risk and finance'),
  ('OQ-18', 'Risk Management Engine', 'Risk and finance'),
  ('OQ-19', 'Quant Ledger', 'Risk and finance'),
  ('OQ-20', 'Treasury & Settlement', 'Risk and finance'),
  ('OQ-21', 'Strategy Marketplace', 'Ecosystem and enterprise'),
  ('OQ-22', 'Developer Platform', 'Ecosystem and enterprise'),
  ('OQ-23', 'Subscription & Billing', 'Ecosystem and enterprise'),
  ('OQ-24', 'Institutional & White Label', 'Ecosystem and enterprise');

INSERT INTO control_plane.schema_migrations (version) VALUES ('001_control_plane_foundation');

COMMIT;
