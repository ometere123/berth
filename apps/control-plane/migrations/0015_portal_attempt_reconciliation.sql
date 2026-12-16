-- Exact-request-ID, owner-attested reconciliation for a detail row inspected in
-- the authenticated Cortensor Portal. This is not a provider-signed API record
-- and it never changes an attempt or workflow outcome.
CREATE TABLE IF NOT EXISTS verification_attempt_reconciliations (
  id TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL UNIQUE,
  provider_request_id TEXT NOT NULL UNIQUE,
  configured_model TEXT NOT NULL CHECK(configured_model IN ('oss-20b','qwen')),
  provider_outcome TEXT NOT NULL CHECK(provider_outcome IN ('COMPLETED','FAILED')),
  actual_tokens INTEGER CHECK(actual_tokens IS NULL OR actual_tokens >= 0),
  actual_model TEXT NOT NULL CHECK(actual_model IN ('oss-20b','qwen')),
  provider_latency_ms INTEGER NOT NULL CHECK(provider_latency_ms BETWEEN 0 AND 420000),
  evidence_sha256 TEXT NOT NULL CHECK(length(evidence_sha256)=64 AND evidence_sha256 NOT GLOB '*[^0-9a-f]*'),
  source TEXT NOT NULL CHECK(source='OWNER_PORTAL_DETAIL_ATTESTATION'),
  observed_at TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  actor_workspace_id TEXT NOT NULL CHECK(actor_workspace_id='owner'),
  envelope_json TEXT NOT NULL,
  CHECK(provider_outcome <> 'COMPLETED' OR actual_tokens IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS attempt_reconciliations_recorded
  ON verification_attempt_reconciliations(recorded_at DESC);

CREATE TRIGGER IF NOT EXISTS verification_attempt_reconciliation_insert_guard
BEFORE INSERT ON verification_attempt_reconciliations
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM verification_attempts a
    WHERE a.id=NEW.attempt_id
      AND a.state='UNKNOWN'
      AND a.actual_tokens IS NULL
      AND a.provider_request_id=NEW.provider_request_id
      AND a.model=NEW.configured_model
  ) THEN RAISE(ABORT,'reconciliation must match one unknown attempt and exact provider request ID') END;
  SELECT CASE WHEN NEW.actual_model<>NEW.configured_model
    THEN RAISE(ABORT,'actual provider model must match the reserved model alias') END;
END;
CREATE TRIGGER IF NOT EXISTS verification_attempt_reconciliation_no_update
BEFORE UPDATE ON verification_attempt_reconciliations
BEGIN SELECT RAISE(ABORT,'provider reconciliations are immutable'); END;
CREATE TRIGGER IF NOT EXISTS verification_attempt_reconciliation_no_delete
BEFORE DELETE ON verification_attempt_reconciliations
BEGIN SELECT RAISE(ABORT,'provider reconciliations are immutable'); END;

-- Keep the D1 hard-stop trigger aligned with effective accounting. Only a
-- numeric usage value attached to the exact request ID replaces a token hold.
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
  SELECT CASE WHEN COALESCE((
    SELECT SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens))
    FROM verification_attempts a
    LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id
  ),0) + NEW.reserved_tokens >
    (SELECT token_cap FROM verification_grant WHERE id='initial-2026-12-16') +
    COALESCE((SELECT SUM(token_delta) FROM verification_grant_extensions WHERE grant_id='initial-2026-12-16'),0)
    THEN RAISE(ABORT,'token grant exhausted') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM verification_grant WHERE id='initial-2026-12-16' AND request_cap=30 AND token_cap=50000
  ) THEN RAISE(ABORT,'original grant missing or changed') END;
END;
