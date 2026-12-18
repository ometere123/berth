import pathlib
import sqlite3
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]


class AttemptTransportTelemetryTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        migrations = ROOT / "apps/control-plane/migrations"
        for migration in sorted(migrations.glob("*.sql")):
            self.db.executescript(migration.read_text())
        self.db.execute("INSERT INTO verification_grant VALUES ('initial-2026-12-16',30,50000,'owner')")

    def tearDown(self):
        self.db.close()

    def test_transport_fields_are_nullable_and_persist_per_attempt(self):
        self.db.execute(
            "INSERT INTO verification_attempts "
            "(id,model,state,reserved_tokens,started_at,provider_request_id,actual_model,provider_latency_ms,settlement_source) "
            "VALUES ('attempt-known','oss-20b','RESERVED',16000,'now',NULL,NULL,NULL,NULL)"
        )
        self.db.execute(
            "UPDATE verification_attempts SET state='SUCCEEDED',actual_tokens=2400,http_status=200,"
            "provider_request_id='gw-example-123',actual_model='oss-20b',provider_latency_ms=81800,"
            "settlement_source='openminion_provider_response' WHERE id='attempt-known'"
        )
        self.db.execute(
            "INSERT INTO verification_attempts "
            "(id,model,state,reserved_tokens,started_at,provider_request_id,actual_model,provider_latency_ms,settlement_source) "
            "VALUES ('attempt-unknown','oss-20b','RESERVED',16000,'now',NULL,NULL,NULL,NULL)"
        )
        self.db.execute(
            "UPDATE verification_attempts SET state='UNKNOWN',provider_latency_ms=120000,"
            "settlement_source='openminion_transport_error' WHERE id='attempt-unknown'"
        )
        rows = self.db.execute(
            "SELECT state,actual_tokens,provider_request_id,actual_model,provider_latency_ms,settlement_source "
            "FROM verification_attempts ORDER BY id"
        ).fetchall()
        self.assertEqual(rows[0], ("SUCCEEDED", 2400, "gw-example-123", "oss-20b", 81800, "openminion_provider_response"))
        self.assertEqual(rows[1], ("UNKNOWN", None, None, None, 120000, "openminion_transport_error"))

    def test_transport_settlement_is_bound_to_reserved_attempt(self):
        source = (ROOT / "apps/control-plane/src/index.ts").read_text()
        self.assertIn("WHERE id=? AND workspace_id=? AND state='RESERVED'", source)
        for column in ("provider_request_id", "actual_model", "provider_latency_ms", "settlement_source"):
            self.assertIn(column, source)

    def test_provider_request_id_shape_is_bounded(self):
        source = (ROOT / "apps/runner/berth_runner/agent.py").read_text()
        self.assertIn("_MAX_PROVIDER_REQUEST_ID_LENGTH = 160", source)
        self.assertIn("re.fullmatch(r\"[A-Za-z0-9._:-]+\", request_id)", source)


if __name__ == "__main__":
    unittest.main()
