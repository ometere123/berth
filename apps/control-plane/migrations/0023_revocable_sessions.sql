-- Additive session registry for server-side logout and bounded renewal.
-- Existing signed cookies remain valid under the legacy parser until their
-- original expiry unless a refresh or logout writes a hashed revocation marker.
-- All newly issued sessions are registered and revocable by family.
CREATE TABLE IF NOT EXISTS auth_sessions (
  session_hash TEXT PRIMARY KEY,
  family_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  membership_id TEXT,
  session_version INTEGER NOT NULL CHECK(session_version >= 1),
  issued_at_ms INTEGER NOT NULL,
  expires_at_ms INTEGER NOT NULL,
  absolute_expires_at_ms INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  revoked_at TEXT,
  CHECK(issued_at_ms < expires_at_ms),
  CHECK(expires_at_ms <= absolute_expires_at_ms)
);
CREATE INDEX IF NOT EXISTS auth_sessions_family
  ON auth_sessions(family_id, revoked_at, expires_at_ms);
CREATE INDEX IF NOT EXISTS auth_sessions_workspace
  ON auth_sessions(workspace_id, membership_id, revoked_at, expires_at_ms);
