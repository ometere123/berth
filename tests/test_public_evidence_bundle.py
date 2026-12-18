import json
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts.build_public_evidence_bundle import FORBIDDEN_KEYS, SOURCES, build, reject_private_fields


class PublicEvidenceBundleTests(unittest.TestCase):
    def test_current_bundle_is_signed_sanitized_and_matches_public_download(self):
        root = Path(__file__).resolve().parents[1]
        evidence = json.loads((root / "evidence/live/public-evidence-bundle-rev4-20261218.json").read_text())
        web = json.loads((root / "apps/web/public/evidence/berth-live-evidence-rev4-20261218.json").read_text())
        self.assertEqual(evidence, web)
        self.assertEqual(evidence, build())
        self.assertEqual(evidence["schema"], "berth.public-evidence-bundle.v1")
        self.assertTrue(evidence["verification"]["receipt_integrity"])
        self.assertTrue(evidence["verification"]["receipt_authenticity"])
        self.assertTrue(evidence["verification"]["scheduled_receipt_integrity"])
        self.assertTrue(evidence["verification"]["scheduled_receipt_authenticity"])
        self.assertFalse(evidence["verification"]["provider_capacity_reserved"])
        self.assertFalse(evidence["privacy"]["private_prompt_included"])
        scheduled = evidence["artifacts"]["scheduled_run_observation"]
        self.assertEqual(scheduled["application_state"], "SUCCEEDED")
        self.assertFalse(scheduled["sensitive_content_included"])
        self.assertEqual(scheduled["schedule"]["remaining_runs"], 0)
        self.assertFalse(scheduled["schedule"]["enabled"])
        reject_private_fields(evidence)

    def test_public_bundle_rejects_sensitive_fields(self):
        with self.assertRaisesRegex(ValueError, "sensitive field"):
            reject_private_fields({"artifacts": {"receipt": {"output_text": "private"}}})
        self.assertIn("api_key", FORBIDDEN_KEYS)

    def test_public_live_bundle_rejects_mixed_local_fixture_provenance(self):
        root = Path(__file__).resolve().parents[1]
        altered = dict(SOURCES)
        altered["trace_replay"] = root / "evidence/local/workspace-isolation-fixture-20261218.json"
        with patch("scripts.build_public_evidence_bundle.SOURCES", altered):
            with self.assertRaisesRegex(ValueError, "cannot mix local/synthetic"):
                build()
