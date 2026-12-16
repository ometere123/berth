ALTER TABLE jobs ADD COLUMN queue_enqueued_at TEXT;
CREATE INDEX IF NOT EXISTS jobs_claimable ON jobs(state,created_at);
