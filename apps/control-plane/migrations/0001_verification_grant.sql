-- Initial owner-authorized cumulative verification grant. No application-facing
-- endpoint may spend this grant until per-attempt transport enforcement exists.
CREATE TABLE IF NOT EXISTS verification_grant (
  id TEXT PRIMARY KEY,
  request_cap INTEGER NOT NULL CHECK(request_cap >= 0),
  token_cap INTEGER NOT NULL CHECK(token_cap >= 0),
  source TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS verification_attempts (
  id TEXT PRIMARY KEY,
  model TEXT NOT NULL,
  state TEXT NOT NULL,
  reserved_tokens INTEGER NOT NULL,
  actual_tokens INTEGER,
  http_status INTEGER,
  started_at TEXT NOT NULL,
  finished_at TEXT
);
