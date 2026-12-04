\set ON_ERROR_STOP on
BEGIN;

DO $$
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
$$;

-- A module cannot be marked verified without all six required evidence records.
DO $$
BEGIN
  BEGIN
    UPDATE control_plane.module_registry
      SET status = 'Verified built' WHERE module_id = 'OQ-01';
    RAISE EXCEPTION 'verification gate failed to reject missing evidence';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END;
$$;

-- Audit history is append-only.
DO $$
BEGIN
  INSERT INTO control_plane.audit_events (id, action, target_reference, outcome)
    VALUES ('00000000-0000-0000-0000-000000000001', 'migration_test', 'test', 'success');
  BEGIN
    DELETE FROM control_plane.audit_events
      WHERE id = '00000000-0000-0000-0000-000000000001';
    RAISE EXCEPTION 'audit immutability gate failed';
  EXCEPTION WHEN SQLSTATE '55000' THEN
    NULL;
  END;
END;
$$;

ROLLBACK;
