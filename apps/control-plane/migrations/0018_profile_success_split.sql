ALTER TABLE workload_profiles ADD COLUMN successful_token_p95 INTEGER;
ALTER TABLE workload_profiles ADD COLUMN successful_sample_count INTEGER NOT NULL DEFAULT 0;
