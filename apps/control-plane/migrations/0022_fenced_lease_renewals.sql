-- Keep the last renewal key on the job so a renewal-history row can only be
-- inserted after its conditional lease update succeeds. The history table makes
-- retries idempotent even after a later heartbeat extends the same lease.
ALTER TABLE jobs ADD COLUMN lease_renewal_key TEXT;

CREATE TABLE IF NOT EXISTS job_lease_renewals (
  workspace_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  fencing_token INTEGER NOT NULL CHECK(fencing_token > 0),
  idempotency_key TEXT NOT NULL CHECK(length(idempotency_key) BETWEEN 16 AND 128),
  lease_expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(workspace_id,job_id,fencing_token,idempotency_key),
  FOREIGN KEY(job_id) REFERENCES jobs(id)
);

CREATE INDEX IF NOT EXISTS job_lease_renewals_job
  ON job_lease_renewals(workspace_id,job_id,fencing_token,created_at DESC);
