-- Add the owner's explicitly authorized 50,000-token extension without
-- changing the original 30-request / 50,000-token grant or any prior attempt.
-- The attempt limit is intentionally not extended.
CREATE TABLE IF NOT EXISTS verification_grant_extensions (
  id TEXT PRIMARY KEY,
  grant_id TEXT NOT NULL,
  request_delta INTEGER NOT NULL CHECK(request_delta >= 0),
  token_delta INTEGER NOT NULL CHECK(token_delta >= 0),
  authorization_ref TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(grant_id)
);

CREATE TRIGGER IF NOT EXISTS verification_grant_extension_insert_guard
BEFORE INSERT ON verification_grant_extensions
BEGIN
  SELECT CASE WHEN NEW.id <> 'owner-extension-2026-12-16'
    OR NEW.grant_id <> 'initial-2026-12-16'
    OR NEW.request_delta <> 0 OR NEW.token_delta <> 50000
    OR NEW.authorization_ref <> 'Owner-authorized cumulative free-plan verification ceiling raised from 50000 to 100000 tokens; request ceiling remains 30.'
    THEN RAISE(ABORT,'grant extension does not match the authorized change') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM verification_grant
    WHERE id='initial-2026-12-16' AND request_cap=30 AND token_cap=50000
  ) THEN RAISE(ABORT,'original grant is missing or changed') END;
END;

CREATE TRIGGER IF NOT EXISTS verification_grant_extension_no_update
BEFORE UPDATE ON verification_grant_extensions
BEGIN SELECT RAISE(ABORT,'grant extensions are immutable'); END;
CREATE TRIGGER IF NOT EXISTS verification_grant_extension_no_delete
BEFORE DELETE ON verification_grant_extensions
BEGIN SELECT RAISE(ABORT,'grant extensions are immutable'); END;

DROP TRIGGER IF EXISTS verification_insert_guard;
CREATE TRIGGER verification_insert_guard BEFORE INSERT ON verification_attempts
BEGIN
  SELECT CASE WHEN NEW.model NOT IN ('oss-20b','qwen') OR NEW.state <> 'RESERVED'
    OR NEW.reserved_tokens <= 0 OR NEW.actual_tokens IS NOT NULL OR NEW.http_status IS NOT NULL
    THEN RAISE(ABORT,'invalid verification reservation') END;
  SELECT CASE WHEN (SELECT COUNT(*) FROM verification_attempts) >=
    (SELECT request_cap FROM verification_grant WHERE id='initial-2026-12-16') +
    COALESCE((SELECT SUM(request_delta) FROM verification_grant_extensions WHERE grant_id='initial-2026-12-16'),0)
    THEN RAISE(ABORT,'request grant exhausted') END;
  SELECT CASE WHEN COALESCE((SELECT SUM(COALESCE(actual_tokens,reserved_tokens)) FROM verification_attempts),0) + NEW.reserved_tokens >
    (SELECT token_cap FROM verification_grant WHERE id='initial-2026-12-16') +
    COALESCE((SELECT SUM(token_delta) FROM verification_grant_extensions WHERE grant_id='initial-2026-12-16'),0)
    THEN RAISE(ABORT,'token grant exhausted') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM verification_grant WHERE id='initial-2026-12-16' AND request_cap=30 AND token_cap=50000
  ) THEN RAISE(ABORT,'original grant missing or changed') END;
END;
