ALTER TABLE verification_attempts ADD COLUMN job_id TEXT;
ALTER TABLE verification_attempts ADD COLUMN workload_id TEXT;
ALTER TABLE verification_attempts ADD COLUMN session_id TEXT;
ALTER TABLE jobs ADD COLUMN lease_expires_at TEXT;
ALTER TABLE jobs ADD COLUMN fencing_token INTEGER NOT NULL DEFAULT 0;
ALTER TABLE jobs ADD COLUMN schedule_id TEXT;
ALTER TABLE jobs ADD COLUMN payload_json TEXT;

CREATE TABLE IF NOT EXISTS workload_profiles (
  id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, workload_id TEXT NOT NULL,
  revision INTEGER NOT NULL, version INTEGER NOT NULL, status TEXT NOT NULL,
  sample_count INTEGER NOT NULL DEFAULT 0, request_count INTEGER NOT NULL DEFAULT 0,
  measured_tokens INTEGER, reserved_tokens INTEGER NOT NULL DEFAULT 0,
  latency_ms_p50 INTEGER, latency_ms_p95 INTEGER, success_count INTEGER NOT NULL DEFAULT 0,
  unknown_count INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL,
  UNIQUE(workspace_id,workload_id,revision,version)
);
CREATE TABLE IF NOT EXISTS demand_contracts (
  id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, revision INTEGER NOT NULL,
  body_json TEXT NOT NULL, body_sha256 TEXT NOT NULL, consented_at TEXT NOT NULL,
  created_at TEXT NOT NULL, expires_at TEXT NOT NULL, withdrawn_at TEXT,
  UNIQUE(workspace_id,id,revision)
);
CREATE TABLE IF NOT EXISTS run_receipts (
  id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, job_id TEXT NOT NULL,
  schema_version TEXT NOT NULL, body_json TEXT NOT NULL, body_sha256 TEXT NOT NULL,
  signature_algorithm TEXT NOT NULL, signature TEXT, issuer_id TEXT NOT NULL,
  created_at TEXT NOT NULL, UNIQUE(workspace_id,job_id)
);
CREATE TABLE IF NOT EXISTS auth_attempts (
  id TEXT PRIMARY KEY, ip_hash TEXT NOT NULL, succeeded INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS schedules (
  id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, workload_id TEXT NOT NULL,
  enabled INTEGER NOT NULL CHECK(enabled IN (0,1)), interval_minutes INTEGER NOT NULL CHECK(interval_minutes BETWEEN 60 AND 10080),
  payload_json TEXT NOT NULL, next_run_at TEXT NOT NULL, last_run_at TEXT,
  created_at TEXT NOT NULL, consented_at TEXT NOT NULL, withdrawn_at TEXT
);
CREATE INDEX IF NOT EXISTS auth_attempts_ip_created ON auth_attempts(ip_hash,created_at DESC);
CREATE INDEX IF NOT EXISTS attempts_job_id ON verification_attempts(job_id,started_at);
CREATE INDEX IF NOT EXISTS contracts_active ON demand_contracts(expires_at,withdrawn_at);
CREATE INDEX IF NOT EXISTS schedules_due ON schedules(enabled,next_run_at);
