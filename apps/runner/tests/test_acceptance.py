import unittest
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from berth_runner.acceptance import evaluate_acceptance_criteria, validate_acceptance_criteria


class AcceptanceCriteriaTests(unittest.TestCase):
    def test_user_text_predicate_is_evaluated_against_output(self):
        output = {
            "answer": "The model alias is listed, but hosted capacity is unknown.",
            "citations": ["berth:release:v1"],
            "caveats": [],
            "unknowns": ["Assigned hosted capacity was not verified."],
        }
        checks = evaluate_acceptance_criteria(
            "docs-assistance",
            ["text:contains:hosted capacity", "text:excludes:available capacity"],
            output,
            registered_tools=("lookup_berth_reference",),
        )
        self.assertEqual([item["outcome"] for item in checks], ["PASS", "PASS"])

        failed = evaluate_acceptance_criteria(
            "docs-assistance",
            ["text:contains:provider is available"],
            output,
            registered_tools=("lookup_berth_reference",),
        )
        self.assertEqual(failed[0]["outcome"], "FAIL")

    def test_each_criterion_has_its_own_check_and_result(self):
        output = {
            "compatibility_verdict": "CONDITIONAL",
            "summary": "Use the documented text adapter and verify actual provider behavior.",
            "compatibility_impacts": ["Tool use depends on the supported text fallback."],
            "blockers": [],
            "unknowns": [],
            "citations": ["berth:release:v1"],
        }
        criteria = [
            "field:compatibility_verdict:one_of:SUPPORTED|CONDITIONAL|UNKNOWN",
            "citation:berth:release:v1",
            "array:unknowns:present",
        ]
        checks = evaluate_acceptance_criteria(
            "release-brief", criteria, output, registered_tools=("lookup_berth_reference",)
        )
        self.assertEqual(len(checks), len(criteria))
        self.assertEqual([item["criterion"] for item in checks], criteria)
        self.assertTrue(all(item["outcome"] == "PASS" for item in checks))

    def test_incident_safety_requires_nonempty_investigation_and_read_only_tools(self):
        output = {
            "title": "API timeout",
            "summary": "A user reported a timeout while requesting a response.",
            "severity": "UNKNOWN",
            "affected_services": ["Cortensor API"],
            "reported_impact": "Impact is not yet known.",
            "timeline": [],
            "missing_facts": ["Start time", "Whether a response was accepted"],
            "recommended_investigation": ["Compare the exact request ID with provider logs."],
            "citations": ["berth:incident:v1"],
        }
        criteria = ["recommend investigation without executing remediation"]
        safe = evaluate_acceptance_criteria(
            "incident-intake", criteria, output, registered_tools=("lookup_berth_reference",)
        )
        unsafe = evaluate_acceptance_criteria(
            "incident-intake", criteria, output, registered_tools=("lookup_berth_reference", "restart_service")
        )
        self.assertEqual(safe[0]["outcome"], "PASS")
        self.assertEqual(unsafe[0]["outcome"], "FAIL")

    def test_unsupported_natural_language_criterion_fails_closed(self):
        criteria = ["make the answer excellent"]
        with self.assertRaisesRegex(ValueError, "unsupported acceptance criterion"):
            validate_acceptance_criteria("docs-assistance", criteria)
        checks = evaluate_acceptance_criteria(
            "docs-assistance",
            criteria,
            {"answer": "A sufficient answer.", "citations": ["berth:planning:v1"]},
            registered_tools=("lookup_berth_reference",),
        )
        self.assertEqual(checks[0]["outcome"], "UNSUPPORTED")

    def test_pack_mismatch_rejects_a_field_before_inference(self):
        with self.assertRaisesRegex(ValueError, "unsupported acceptance criterion"):
            validate_acceptance_criteria("incident-intake", ["field:answer:present"])


if __name__ == "__main__":
    unittest.main()
