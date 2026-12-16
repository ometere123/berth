CREATE TABLE IF NOT EXISTS workloads (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, title TEXT NOT NULL CHECK(length(title) BETWEEN 3 AND 120),
 adapter_id TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision > 0), manifest_json TEXT NOT NULL CHECK(length(manifest_json) <= 16000),
 created_at TEXT NOT NULL, UNIQUE(workspace_id,id,revision)
);
CREATE TABLE IF NOT EXISTS jobs (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, kind TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('QUEUED','LEASED','RUNNING','SUCCEEDED','FAILED','UNKNOWN_OUTCOME','CANCELED')),
 idempotency_key TEXT NOT NULL, revision_hash TEXT, created_at TEXT NOT NULL, output_json TEXT, error_code TEXT,
 UNIQUE(workspace_id,idempotency_key)
);
CREATE TABLE IF NOT EXISTS control_events (id TEXT PRIMARY KEY,event_type TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS jobs_workspace_created ON jobs(workspace_id,created_at DESC);
CREATE INDEX IF NOT EXISTS workloads_workspace_created ON workloads(workspace_id,created_at DESC);
