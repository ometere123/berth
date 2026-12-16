CREATE TABLE IF NOT EXISTS portal_snapshots (
 id TEXT PRIMARY KEY,
 observed_at TEXT NOT NULL,
 plan TEXT NOT NULL,
 session_tokens_used INTEGER NOT NULL,
 session_tokens_cap INTEGER NOT NULL,
 weekly_tokens_used INTEGER NOT NULL,
 weekly_tokens_cap INTEGER NOT NULL,
 recorded_requests_2h INTEGER NOT NULL,
 recorded_requests_7d INTEGER NOT NULL,
 request_limits_provider_enforced INTEGER NOT NULL CHECK(request_limits_provider_enforced=0),
 source TEXT NOT NULL
);
INSERT OR IGNORE INTO portal_snapshots VALUES ('owner-2026-12-16','2026-12-16T00:22:00Z','Free',116,200000,116,2000000,1,1,0,'owner-observed Portal dashboard');
