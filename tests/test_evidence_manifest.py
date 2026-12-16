import csv
import tempfile
import unittest
from pathlib import Path

from scripts.build_evidence_manifest import build_manifest


class EvidenceManifestTests(unittest.TestCase):
    def test_acceptance_matrix_has_88_unique_well_formed_gates(self):
        root = Path(__file__).resolve().parents[1]
        with (root / "ACCEPTANCE_MATRIX.csv").open(newline="", encoding="utf-8") as source:
            rows = list(csv.DictReader(source))
        self.assertEqual(len(rows), 88)
        self.assertEqual(len({row["id"] for row in rows}), 88)
        self.assertTrue(all(row["status"] in {"PASS", "IN_PROGRESS", "NOT_RUN", "BLOCKED"} for row in rows))

    def test_manifest_hashes_are_sorted_and_labeled_by_evidence_mode(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "evidence/live").mkdir(parents=True)
            (root / "evidence/local").mkdir(parents=True)
            (root / "docs/screenshots").mkdir(parents=True)
            (root / "evidence/live/smoke.json").write_text("live", encoding="utf-8")
            (root / "evidence/local/fixture.json").write_text("fixture", encoding="utf-8")
            (root / "docs/screenshots/private-evidence-fixture-chromium-390.png").write_bytes(b"local")
            (root / "docs/screenshots/production-showcase-mobile.png").write_bytes(b"hosted")

            manifest = build_manifest(root)
            files = manifest["files"]
            self.assertEqual([row["path"] for row in files], sorted(row["path"] for row in files))
            self.assertEqual(
                {row["path"]: row["evidence_class"] for row in files},
                {
                    "docs/screenshots/private-evidence-fixture-chromium-390.png": "LOCAL_SYNTHETIC_UI",
                    "docs/screenshots/production-showcase-mobile.png": "HOSTED_PUBLIC_SHOWCASE_SYNTHETIC_FIXTURE",
                    "evidence/live/smoke.json": "CORTENSOR_LIVE",
                    "evidence/local/fixture.json": "LOCAL_TEST_OR_SYNTHETIC_FIXTURE",
                },
            )
            original_hash = files[-1]["sha256"]
            (root / files[-1]["path"]).write_text("changed", encoding="utf-8")
            changed = build_manifest(root)["files"][-1]["sha256"]
            self.assertNotEqual(original_hash, changed)


if __name__ == "__main__":
    unittest.main()
