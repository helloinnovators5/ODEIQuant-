BEGIN;

-- Restore the approval/rejection transitions while requiring the immutable
-- decision row to exist before the request state can change.
CREATE OR REPLACE FUNCTION control_plane.enforce_change_request_state_transition()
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

  IF (OLD.state = 'awaiting-approval' AND NEW.state IN ('approved', 'rejected', 'cancelled'))
     OR (OLD.state = 'approved' AND NEW.state IN ('executing', 'cancelled'))
     OR (OLD.state = 'executing' AND NEW.state IN ('completed', 'failed'))
     OR (OLD.state = 'failed' AND NEW.state IN ('executing', 'cancelled')) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'invalid change-request state transition: % -> %', OLD.state, NEW.state
    USING ERRCODE = '23514';
END;
$state$;

INSERT INTO control_plane.schema_migrations (version)
VALUES ('015_restore_approval_decision_state_transitions')
ON CONFLICT (version) DO NOTHING;

COMMIT;
BEGIN;

-- Restore the approval/rejection transitions while requiring the immutable
-- decision row to exist before the request state can change.
CREATE OR REPLACE FUNCTION control_plane.enforce_change_request_state_transition()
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

  IF (OLD.state = 'awaiting-approval' AND NEW.state IN ('approved', 'rejected', 'cancelled'))
     OR (OLD.state = 'approved' AND NEW.state IN ('executing', 'cancelled'))
     OR (OLD.state = 'executing' AND NEW.state IN ('completed', 'failed'))
     OR (OLD.state = 'failed' AND NEW.state IN ('executing', 'cancelled')) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'invalid change-request state transition: % -> %', OLD.state, NEW.state
    USING ERRCODE = '23514';
END;
$state$;

INSERT INTO control_plane.schema_migrations (version)
VALUES ('015_restore_approval_decision_state_transitions')
ON CONFLICT (version) DO NOTHING;

COMMIT;
