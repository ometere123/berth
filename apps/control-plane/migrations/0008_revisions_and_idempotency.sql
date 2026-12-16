ALTER TABLE workloads ADD COLUMN intent TEXT NOT NULL DEFAULT '';
ALTER TABLE workloads ADD COLUMN acceptance_criteria_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE schedules ADD COLUMN idempotency_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS schedules_workspace_idempotency
  ON schedules(workspace_id,idempotency_key);
ALTER TABLE demand_contracts ADD COLUMN idempotency_key TEXT;
ALTER TABLE demand_contracts ADD COLUMN signature_algorithm TEXT NOT NULL DEFAULT 'NONE';
ALTER TABLE demand_contracts ADD COLUMN signature TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS demand_contracts_workspace_idempotency
  ON demand_contracts(workspace_id,idempotency_key);

CREATE TABLE IF NOT EXISTS workload_revisions (
  workspace_id TEXT NOT NULL,
  workload_id TEXT NOT NULL,
  revision INTEGER NOT NULL,
  manifest_json TEXT NOT NULL,
  intent TEXT NOT NULL,
  acceptance_criteria_json TEXT NOT NULL,
  content_sha256 TEXT,
  idempotency_key TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY(workspace_id,workload_id,revision)
);
CREATE UNIQUE INDEX IF NOT EXISTS workload_revisions_workspace_idempotency
  ON workload_revisions(workspace_id,idempotency_key);
INSERT OR IGNORE INTO workload_revisions(workspace_id,workload_id,revision,manifest_json,intent,acceptance_criteria_json,content_sha256,idempotency_key,created_at)
  SELECT workspace_id,id,revision,manifest_json,intent,acceptance_criteria_json,NULL,NULL,created_at FROM workloads;

CREATE TABLE IF NOT EXISTS demand_contract_revisions (
  workspace_id TEXT NOT NULL,
  contract_id TEXT NOT NULL,
  revision INTEGER NOT NULL,
  body_json TEXT NOT NULL,
  body_sha256 TEXT NOT NULL,
  signature_algorithm TEXT NOT NULL,
  signature TEXT,
  consented_at TEXT NOT NULL,
  idempotency_key TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY(workspace_id,contract_id,revision)
);
CREATE UNIQUE INDEX IF NOT EXISTS demand_contract_revisions_workspace_idempotency
  ON demand_contract_revisions(workspace_id,idempotency_key);
INSERT OR IGNORE INTO demand_contract_revisions(workspace_id,contract_id,revision,body_json,body_sha256,signature_algorithm,signature,consented_at,idempotency_key,created_at)
  SELECT workspace_id,id,revision,body_json,body_sha256,signature_algorithm,signature,consented_at,idempotency_key,created_at FROM demand_contracts;
