CREATE TABLE IF NOT EXISTS verified_plans (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  plan_hash TEXT NOT NULL,
  input_json TEXT NOT NULL,
  result_json TEXT NOT NULL,
  scope_json TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('VERIFIED','APPROVED','EXPIRED','REVOKED')),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  approved_at TEXT,
  UNIQUE(workspace_id,plan_hash)
);
CREATE INDEX IF NOT EXISTS verified_plans_workspace_created ON verified_plans(workspace_id,created_at DESC);
ALTER TABLE schedules ADD COLUMN verified_plan_id TEXT;
ALTER TABLE schedules ADD COLUMN verified_plan_hash TEXT;
ALTER TABLE schedules ADD COLUMN remaining_runs INTEGER NOT NULL DEFAULT 1;
