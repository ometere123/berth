import pathlib
import sqlite3
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]


class PortalSnapshotMigrationTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        migrations = ROOT / "apps/control-plane/migrations"
        self.db.executescript((migrations / "0005_portal_snapshot.sql").read_text())
        self.db.executescript((migrations / "0013_portal_snapshot_detail.sql").read_text())

    def tearDown(self):
        self.db.close()

    def test_owner_snapshot_is_appended_without_rewriting_history(self):
        rows = self.db.execute(
            "SELECT id, observed_at, plan, session_tokens_used, weekly_tokens_used, "
            "recorded_requests_2h, recorded_requests_7d, "
            "request_limits_provider_enforced, session_tokens_headroom, "
            "weekly_tokens_headroom, last_counted_request_at "
            "FROM portal_snapshots ORDER BY observed_at"
        ).fetchall()
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0][0], "owner-2026-12-16")
        self.assertEqual(rows[0][3], 116)
        self.assertEqual(rows[1], (
            "owner-2026-12-16-0932-wat", "2026-12-16T08:32:00Z", "Free",
            0, 7360, 0, 4, 0, 200000, 1992640, "2026-12-16T03:16:00Z",
        ))

    def test_request_counters_cannot_be_marked_provider_enforced(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO portal_snapshots (id, observed_at, plan, "
                "session_tokens_used, session_tokens_cap, weekly_tokens_used, "
                "weekly_tokens_cap, recorded_requests_2h, recorded_requests_7d, "
                "request_limits_provider_enforced, source) "
                "VALUES ('bad', 'now', 'Free', 0, 1, 0, 1, 0, 0, 1, 'test')"
            )

    def test_usage_api_exposes_owner_snapshot_details(self):
        source = (ROOT / "apps/control-plane/src/index.ts").read_text()
        for column in (
            "session_tokens_headroom", "weekly_tokens_headroom",
            "last_counted_request_at", "source_type:'owner_observed_snapshot'",
        ):
            self.assertIn(column, source)


if __name__ == "__main__":
    unittest.main()
