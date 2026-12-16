CREATE TABLE IF NOT EXISTS queue_dead_letters (
  message_id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  source_queue TEXT NOT NULL,
  attempts INTEGER NOT NULL CHECK(attempts >= 0),
  job_id TEXT,
  schedule_id TEXT,
  scheduled_for TEXT,
  payload_json TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('OPEN','REPLAYING','REPLAYED','RESOLVED')),
  created_at TEXT NOT NULL,
  replay_started_at TEXT,
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS queue_dead_letters_open
  ON queue_dead_letters(workspace_id,state,created_at);
