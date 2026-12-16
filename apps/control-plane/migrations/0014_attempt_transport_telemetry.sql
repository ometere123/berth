-- Preserve transport observations from the pinned OpenMinion adapter per request.
-- Values are nullable because a request may time out before a provider response exists.
ALTER TABLE verification_attempts ADD COLUMN provider_request_id TEXT;
ALTER TABLE verification_attempts ADD COLUMN actual_model TEXT;
ALTER TABLE verification_attempts ADD COLUMN provider_latency_ms INTEGER;
ALTER TABLE verification_attempts ADD COLUMN settlement_source TEXT;
CREATE INDEX IF NOT EXISTS verification_attempts_provider_request_id
  ON verification_attempts(provider_request_id);
