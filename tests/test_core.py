import copy
import json
from pathlib import Path
import unittest
from berth.core import illustrative_scenario, manifest_errors, metric_errors

FIXTURES = Path(__file__).resolve().parents[1] / "BERTH_Builder_Package" / "fixtures"

class CoreTests(unittest.TestCase):
    def test_illustrative_scenario(self):
        data = json.loads((FIXTURES / "illustrative_capacity_scenario.json").read_text())
        result = illustrative_scenario(data)
        self.assertEqual((result["requested_requests"], result["excess_requests"]), (155, 55))
        data["mode"] = "LIVE"
        with self.assertRaises(ValueError): illustrative_scenario(data)

    def test_fixture_manifest_and_bad_recurrence(self):
        data = json.loads((FIXTURES / "synthetic_workload_manifest.json").read_text())
        self.assertEqual(manifest_errors(data), [])
        data["recurrence"]["cron"] = "* * * * *"
        self.assertTrue(manifest_errors(data))

    def test_unknown_and_observed_evidence(self):
        metric = {"source": "UNKNOWN", "value": None, "missing_reason": "not returned", "evidence_refs": []}
        self.assertEqual(metric_errors(metric), [])
        metric["value"] = 0
        self.assertTrue(metric_errors(metric))
        metric.update(source="OBSERVED", value=1, missing_reason=None)
        self.assertTrue(metric_errors(metric))
        metric["evidence_refs"] = ["receipt:1"]
        self.assertEqual(metric_errors(metric), [])

    def test_timestamp_and_integer_edge_cases(self):
        data = json.loads((FIXTURES / "synthetic_workload_manifest.json").read_text())
        data["recurrence"]["start_at"] = "2026-01-01T00:00:00"
        self.assertTrue(manifest_errors(data))
        self.assertTrue(metric_errors({"source":"FIXTURE", "value":True, "missing_reason":None}))

if __name__ == "__main__": unittest.main()
