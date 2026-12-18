-- Additive self-service onboarding and explicit BYOK execution consent.
-- Existing owner workspaces, memberships, budgets, attempts, sessions and
-- credentials are preserved. Self-service workspaces remain zero-budget and
-- disabled until the owner configures a tenant-specific credential and gives
-- explicit consent.

ALTER TABLE workspaces ADD COLUMN registration_mode TEXT NOT NULL DEFAULT 'OWNER_MANAGED'
  CHECK(registration_mode IN ('OWNER_MANAGED','SELF_SERVICE','ISOLATED_TEST'));
ALTER TABLE workspaces ADD COLUMN owner_key_confirmed_at TEXT;

ALTER TABLE workspace_memberships ADD COLUMN credential_confirmed_at TEXT;
UPDATE workspace_memberships SET credential_confirmed_at=created_at WHERE credential_confirmed_at IS NULL;
ALTER TABLE workspace_memberships ADD COLUMN session_version INTEGER NOT NULL DEFAULT 1
  CHECK(session_version >= 1);

ALTER TABLE workspace_execution_budgets ADD COLUMN provider_billing_acknowledged INTEGER NOT NULL DEFAULT 0
  CHECK(provider_billing_acknowledged IN (0,1));
ALTER TABLE workspace_execution_budgets ADD COLUMN execution_consent_at TEXT;
ALTER TABLE workspace_execution_budgets ADD COLUMN execution_consent_id TEXT;
ALTER TABLE workspace_execution_budgets ADD COLUMN provider_plan_attestation TEXT NOT NULL DEFAULT 'UNKNOWN'
  CHECK(provider_plan_attestation IN ('UNKNOWN','FREE','PAID_OR_OTHER'));
ALTER TABLE workspace_execution_budgets ADD COLUMN provider_entitlement_status TEXT NOT NULL DEFAULT 'UNKNOWN'
  CHECK(provider_entitlement_status IN ('UNKNOWN','USER_ATTESTED_NOT_INDEPENDENTLY_VERIFIED'));

CREATE TABLE IF NOT EXISTS workspace_registration_attempts (
  id TEXT PRIMARY KEY,
  ip_hash TEXT NOT NULL,
  idempotency_hash TEXT NOT NULL UNIQUE,
  workspace_id TEXT,
  membership_id TEXT,
  session_version INTEGER NOT NULL DEFAULT 1,
  response_ciphertext_b64 TEXT,
  response_nonce_b64 TEXT,
  response_salt_b64 TEXT,
  response_expires_at TEXT,
  outcome TEXT NOT NULL CHECK(outcome IN ('CREATED')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS workspace_registration_ip_created
  ON workspace_registration_attempts(ip_hash,created_at DESC);

CREATE TABLE IF NOT EXISTS workspace_registration_rate_events (
  id TEXT PRIMARY KEY,
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS workspace_registration_rate_events_ip_created
  ON workspace_registration_rate_events(ip_hash,created_at DESC);

-- Trigger-level rate limit closes the check/insert race across concurrent
-- Worker invocations and counts malformed submissions too.
CREATE TRIGGER IF NOT EXISTS self_service_registration_rate_limit
BEFORE INSERT ON workspace_registration_rate_events
BEGIN
  SELECT CASE WHEN (
    SELECT COUNT(*) FROM workspace_registration_rate_events
    WHERE ip_hash=NEW.ip_hash AND julianday(created_at)>julianday('now','-1 hour')
  ) >= 10 THEN RAISE(ABORT,'workspace registration rate limit exceeded') END;
  SELECT CASE WHEN (
    SELECT COUNT(*) FROM workspace_registration_rate_events
    WHERE julianday(created_at)>julianday('now','-1 hour')
  ) >= 100 THEN RAISE(ABORT,'global workspace registration rate limit exceeded') END;
END;

CREATE TABLE IF NOT EXISTS workspace_recovery_rate_events (
  id TEXT PRIMARY KEY,
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS workspace_recovery_rate_events_ip_created
  ON workspace_recovery_rate_events(ip_hash,created_at DESC);
CREATE TRIGGER IF NOT EXISTS self_service_recovery_rate_limit
BEFORE INSERT ON workspace_recovery_rate_events
BEGIN
  SELECT CASE WHEN (
    SELECT COUNT(*) FROM workspace_recovery_rate_events
    WHERE ip_hash=NEW.ip_hash AND julianday(created_at)>julianday('now','-1 hour')
  ) >= 10 THEN RAISE(ABORT,'workspace credential recovery rate limit exceeded') END;
END;

CREATE TABLE IF NOT EXISTS workspace_membership_recovery_codes (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  membership_id TEXT NOT NULL REFERENCES workspace_memberships(id),
  code_hmac TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  expires_at TEXT,
  used_at TEXT,
  consumed_by TEXT UNIQUE
);
CREATE UNIQUE INDEX IF NOT EXISTS workspace_membership_recovery_active
  ON workspace_membership_recovery_codes(membership_id) WHERE used_at IS NULL;
CREATE INDEX IF NOT EXISTS workspace_membership_recovery_scope
  ON workspace_membership_recovery_codes(workspace_id,membership_id,created_at DESC);

CREATE TABLE IF NOT EXISTS workspace_identity_audit (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  membership_id TEXT NOT NULL REFERENCES workspace_memberships(id),
  event_type TEXT NOT NULL CHECK(event_type IN ('REGISTERED','KEY_CONFIRMED','KEY_ROTATED','RECOVERED')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS workspace_identity_audit_scope
  ON workspace_identity_audit(workspace_id,created_at DESC);

CREATE TABLE IF NOT EXISTS workspace_recovery_idempotency (
  id TEXT PRIMARY KEY,
  ip_hash TEXT NOT NULL,
  idempotency_hash TEXT NOT NULL UNIQUE,
  workspace_id TEXT,
  membership_id TEXT,
  session_version INTEGER,
  response_ciphertext_b64 TEXT,
  response_nonce_b64 TEXT,
  response_salt_b64 TEXT,
  response_expires_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workspace_provider_consents (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  principal_id TEXT NOT NULL,
  request_cap INTEGER NOT NULL CHECK(request_cap BETWEEN 1 AND 30),
  token_cap INTEGER NOT NULL CHECK(token_cap BETWEEN 1 AND 100000),
  provider_plan_attestation TEXT NOT NULL CHECK(provider_plan_attestation IN ('FREE','PAID_OR_OTHER')),
  accepts_provider_billing_risk INTEGER NOT NULL CHECK(accepts_provider_billing_risk=1),
  consent_execution INTEGER NOT NULL CHECK(consent_execution=1),
  consent_version TEXT NOT NULL,
  created_at TEXT NOT NULL,
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS workspace_provider_consents_scope
  ON workspace_provider_consents(workspace_id,created_at DESC,revoked_at);

-- Keep consent enforcement authoritative at D1 reservation time. Provider
-- model discovery is not evidence of account plan, entitlement or quota.
CREATE TRIGGER IF NOT EXISTS verification_workspace_consent_guard
BEFORE INSERT ON verification_attempts
WHEN NEW.workspace_id<>'owner'
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM workspace_execution_budgets b
    JOIN workspaces w ON w.id=b.workspace_id
    JOIN workspace_provider_consents c
      ON c.id=b.execution_consent_id AND c.workspace_id=b.workspace_id
    WHERE b.workspace_id=NEW.workspace_id
      AND b.enabled=1
      AND b.request_cap>0 AND b.token_cap>0
      AND b.provider_free_plan_confirmed=1
      AND b.provider_billing_acknowledged=1
      AND b.execution_consent_at IS NOT NULL
      AND b.provider_plan_attestation='FREE'
      AND b.provider_entitlement_status='USER_ATTESTED_NOT_INDEPENDENTLY_VERIFIED'
      AND (w.registration_mode<>'SELF_SERVICE' OR w.owner_key_confirmed_at IS NOT NULL)
      AND c.accepts_provider_billing_risk=1 AND c.consent_execution=1
      AND c.revoked_at IS NULL
      AND c.request_cap=b.request_cap AND c.token_cap=b.token_cap
  ) THEN RAISE(ABORT,'workspace execution requires current explicit provider and budget consent') END;
END;
