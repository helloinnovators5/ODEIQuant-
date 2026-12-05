\set ON_ERROR_STOP on

-- The expected ledger size is supplied by the caller and never hardcoded in this file.
-- The number of migrations changes whenever the repository gains one, and a stale literal
-- would fail this suite for a reason that has nothing to do with the schema.
-- `database/scripts/test.sh` derives it from database/migrations/*.sql and passes it as
-- `-v expected_migrations=<n>`.
\if :{?expected_migrations}
\else
  \warn 'expected_migrations is not set. Run database/scripts/test.sh, or pass -v expected_migrations=<count of database/migrations/*.sql>.'
  \quit 3
\endif

BEGIN;

-- The runner must stamp every applied migration with a full SHA-256 checksum.
DO $checksum_ledger$
DECLARE missing_or_invalid integer;
BEGIN
  SELECT count(*) INTO missing_or_invalid
  FROM control_plane.schema_migrations
  WHERE checksum_sha256 IS NULL
     OR checksum_sha256 !~ '^[0-9a-f]{64}$';
  IF missing_or_invalid <> 0 THEN
    RAISE EXCEPTION 'migration checksum ledger has % missing or invalid entries', missing_or_invalid;
  END IF;
END;
$checksum_ledger$;

-- Every migration present in the repository must be recorded, and no others. The check
-- runs outside a DO block because psql does not expand variables inside dollar-quoted
-- bodies. The comparison is emitted as the literal token `true`/`false` rather than a
-- native boolean, because `\if` only accepts the documented words, not `t`/`f`.
SELECT CASE WHEN count(*) = :expected_migrations THEN 'true' ELSE 'false' END AS migration_count_matches,
       count(*) AS recorded_migrations
FROM control_plane.schema_migrations \gset
\if :migration_count_matches
\else
  \warn 'ledger records' :recorded_migrations 'migrations but the repository contains' :expected_migrations
  \quit 3
\endif

DO $oidc_transaction_schema$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
     WHERE table_schema = 'control_plane'
       AND table_name = 'admin_oidc_login_transactions'
  ) THEN
    RAISE EXCEPTION 'OIDC login transaction table is missing';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'control_plane.admin_oidc_login_transactions'::regclass
       AND tgname = 'admin_oidc_login_transactions_lifecycle_guard'
       AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'OIDC login transaction lifecycle guard is missing';
  END IF;
END;
$oidc_transaction_schema$;


-- Once stamped, a migration checksum and its ledger row cannot be rewritten,
-- deleted, or removed through TRUNCATE. The runner's initial NULL -> hash
-- backfill is the only permitted update.
DO $checksum_immutability$
BEGIN
  BEGIN
    UPDATE control_plane.schema_migrations
      SET checksum_sha256 = CASE
        WHEN checksum_sha256 = repeat('0', 64) THEN repeat('1', 64)
        ELSE repeat('0', 64)
      END
      WHERE version = '001_control_plane_foundation';
    RAISE EXCEPTION 'stamped migration checksum mutation was allowed';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  BEGIN
    DELETE FROM control_plane.schema_migrations
      WHERE version = '003_migration_checksum_integrity';
    RAISE EXCEPTION 'migration ledger deletion was allowed';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  BEGIN
    TRUNCATE control_plane.schema_migrations;
    RAISE EXCEPTION 'migration ledger truncate was allowed';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;
END;
$checksum_immutability$;

-- Administrative permission definitions are present after migration, but no
-- role or user receives privileges implicitly.
DO $permission_catalog$
DECLARE permission_total integer;
BEGIN
  SELECT count(*) INTO permission_total
    FROM control_plane.permissions
   WHERE permission_key IN (
     'admin:read',
     'admin:configuration:read',
     'admin:demo-data:read',
     'admin:change_request:read',
     'admin:change_request:create',
     'admin:change_request:decide',
     'admin:change_request:cancel'
   );
  IF permission_total <> 7 THEN
    RAISE EXCEPTION 'expected seven canonical administrative permissions, found %', permission_total;
  END IF;

  IF EXISTS (
    SELECT 1
      FROM control_plane.role_permissions assignment
      INNER JOIN control_plane.permissions permission
        ON permission.id = assignment.permission_id
     WHERE permission.permission_key LIKE 'admin:%'
  ) THEN
    RAISE EXCEPTION 'permission catalog migration must not grant roles implicitly';
  END IF;
END;
$permission_catalog$;


INSERT INTO control_plane.admin_users (id, external_subject, email) VALUES
  ('00000000-0000-0000-0000-000000000010', 'test-requester', 'requester@example.invalid'),
  ('00000000-0000-0000-0000-000000000011', 'test-approver', 'approver@example.invalid');

-- Tenant and workspace membership is anchored to active administrator records,
-- and the composite foreign key prevents a workspace being assigned to another tenant.
INSERT INTO control_plane.tenants (id, tenant_key, display_name) VALUES
  ('00000000-0000-4000-8000-000000000100', 'ci-tenant-one', 'CI Tenant One'),
  ('00000000-0000-4000-8000-000000000101', 'ci-tenant-two', 'CI Tenant Two');
INSERT INTO control_plane.workspaces (id, tenant_id, workspace_key, display_name) VALUES
  ('00000000-0000-4000-8000-000000000110',
   '00000000-0000-4000-8000-000000000100', 'primary', 'Primary Workspace'),
  ('00000000-0000-4000-8000-000000000111',
   '00000000-0000-4000-8000-000000000101', 'primary', 'Other Tenant Workspace');
INSERT INTO control_plane.tenant_workspace_memberships
  (id, admin_user_id, tenant_id, workspace_id, role_key)
VALUES
  ('00000000-0000-4000-8000-000000000120',
   '00000000-0000-0000-0000-000000000010',
   '00000000-0000-4000-8000-000000000100',
   '00000000-0000-4000-8000-000000000110', 'tenant_admin');

DO $tenant_workspace_constraints$
BEGIN
  BEGIN
    INSERT INTO control_plane.tenant_workspace_memberships
      (id, admin_user_id, tenant_id, workspace_id, role_key)
    VALUES
      ('00000000-0000-4000-8000-000000000121',
       '00000000-0000-0000-0000-000000000011',
       '00000000-0000-4000-8000-000000000101',
       '00000000-0000-4000-8000-000000000110', 'workspace_admin');
    RAISE EXCEPTION 'membership accepted a workspace owned by a different tenant';
  EXCEPTION WHEN foreign_key_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO control_plane.tenant_workspace_memberships
      (id, admin_user_id, tenant_id, workspace_id, role_key, state, revoked_at)
    VALUES
      ('00000000-0000-4000-8000-000000000122',
       '00000000-0000-0000-0000-000000000011',
       '00000000-0000-4000-8000-000000000100',
       '00000000-0000-4000-8000-000000000110', 'workspace_viewer', 'revoked', NULL);
    RAISE EXCEPTION 'revoked membership accepted without a revocation timestamp';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  IF NOT EXISTS (
    SELECT 1 FROM control_plane.tenant_workspace_memberships
    WHERE admin_user_id = '00000000-0000-0000-0000-000000000010'
      AND workspace_id = '00000000-0000-4000-8000-000000000110'
      AND state = 'active'
  ) THEN
    RAISE EXCEPTION 'valid active tenant/workspace membership was not persisted';
  END IF;
END;
$tenant_workspace_constraints$;

-- OQ-18 creates a fail-closed risk policy for every workspace. State can
-- advance only through a versioned immutable event by an active member.
DO $risk_policy_defaults$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM control_plane.risk_policy_state
     WHERE workspace_id = '00000000-0000-4000-8000-000000000110'
       AND tenant_id = '00000000-0000-4000-8000-000000000100'
       AND policy_version = 1
       AND kill_switch_enabled IS TRUE
       AND execution_enabled IS FALSE
       AND max_order_notional = 0
       AND max_gross_exposure = 0
       AND max_daily_loss = 0
       AND max_drawdown = 0
  ) THEN
    RAISE EXCEPTION 'workspace risk policy did not initialize fail-closed';
  END IF;
END;
$risk_policy_defaults$;

INSERT INTO control_plane.risk_policy_events
  (id, tenant_id, workspace_id, policy_version, actor_admin_user_id,
   change_reason, request_fingerprint, kill_switch_enabled, execution_enabled,
   max_order_notional, max_gross_exposure, max_daily_loss, max_drawdown)
VALUES
  ('00000000-0000-4000-8000-000000000140',
   '00000000-0000-4000-8000-000000000100',
   '00000000-0000-4000-8000-000000000110', 2,
   '00000000-0000-0000-0000-000000000010',
   'CI validates immutable risk policy event application',
   repeat('d', 64), true, false, 1000, 5000, 250, 0.15);

DO $risk_policy_event_gates$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM control_plane.risk_policy_state
     WHERE workspace_id = '00000000-0000-4000-8000-000000000110'
       AND policy_version = 2
       AND kill_switch_enabled IS TRUE
       AND execution_enabled IS FALSE
       AND max_order_notional = 1000
       AND max_gross_exposure = 5000
       AND max_daily_loss = 250
       AND max_drawdown = 0.15
  ) THEN
    RAISE EXCEPTION 'risk policy event did not atomically project its state';
  END IF;

  BEGIN
    UPDATE control_plane.risk_policy_state
       SET execution_enabled = true
     WHERE workspace_id = '00000000-0000-4000-8000-000000000110';
    RAISE EXCEPTION 'direct risk policy state mutation was allowed';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  BEGIN
    INSERT INTO control_plane.risk_policy_events
      (id, tenant_id, workspace_id, policy_version, actor_admin_user_id,
       change_reason, request_fingerprint, kill_switch_enabled, execution_enabled,
       max_order_notional, max_gross_exposure, max_daily_loss, max_drawdown)
    VALUES
      ('00000000-0000-4000-8000-000000000141',
       '00000000-0000-4000-8000-000000000100',
       '00000000-0000-4000-8000-000000000110', 4,
       '00000000-0000-0000-0000-000000000010',
       'Out of sequence policy version rejected',
       repeat('e', 64), true, false, 0, 0, 0, 0);
    RAISE EXCEPTION 'out-of-sequence risk policy event was allowed';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO control_plane.risk_policy_events
      (id, tenant_id, workspace_id, policy_version, actor_admin_user_id,
       change_reason, request_fingerprint, kill_switch_enabled, execution_enabled,
       max_order_notional, max_gross_exposure, max_daily_loss, max_drawdown)
    VALUES
      ('00000000-0000-4000-8000-000000000142',
       '00000000-0000-4000-8000-000000000100',
       '00000000-0000-4000-8000-000000000110', 3,
       '00000000-0000-0000-0000-000000000011',
       'Unassigned administrator must not change risk policy',
       repeat('f', 64), true, false, 0, 0, 0, 0);
    RAISE EXCEPTION 'risk policy event accepted an administrator without membership';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  BEGIN
    UPDATE control_plane.risk_policy_events
       SET change_reason = 'tampered'
     WHERE id = '00000000-0000-4000-8000-000000000140';
    RAISE EXCEPTION 'risk policy event mutation was allowed';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  BEGIN
    TRUNCATE control_plane.risk_policy_events;
    RAISE EXCEPTION 'risk policy event truncate was allowed';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;
END;
$risk_policy_event_gates$;

-- An authenticated session may persist only a workspace with an active
-- membership. The selection is server-side state and is checked by a DB trigger.
INSERT INTO control_plane.admin_sessions
  (id, admin_user_id, issuer, external_subject, session_id_hash, csrf_token_hash,
   auth_time, mfa_context, idle_expires_at, expires_at)
VALUES
  ('00000000-0000-4000-8000-000000000130',
   '00000000-0000-0000-0000-000000000010',
   'https://identity.example.invalid', 'test-requester',
   repeat('a', 64), repeat('b', 64),
   now() - interval '1 minute', 'urn:odei:mfa',
   now() + interval '15 minutes', now() + interval '8 hours');

UPDATE control_plane.admin_sessions
   SET selected_workspace_id = '00000000-0000-4000-8000-000000000110'
 WHERE id = '00000000-0000-4000-8000-000000000130';

DO $session_workspace_selection$
BEGIN
  IF (SELECT selected_workspace_id FROM control_plane.admin_sessions
       WHERE id = '00000000-0000-4000-8000-000000000130')
     <> '00000000-0000-4000-8000-000000000110'::uuid THEN
    RAISE EXCEPTION 'valid session workspace selection was not persisted';
  END IF;

  BEGIN
    UPDATE control_plane.admin_sessions
       SET selected_workspace_id = '00000000-0000-4000-8000-000000000111'
     WHERE id = '00000000-0000-4000-8000-000000000130';
    RAISE EXCEPTION 'session accepted a workspace without active administrator membership';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$session_workspace_selection$;

INSERT INTO control_plane.change_requests
  (id, requester_id, operation, target_reference, request_fingerprint, change_reason, payload)
VALUES
  ('00000000-0000-0000-0000-000000000020',
   '00000000-0000-0000-0000-000000000010',
   'environment.update', 'development/project-a',
   repeat('a', 64), 'Test approval separation and immutable request',
   '{"variable":"PUBLIC_API_URL","environment":"development"}'::jsonb);

DO $do_1$
DECLARE module_total integer; verified_total integer;
BEGIN
  SELECT count(*), count(*) FILTER (WHERE status = 'Verified built')
    INTO module_total, verified_total
  FROM control_plane.module_registry;
  IF module_total <> 24 OR verified_total <> 0 THEN
    RAISE EXCEPTION 'unexpected module baseline: total %, verified %', module_total, verified_total;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'demo_data' AND table_name = 'datasets') THEN
    RAISE EXCEPTION 'isolated demo dataset table missing';
  END IF;
END;
$do_1$;

-- A module cannot be marked verified without all six required evidence records.
DO $do_2$
BEGIN
  BEGIN
    UPDATE control_plane.module_registry
      SET status = 'Verified built' WHERE module_id = 'OQ-01';
    RAISE EXCEPTION 'verification gate failed to reject missing evidence';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$do_2$;

-- Change request payload, requester, and fingerprint cannot be altered after submission.
DO $do_3$
BEGIN
  BEGIN
    UPDATE control_plane.change_requests
      SET payload = '{"variable":"TAMPERED"}'::jsonb
      WHERE id = '00000000-0000-0000-0000-000000000020';
    RAISE EXCEPTION 'immutable request payload gate failed';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$do_3$;

-- Requesters cannot approve their own requests.
DO $do_4$
BEGIN
  BEGIN
    INSERT INTO control_plane.approvals
      (id, change_request_id, approver_id, request_fingerprint, decision, reason)
    VALUES
      ('00000000-0000-0000-0000-000000000030',
       '00000000-0000-0000-0000-000000000020',
       '00000000-0000-0000-0000-000000000010',
       repeat('a', 64), 'approved', 'Self approval must fail');
    RAISE EXCEPTION 'self-approval gate failed';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$do_4$;

-- Approval must be bound to the exact submitted request fingerprint.
DO $do_5$
BEGIN
  BEGIN
    INSERT INTO control_plane.approvals
      (id, change_request_id, approver_id, request_fingerprint, decision, reason)
    VALUES
      ('00000000-0000-0000-0000-000000000031',
       '00000000-0000-0000-0000-000000000020',
       '00000000-0000-0000-0000-000000000011',
       repeat('b', 64), 'approved', 'Fingerprint mismatch must fail');
    RAISE EXCEPTION 'approval fingerprint gate failed';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$do_5$;

-- A distinct approver can approve the exact immutable request.
INSERT INTO control_plane.approvals
  (id, change_request_id, approver_id, request_fingerprint, decision, reason)
VALUES
  ('00000000-0000-0000-0000-000000000032',
   '00000000-0000-0000-0000-000000000020',
   '00000000-0000-0000-0000-000000000011',
   repeat('a', 64), 'approved', 'Independent approval accepted');

-- Approval records cannot be edited or deleted.
DO $do_6$
BEGIN
  BEGIN
    UPDATE control_plane.approvals
      SET reason = 'tampered'
      WHERE id = '00000000-0000-0000-0000-000000000032';
    RAISE EXCEPTION 'approval immutability gate failed';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;
END;
$do_6$;

-- Approval insertion applies its immutable decision to the request state.
DO $do_7$
DECLARE current_state text;
BEGIN
  SELECT state INTO current_state FROM control_plane.change_requests
    WHERE id = '00000000-0000-0000-0000-000000000020';
  IF current_state <> 'approved' THEN
    RAISE EXCEPTION 'approval decision did not advance request state';
  END IF;
END;
$do_7$;

-- An already approved request cannot be changed to rejected without a
-- separate matching rejection decision (which cannot be added after approval).
DO $do_7a$
BEGIN
  BEGIN
    UPDATE control_plane.change_requests
      SET state = 'rejected', updated_at = now()
      WHERE id = '00000000-0000-0000-0000-000000000020';
    RAISE EXCEPTION 'state machine allowed approved -> rejected without a rejection record';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$do_7a$;

-- State transitions cannot skip execution or move backwards.
DO $do_8$
BEGIN
  BEGIN
    UPDATE control_plane.change_requests
      SET state = 'completed', updated_at = now()
      WHERE id = '00000000-0000-0000-0000-000000000020';
    RAISE EXCEPTION 'state machine allowed approved -> completed';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$do_8$;

UPDATE control_plane.change_requests
  SET state = 'executing', updated_at = now()
  WHERE id = '00000000-0000-0000-0000-000000000020';
UPDATE control_plane.change_requests
  SET state = 'completed', updated_at = now()
  WHERE id = '00000000-0000-0000-0000-000000000020';

DO $do_9$
BEGIN
  BEGIN
    UPDATE control_plane.change_requests
      SET state = 'executing', updated_at = now()
      WHERE id = '00000000-0000-0000-0000-000000000020';
    RAISE EXCEPTION 'state machine allowed completed -> executing';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$do_9$;

-- Approval is rejected once the request is no longer awaiting approval.
DO $do_10$
BEGIN
  BEGIN
    INSERT INTO control_plane.approvals
      (id, change_request_id, approver_id, request_fingerprint, decision, reason)
    VALUES
      ('00000000-0000-0000-0000-000000000033',
       '00000000-0000-0000-0000-000000000020',
       '00000000-0000-0000-0000-000000000010',
       repeat('a', 64), 'approved', 'Late approval must fail');
    RAISE EXCEPTION 'approval state gate failed';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$do_10$;

-- Rejection decisions are also recorded immutably and applied to request state.
INSERT INTO control_plane.change_requests
  (id, requester_id, operation, target_reference, request_fingerprint, change_reason, payload)
VALUES
  ('00000000-0000-0000-0000-000000000021',
   '00000000-0000-0000-0000-000000000010',
   'environment.update', 'development/project-b',
   repeat('c', 64), 'Test rejected request state transition',
   '{"variable":"OTHER_API_URL","environment":"development"}'::jsonb);
INSERT INTO control_plane.approvals
  (id, change_request_id, approver_id, request_fingerprint, decision, reason)
VALUES
  ('00000000-0000-0000-0000-000000000034',
   '00000000-0000-0000-0000-000000000021',
   '00000000-0000-0000-0000-000000000011',
   repeat('c', 64), 'rejected', 'Rejected by independent approver');
DO $do_11$
DECLARE current_state text;
BEGIN
  SELECT state INTO current_state FROM control_plane.change_requests
    WHERE id = '00000000-0000-0000-0000-000000000021';
  IF current_state <> 'rejected' THEN
    RAISE EXCEPTION 'rejection decision did not advance request state';
  END IF;
END;
$do_11$;

-- TRUNCATE must not bypass append-only protections on evidence, approvals or audit history.
DO $do_12$
BEGIN
  BEGIN
    TRUNCATE control_plane.module_evidence;
    RAISE EXCEPTION 'module evidence truncate gate failed';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;
  BEGIN
    TRUNCATE control_plane.approvals;
    RAISE EXCEPTION 'approval truncate gate failed';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;
  BEGIN
    TRUNCATE control_plane.audit_events;
    RAISE EXCEPTION 'audit truncate gate failed';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;
END;
$do_12$;

-- Module evidence and audit history are append-only.
DO $do_13$
BEGIN
  INSERT INTO control_plane.module_evidence
    (id, module_id, module_version, evidence_kind, outcome, reference)
  VALUES
    ('00000000-0000-0000-0000-000000000040',
     'OQ-01', 1, 'unit_tests', 'pass', 'ci://test-run/1');
  BEGIN
    UPDATE control_plane.module_evidence
      SET reference = 'tampered'
      WHERE id = '00000000-0000-0000-0000-000000000040';
    RAISE EXCEPTION 'module evidence immutability gate failed';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;

  INSERT INTO control_plane.audit_events (id, action, target_reference, outcome)
    VALUES ('00000000-0000-0000-0000-000000000050', 'migration_test', 'test', 'success');
  BEGIN
    DELETE FROM control_plane.audit_events
      WHERE id = '00000000-0000-0000-0000-000000000050';
    RAISE EXCEPTION 'audit immutability gate failed';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;
END;
$do_13$;

ROLLBACK;
