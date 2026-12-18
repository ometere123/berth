from itertools import product
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from berth.counterfactual import minimum_cap_increase
from berth.planner import Job, Problem, Window


class CounterfactualTests(unittest.TestCase):
    def test_matches_independent_enumeration_with_overlapping_windows(self):
        jobs = (
            Job("a", 0, 2, 1, {"tokens": 2, "requests": 1}),
            Job("b", 1, 3, 1, {"tokens": 3, "requests": 1}),
        )
        for left, right, used in product(range(3), range(3), range(2)):
            windows = (Window("tokens", 0, 2, left, used), Window("tokens", 1, 3, right),
                       Window("requests", 0, 3, 2))
            p = Problem(3, 1, jobs, windows)
            expected = min(
                max(0, used + 2 * (a < 2) + 3 * (b < 2) - left, 2 * (a >= 1) + 3 * (b >= 1) - right)
                for a, b in product(range(2), range(1, 3)) if a != b
            )
            with self.subTest(left=left, right=right, used=used):
                result = minimum_cap_increase(p, "tokens", ("a", "b"), 8)
                self.assertEqual(result["status"], "PROVEN_MINIMUM")
                self.assertEqual((result["lower_bound"], result["upper_bound"]), (expected, expected))
                self.assertTrue(result["independently_verified_feasible"])

    def test_other_limits_and_ineligible_jobs_are_not_relaxed(self):
        p = Problem(1, 1, (Job("a", 0, 1, 1, {"tokens": 2, "requests": 1}),),
                    (Window("tokens", 0, 1, 1), Window("requests", 0, 1, 0)))
        result = minimum_cap_increase(p, "tokens", ("a",), 8)
        self.assertEqual(result["status"], "NO_SOLUTION_WITHIN_BOUND")
        self.assertIsNone(result["schedule"])

    def test_partial_incumbent_does_not_prove_infeasibility(self):
        p = Problem(1, 1, (Job("a", 0, 1, 1, {"tokens": 5}),), (Window("tokens", 0, 1, 0),))
        partial = {"solver_status": "FEASIBLE", "schedule": {}, "verified": True}
        complete = {"solver_status": "FEASIBLE", "schedule": {"a": 0}, "verified": True}
        with patch("berth.counterfactual.plan", side_effect=[partial, complete, partial]):
            result = minimum_cap_increase(p, "tokens", ("a",), 8)
        self.assertEqual(result["status"], "FEASIBLE_UPPER_BOUND")
        self.assertEqual((result["lower_bound"], result["upper_bound"]), (0, 8))

    def test_bad_witness_is_rejected(self):
        p = Problem(1, 1, (Job("a", 0, 1, 1, {"tokens": 5}),), (Window("tokens", 0, 1, 0),))
        with patch("berth.counterfactual.plan", return_value={
            "solver_status": "OPTIMAL", "schedule": {"a": 0}, "verified": True
        }), self.assertRaises(RuntimeError):
            minimum_cap_increase(p, "tokens", ("a",), 8)

    def test_cli_reports_minimum_and_verified_schedule(self):
        obj = {
            "problem": {"horizon": 1, "concurrency": 1,
                        "jobs": [{"id": "a", "release": 0, "deadline": 1, "duration": 1, "resources": {"tokens": 5}}],
                        "windows": [{"dimension": "tokens", "start": 0, "end": 1, "cap": 3}]},
            "dimension": "tokens", "required_jobs": ["a"], "maximum_increase": 3,
        }
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "problem.json"
            path.write_text(json.dumps(obj))
            run = subprocess.run([sys.executable, "-m", "berth", "minimum-cap-increase", str(path)],
                                 capture_output=True, text=True, check=True)
        self.assertEqual(json.loads(run.stdout)["upper_bound"], 2)
