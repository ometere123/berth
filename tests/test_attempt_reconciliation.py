import pathlib
import sqlite3
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]


class PortalAttemptReconciliationTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        for migration in sorted((ROOT / "apps/control-plane/migrations").glob("*.sql")):
            self.db.executescript(migration.read_text(encoding="utf-8"))
        self.db.execute("INSERT INTO verification_grant VALUES ('initial-2026-12-16',30,50000,'owner')")
        self.db.execute(
            "INSERT INTO verification_grant_extensions VALUES (?,?,?,?,?,?)",
            (
                "owner-extension-2026-12-16",
                "initial-2026-12-16",
                0,
                50000,
                "Owner-authorized cumulative free-plan verification ceiling raised from 50000 to 100000 tokens; request ceiling remains 30.",
                "now",
            ),
        )
        self.db.execute(
            "INSERT INTO verification_attempts(id,model,state,reserved_tokens,started_at,job_id,workload_id,session_id,provider_request_id) VALUES('attempt-1','oss-20b','RESERVED',16000,'2026-12-16T00:00:00Z','job-1','workload-1','session-1','gw-exact-123')"
        )
        self.db.execute(
            "UPDATE verification_attempts SET state='UNKNOWN',finished_at='2026-12-16T00:02:00Z',actual_model='oss-20b',provider_latency_ms=120000,settlement_source='openminion_transport_error' WHERE id='attempt-1'"
        )
        self.db.commit()

    def tearDown(self):
        self.db.close()

    def insert_reconciliation(self, *, reconciliation_id="recon-1", attempt_id="attempt-1", request_id="gw-exact-123", outcome="COMPLETED", tokens=2400, model="oss-20b", evidence="a" * 64):
        return self.db.execute(
            """INSERT INTO verification_attempt_reconciliations
               (id,attempt_id,provider_request_id,configured_model,provider_outcome,actual_tokens,actual_model,
                provider_latency_ms,evidence_sha256,source,observed_at,recorded_at,actor_workspace_id,envelope_json)
               VALUES(?,?,?,?,?,?,?,?,?,'OWNER_PORTAL_DETAIL_ATTESTATION',?,'now','owner','{}')""",
            (reconciliation_id, attempt_id, request_id, model, outcome, tokens, model, 81800, evidence, "2026-12-16T10:00:00Z"),
        )

    def test_exact_request_reconciliation_replaces_only_token_hold(self):
        self.insert_reconciliation()
        state, original_tokens, effective_tokens, provider_outcome = self.db.execute(
            """SELECT a.state,a.actual_tokens,COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens),r.provider_outcome
               FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id
               WHERE a.id='attempt-1'"""
        ).fetchone()
        self.assertEqual((state, original_tokens, effective_tokens, provider_outcome), ("UNKNOWN", None, 2400, "COMPLETED"))

    def test_missing_or_mismatched_request_id_cannot_reconcile(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.insert_reconciliation(request_id="gw-other-456")
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM verification_attempt_reconciliations").fetchone()[0], 0)
        self.db.execute(
            "INSERT INTO verification_attempts(id,model,state,reserved_tokens,started_at,job_id,workload_id,session_id) VALUES('attempt-2','oss-20b','RESERVED',100,'2026-12-16T00:00:00Z','job-2','workload-2','session-2')"
        )
        self.db.execute("UPDATE verification_attempts SET state='UNKNOWN' WHERE id='attempt-2'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.insert_reconciliation(attempt_id="attempt-2", request_id="gw-exact-123")

    def test_failed_request_without_numeric_usage_keeps_full_reservation(self):
        self.insert_reconciliation(outcome="FAILED", tokens=None)
        accounted = self.db.execute(
            """SELECT SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens))
               FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id"""
        ).fetchone()[0]
        self.assertEqual(accounted, 16000)

    def test_reconciliations_are_immutable_and_do_not_release_request_count(self):
        self.insert_reconciliation()
        with self.assertRaises(sqlite3.IntegrityError):
            self.insert_reconciliation(reconciliation_id="recon-2")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE verification_attempt_reconciliations SET actual_tokens=1 WHERE id='recon-1'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("DELETE FROM verification_attempt_reconciliations WHERE id='recon-1'")
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM verification_attempts").fetchone()[0], 1)
        self.assertEqual(self.db.execute("SELECT state FROM verification_attempts WHERE id='attempt-1'").fetchone()[0], "UNKNOWN")

    def test_authenticated_worker_requires_owner_attestation_and_keeps_job_unknown(self):
        source = (ROOT / "apps/control-plane/src/index.ts").read_text(encoding="utf-8")
        self.assertIn("const actor=await validSession(req,env);if(!actor)return json({error:'authentication required'},401)", source)
        self.assertIn("if(!actor.legacyOwner&&(/\\/attempts\\/.*\\/reconcil/.test(path)", source)
        self.assertIn("if(b.owner_attestation!==true", source)
        self.assertIn("dataMode(env)!=='LIVE'", source)
        self.assertIn("b.provider_request_id!==attempt.provider_request_id", source)
        self.assertIn("(?:Z|[+-]\\d{2}:\\d{2})$/.test(b.observed_at)", source)
        self.assertIn("workflow_outcome:'UNKNOWN_OUTCOME'", source)
        self.assertIn("provider_attempt_reconciled", source)
        self.assertIn("a different immutable reconciliation already exists", source)
        self.assertIn("json_extract(r.envelope_json,'$.key_id')", source)


if __name__ == "__main__":
    unittest.main()
