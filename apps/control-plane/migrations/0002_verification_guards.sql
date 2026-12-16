-- These database-level controls protect this initial verification grant even if
-- callers race. Unknown outcomes continue to consume their reservation.
CREATE TRIGGER IF NOT EXISTS verification_insert_guard BEFORE INSERT ON verification_attempts
BEGIN
  SELECT CASE WHEN NEW.model NOT IN ('oss-20b','qwen') OR NEW.state <> 'RESERVED'
    OR NEW.reserved_tokens <= 0 OR NEW.actual_tokens IS NOT NULL OR NEW.http_status IS NOT NULL
    THEN RAISE(ABORT,'invalid verification reservation') END;
  SELECT CASE WHEN (SELECT COUNT(*) FROM verification_attempts) >=
    (SELECT request_cap FROM verification_grant WHERE id='initial-2026-12-16')
    THEN RAISE(ABORT,'request grant exhausted') END;
  SELECT CASE WHEN COALESCE((SELECT SUM(COALESCE(actual_tokens,reserved_tokens)) FROM verification_attempts),0) + NEW.reserved_tokens >
    (SELECT token_cap FROM verification_grant WHERE id='initial-2026-12-16')
    THEN RAISE(ABORT,'token grant exhausted') END;
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM verification_grant WHERE id='initial-2026-12-16' AND request_cap=30 AND token_cap=50000)
    THEN RAISE(ABORT,'grant missing or changed') END;
END;
CREATE TRIGGER IF NOT EXISTS verification_no_delete BEFORE DELETE ON verification_attempts
BEGIN SELECT RAISE(ABORT,'attempts cannot be deleted'); END;
CREATE TRIGGER IF NOT EXISTS verification_update_guard BEFORE UPDATE ON verification_attempts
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
