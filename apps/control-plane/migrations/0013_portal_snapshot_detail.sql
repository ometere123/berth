-- Append-only owner observation; provider request counters remain informational.
ALTER TABLE portal_snapshots ADD COLUMN session_tokens_headroom INTEGER;
ALTER TABLE portal_snapshots ADD COLUMN weekly_tokens_headroom INTEGER;
ALTER TABLE portal_snapshots ADD COLUMN last_counted_request_at TEXT;

INSERT INTO portal_snapshots (
 id, observed_at, plan,
 session_tokens_used, session_tokens_cap,
 weekly_tokens_used, weekly_tokens_cap,
 recorded_requests_2h, recorded_requests_7d,
 request_limits_provider_enforced, source,
 session_tokens_headroom, weekly_tokens_headroom, last_counted_request_at
) VALUES (
 'owner-2026-12-16-0932-wat', '2026-12-16T08:32:00Z', 'Free',
 0, 200000,
 7360, 2000000,
 0, 4,
 0, 'Owner-observed authenticated Cortensor Portal dashboard at approximately 2026-12-16 09:32 WAT; snapshot only, not live telemetry. Request counters are recorded rollout counters, not confirmed provider-enforced request limits.',
 200000, 1992640, '2026-12-16T03:16:00Z'
);
