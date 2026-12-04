\set ON_ERROR_STOP on
BEGIN;

-- The runner must stamp every applied migration with a full SHA-256 checksum.
DO $checksum_ledger$
DECLARE missing_or_invalid integer;
BEGIN
  SELECT count(*) INTO missing_or_invalid
  FROM control_plane.schema_migrations
  WHERE checksum_sha256 IS NULL
     OR checksum_sha256 !~ '^[0-9a-f]{64}
INSERT INTO control_plane.admin_users (id, external_subject, email) VALUES
  ('00000000-0000-0000-0000-000000000010', 'test-requester', 'requester@example.invalid'),
  ('00000000-0000-0000-0000-000000000011', 'test-approver', 'approver@example.invalid');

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
;
  IF missing_or_invalid <> 0 THEN
    RAISE EXCEPTION 'migration checksum ledger has % missing or invalid entries', missing_or_invalid;
  END IF;
  IF (SELECT count(*) FROM control_plane.schema_migrations) <> 3 THEN
    RAISE EXCEPTION 'expected exactly three recorded migrations';
  END IF;
END;
$checksum_ledger$;

INSERT INTO control_plane.admin_users (id, external_subject, email) VALUES
  ('00000000-0000-0000-0000-000000000010', 'test-requester', 'requester@example.invalid'),
  ('00000000-0000-0000-0000-000000000011', 'test-approver', 'approver@example.invalid');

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
