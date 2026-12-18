import copy
import unittest

from berth.plan_evidence import verify_plan_evidence


def example():
    return {
        "schema": "berth.plan-evidence.v1",
        "evidence_class": "LIVE",
        "backend": {"plan_hash": "a" * 64, "state": "APPROVED"},
        "planning_input": {
            "horizon": 24,
            "concurrency": 1,
            "jobs": [{
                "id": "workload:1", "release": 0, "deadline": 24, "duration": 1,
                "resources": {"total_tokens": 3006, "requests": 1}, "priority": 50,
            }],
            "windows": [
                {"dimension": "total_tokens", "start": 0, "end": 24, "cap": 100000, "used": 72404},
                {"dimension": "requests", "start": 0, "end": 24, "cap": 30, "used": 10},
            ],
        },
        "solver_result": {
            "solver_status": "OPTIMAL", "schedule": {"workload:1": 23}, "verified": True,
        },
        "measured_scope": {
            "profile_status": "MEASURED", "profile_sample_count": 1,
            "measured_token_p95": 970, "admission_tokens": 3006,
        },
        "capacity": {"provider_capacity": "UNKNOWN_NOT_RESERVED"},
    }


class PlanEvidenceTests(unittest.TestCase):
    def test_live_plan_is_independently_checked_without_claiming_hash_authenticity(self):
        result = verify_plan_evidence(example())
        self.assertTrue(result["independently_verified"])
        self.assertEqual(result["admitted_jobs"], 1)
        self.assertFalse(result["plan_hash_recomputed"])
        self.assertFalse(result["provider_reservation_claimed"])

    def test_oversubscribed_decision_is_rejected(self):
        doc = example()
        doc["planning_input"]["windows"][0]["cap"] = 75000
        with self.assertRaisesRegex(ValueError, "independent constraint verification failed"):
            verify_plan_evidence(doc)

    def test_deadline_violation_is_rejected(self):
        doc = example()
        doc["solver_result"]["schedule"]["workload:1"] = 24
        with self.assertRaisesRegex(ValueError, "independent constraint verification failed"):
            verify_plan_evidence(doc)

    def test_unknown_profile_does_not_become_measured_zero(self):
        doc = example()
        doc["measured_scope"]["profile_status"] = "PARTIAL_TELEMETRY"
        doc["measured_scope"]["measured_token_p95"] = None
        with self.assertRaisesRegex(ValueError, "complete measured profile"):
            verify_plan_evidence(doc)

    def test_fixture_or_synthetic_evidence_is_not_mislabeled_live(self):
        doc = example()
        doc["evidence_class"] = "SYNTHETIC"
        with self.assertRaisesRegex(ValueError, "explicitly classified LIVE"):
            verify_plan_evidence(doc)

    def test_cli_verifies_production_artifact(self):
        import json
        import subprocess
        import sys
        import tempfile
        from pathlib import Path

        root = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "plan.json"
            path.write_text(json.dumps(example()))
            proc = subprocess.run(
                [sys.executable, "-m", "berth", "verify-plan", str(path)],
                cwd=root, capture_output=True, text=True,
            )
        self.assertEqual(proc.returncode, 0, proc.stderr + proc.stdout)
        self.assertIn('"independently_verified": true', proc.stdout)
