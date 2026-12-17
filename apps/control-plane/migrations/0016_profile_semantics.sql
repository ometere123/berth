-- The old reserved_tokens column held a p95 estimate. Preserve its original
-- bytes and mark legacy rows; never silently interpret them as reservations.
ALTER TABLE workload_profiles ADD COLUMN legacy_token_p95 INTEGER;
ALTER TABLE workload_profiles ADD COLUMN token_p95 INTEGER;
ALTER TABLE workload_profiles ADD COLUMN revision_hash TEXT;
ALTER TABLE workload_profiles ADD COLUMN model TEXT;
ALTER TABLE workload_profiles ADD COLUMN failure_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE workload_profiles ADD COLUMN run_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE workload_profiles ADD COLUMN complete_run_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE workload_profiles ADD COLUMN observed_from TEXT;
ALTER TABLE workload_profiles ADD COLUMN observed_to TEXT;
UPDATE workload_profiles SET legacy_token_p95=reserved_tokens,status='HISTORICAL_UNVERIFIED'
 WHERE legacy_token_p95 IS NULL;
CREATE INDEX IF NOT EXISTS profiles_scope ON workload_profiles(workspace_id,workload_id,revision,revision_hash,model,version);
