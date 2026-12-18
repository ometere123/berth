-- Private execution resources are isolated from the account owner's
-- verification grant. Existing historical attempts remain assigned to the
-- legacy owner workspace; no provider usage is reset or reinterpreted.
ALTER TABLE verification_attempts
  ADD COLUMN workspace_id TEXT NOT NULL DEFAULT 'owner';

CREATE INDEX IF NOT EXISTS verification_attempts_workspace_started
  ON verification_attempts(workspace_id, started_at);

CREATE TABLE IF NOT EXISTS workspace_execution_budgets (
  workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id),
  request_cap INTEGER NOT NULL DEFAULT 0 CHECK(request_cap BETWEEN 0 AND 30),
  token_cap INTEGER NOT NULL DEFAULT 0 CHECK(token_cap BETWEEN 0 AND 100000),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  provider_free_plan_confirmed INTEGER NOT NULL DEFAULT 0 CHECK(provider_free_plan_confirmed IN (0,1)),
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL
);

INSERT OR IGNORE INTO workspace_execution_budgets(
  workspace_id,request_cap,token_cap,enabled,provider_free_plan_confirmed,updated_at,updated_by
)
SELECT id,0,0,0,0,datetime('now'),'migration-0020'
FROM workspaces WHERE id<>'owner';

CREATE TABLE IF NOT EXISTS workspace_cortensor_credentials (
  workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id),
  provider TEXT NOT NULL DEFAULT 'cortensor' CHECK(provider='cortensor'),
  -- A keyed fingerprint prevents a single provider account from being copied
  -- into multiple independent tenant ledgers or the owner verification grant.
  credential_fingerprint TEXT UNIQUE,
  ciphertext_b64 TEXT,
  nonce_b64 TEXT,
  salt_b64 TEXT,
  key_version INTEGER NOT NULL DEFAULT 1 CHECK(key_version=1),
  eligible_models_json TEXT NOT NULL DEFAULT '[]',
  verified_at TEXT,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  revoked_at TEXT,
  CHECK((enabled=0) OR (credential_fingerprint IS NOT NULL AND ciphertext_b64 IS NOT NULL AND nonce_b64 IS NOT NULL AND salt_b64 IS NOT NULL AND verified_at IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS workspace_invitations (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  membership_id TEXT NOT NULL UNIQUE,
  principal_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('operator','editor','viewer')),
  credential_sha256 TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL,
  invited_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  accepted_at TEXT,
  revoked_at TEXT,
  UNIQUE(workspace_id,idempotency_key)
);

CREATE INDEX IF NOT EXISTS workspace_invitations_scope
  ON workspace_invitations(workspace_id,created_at,accepted_at,revoked_at);

-- Replace the legacy global insert guard with a workspace-aware guard. The
-- legacy owner verification grant remains cumulative and unchanged; every
-- developer workspace is charged only against its own explicitly allocated
-- budget and verified credential.
-- Install the workspace-aware guard before removing the previous owner-only
-- guard. Until the final DROP, both apply; if trigger creation fails, the old
-- reservation protection remains active.
CREATE TRIGGER IF NOT EXISTS verification_insert_guard_v2 BEFORE INSERT ON verification_attempts
BEGIN
  SELECT CASE WHEN NEW.model NOT IN ('oss-20b','qwen') OR NEW.state<>'RESERVED'
    OR NEW.reserved_tokens<=0 OR NEW.actual_tokens IS NOT NULL OR NEW.http_status IS NOT NULL
    THEN RAISE(ABORT,'invalid verification reservation') END;
  SELECT CASE WHEN NEW.workspace_id='owner' AND (
    (SELECT COUNT(*) FROM verification_attempts WHERE workspace_id='owner') >=
      (SELECT request_cap FROM verification_grant WHERE id='initial-2026-12-16') +
      COALESCE((SELECT SUM(request_delta) FROM verification_grant_extensions WHERE grant_id='initial-2026-12-16'),0)
    OR COALESCE((SELECT SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens))
      FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id
      WHERE a.workspace_id='owner'),0) + NEW.reserved_tokens >
      (SELECT token_cap FROM verification_grant WHERE id='initial-2026-12-16') +
      COALESCE((SELECT SUM(token_delta) FROM verification_grant_extensions WHERE grant_id='initial-2026-12-16'),0)
    OR NOT EXISTS(SELECT 1 FROM verification_grant WHERE id='initial-2026-12-16' AND request_cap=30 AND token_cap=50000)
  ) THEN RAISE(ABORT,'owner verification grant exhausted or unavailable') END;
  SELECT CASE WHEN NEW.workspace_id<>'owner' AND NOT EXISTS(
    SELECT 1 FROM workspaces w
    JOIN workspace_execution_budgets b ON b.workspace_id=w.id
    JOIN workspace_cortensor_credentials c ON c.workspace_id=w.id
    WHERE w.id=NEW.workspace_id AND w.disabled_at IS NULL
      AND b.enabled=1 AND b.provider_free_plan_confirmed=1
      AND (SELECT COUNT(*) FROM verification_attempts WHERE workspace_id=NEW.workspace_id)<b.request_cap
      AND COALESCE((SELECT SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens))
        FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id
        WHERE a.workspace_id=NEW.workspace_id),0)+NEW.reserved_tokens<=b.token_cap
      AND c.provider='cortensor' AND c.enabled=1 AND c.verified_at IS NOT NULL
      AND c.revoked_at IS NULL AND c.ciphertext_b64 IS NOT NULL
      AND EXISTS(SELECT 1 FROM json_each(c.eligible_models_json) WHERE value=NEW.model)
  ) THEN RAISE(ABORT,'workspace budget or provider credential unavailable') END;
END;

DROP TRIGGER IF EXISTS verification_insert_guard;
