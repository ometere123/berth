CREATE TABLE IF NOT EXISTS schedule_queue_events (
  schedule_id TEXT NOT NULL,
  occurrence_at TEXT NOT NULL,
  wake_at TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('PENDING','SENDING','SENT','CANCELED','DEAD_LETTERED')),
  created_at TEXT NOT NULL,
  PRIMARY KEY(schedule_id,occurrence_at)
);
CREATE INDEX IF NOT EXISTS schedule_queue_events_pending
  ON schedule_queue_events(state,created_at);
