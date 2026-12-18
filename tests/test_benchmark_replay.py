import copy
import json
import unittest
from pathlib import Path

from berth.benchmark_replay import replay_live_trace


class LiveTraceReplayTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[1]
        cls.receipt = json.loads((root / "evidence/live/openminion-run-4e3be0b2-receipt.json").read_text())
        cls.trust = json.loads((root / "docs/BERTH_RECEIPT_TRUST.json").read_text())
        cls.plan = json.loads((root / "evidence/live/production-capacity-plan-20261218.json").read_text())
        cls.corrected_receipt = json.loads((root / "evidence/live/openminion-run-af26ef07-receipt.json").read_text())
        cls.corrected_plan = json.loads((root / "evidence/live/production-capacity-plan-rev3-20261218.json").read_text())

    def test_verified_real_trace_replays_as_a_tie_with_visible_tradeoff(self):
        out = replay_live_trace(self.receipt, self.trust, self.plan)
        self.assertTrue(all(row["admitted"] == 1 for row in out["results"]))
        self.assertTrue(all(row["observed_tokens"] == 970 for row in out["results"]))
        by_name = {row["strategy"]: row for row in out["results"]}
        self.assertEqual(by_name["naive"]["prediction_error_observed_minus_predicted"], -30)
        self.assertEqual(by_name["historical_average"]["prediction_error_observed_minus_predicted"], 0)
        self.assertEqual(by_name["berth"]["prediction_error_observed_minus_predicted"], -2036)
        self.assertEqual(by_name["berth"]["unsettled_token_exposure_preserved"], 70628)
        self.assertEqual(out["common_constraints"]["provider_capacity"], "UNKNOWN_NOT_RESERVED")

    def test_tampered_receipt_is_rejected(self):
        receipt = copy.deepcopy(self.receipt)
        receipt["envelope"]["body"]["outcome"] = "FAILED"
        with self.assertRaisesRegex(ValueError, "content hash mismatch"):
            replay_live_trace(receipt, self.trust, self.plan)

    def test_failed_or_unknown_live_workflow_is_not_replayed_as_success(self):
        receipt = copy.deepcopy(self.receipt)
        receipt["envelope"]["body"]["outcome"] = "UNKNOWN_OUTCOME"
        # Recompute no signature intentionally: authenticity must fail first.
        with self.assertRaisesRegex(ValueError, "content hash mismatch"):
            replay_live_trace(receipt, self.trust, self.plan)

    def test_workload_revision_mismatch_is_rejected(self):
        plan = copy.deepcopy(self.plan)
        plan["live_workload"]["revision"] = 1
        with self.assertRaisesRegex(ValueError, "revision differ"):
            replay_live_trace(self.receipt, self.trust, plan)

    def test_corrected_revision_three_trace_replays_against_portable_plan(self):
        out = replay_live_trace(self.corrected_receipt, self.trust, self.corrected_plan)
        by_name = {row["strategy"]: row for row in out["results"]}
        self.assertEqual(out["trace"]["observed_tokens"], 815)
        self.assertEqual(out["trace"]["provider_latency_ms"], 43656)
        self.assertEqual(by_name["naive"]["predicted_tokens"], 1000)
        self.assertEqual(by_name["historical_average"]["predicted_tokens"], 815)
        self.assertEqual(by_name["berth"]["predicted_tokens"], 16000)
        self.assertEqual(by_name["berth"]["unsettled_token_exposure_preserved"], 70628)
        self.assertEqual(out["common_constraints"]["conservative_accounted_tokens"], 75304)
        self.assertEqual(out["common_constraints"]["provider_capacity"], "UNKNOWN_NOT_RESERVED")

    def test_live_replay_requires_explicit_unknown_exposure_fields(self):
        plan = copy.deepcopy(self.corrected_plan)
        del plan["ledger"]["unresolved_token_exposure"]
        with self.assertRaisesRegex(ValueError, "complete settled and unsettled"):
            replay_live_trace(self.corrected_receipt, self.trust, plan)

