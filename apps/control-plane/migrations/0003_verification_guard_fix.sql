DROP TRIGGER IF EXISTS verification_update_guard;
CREATE TRIGGER verification_update_guard BEFORE UPDATE ON verification_attempts
BEGIN
  SELECT CASE WHEN OLD.state <> 'RESERVED' OR NEW.id <> OLD.id OR NEW.model <> OLD.model
    OR NEW.reserved_tokens <> OLD.reserved_tokens OR NEW.started_at <> OLD.started_at
    OR NEW.state NOT IN ('SUCCEEDED','UNKNOWN','FAILED')
    OR (NEW.state <> 'SUCCEEDED' AND NEW.actual_tokens IS NOT NULL)
    OR (NEW.state = 'SUCCEEDED' AND (NEW.actual_tokens IS NULL OR NEW.actual_tokens < 0 OR NEW.http_status IS NOT 200))
    THEN RAISE(ABORT,'invalid attempt transition') END;
END;
CREATE TRIGGER IF NOT EXISTS verification_grant_no_update BEFORE UPDATE ON verification_grant
BEGIN SELECT RAISE(ABORT,'grant is immutable'); END;
CREATE TRIGGER IF NOT EXISTS verification_grant_no_delete BEFORE DELETE ON verification_grant
BEGIN SELECT RAISE(ABORT,'grant is immutable'); END;
