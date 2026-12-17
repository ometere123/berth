-- Additive identity boundary. Existing owner sessions and records stay in
-- workspace `owner`; no new credential is provisioned by this migration.
CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  founder_principal_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK(source IN ('LEGACY_OWNER','OWNER_MANAGED','ISOLATED_TEST')),
  idempotency_key TEXT UNIQUE,
  created_at TEXT NOT NULL,
  disabled_at TEXT
);
INSERT OR IGNORE INTO workspaces(id,label,founder_principal_id,source,created_at)
VALUES('owner','Owner workspace','legacy-owner','LEGACY_OWNER',datetime('now'));

CREATE TABLE IF NOT EXISTS workspace_memberships (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  principal_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('owner','operator','editor','viewer')),
  credential_sha256 TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  revoked_at TEXT,
  UNIQUE(workspace_id,principal_id)
);
CREATE INDEX IF NOT EXISTS workspace_memberships_scope
ON workspace_memberships(workspace_id,role,revoked_at);
