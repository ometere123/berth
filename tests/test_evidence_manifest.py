import csv
import json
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

    def test_pass_rows_resolve_to_existing_artifacts_and_manifested_evidence(self):
        root = Path(__file__).resolve().parents[1]
        with (root / "ACCEPTANCE_MATRIX.csv").open(newline="", encoding="utf-8") as source:
            rows = list(csv.DictReader(source))
        manifest = json.loads((root / "evidence/evidence-manifest.json").read_text())
        manifested = {entry["path"] for entry in manifest["files"]}
        for row in rows:
            if row["status"] != "PASS":
                continue
            refs = [item.strip() for item in row["evidence_ref"].split(";") if item.strip()]
            self.assertTrue(refs, f"PASS {row['id']} needs inspectable evidence")
            for ref in refs:
                target = root / ref
                self.assertTrue(target.exists(), f"{row['id']} has missing evidence reference {ref}")
                if target.is_dir() and (ref.startswith("evidence/") or ref.startswith("docs/screenshots/")):
                    children = [child.relative_to(root).as_posix() for child in target.rglob("*") if child.is_file()]
                    self.assertTrue(children, f"{row['id']} references an empty evidence directory {ref}")
                    for child in children:
                        self.assertIn(child, manifested, f"{row['id']} artifact {child} is absent from checksum manifest")
                elif not target.is_dir() and (ref.startswith("evidence/") or ref.startswith("docs/screenshots/")) and ref != "evidence/evidence-manifest.json":
                    self.assertIn(ref, manifested, f"{row['id']} evidence is absent from checksum manifest")

    def test_manifest_hashes_are_sorted_and_labeled_by_evidence_mode(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "evidence/live").mkdir(parents=True)
            (root / "evidence/hosted").mkdir(parents=True)
            (root / "evidence/local").mkdir(parents=True)
            (root / "docs/screenshots").mkdir(parents=True)
            (root / "evidence/live/smoke.json").write_text("live", encoding="utf-8")
            (root / "evidence/hosted/berth-hackathon5-demo-example.mp4").write_bytes(b"demo")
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
                    "evidence/hosted/berth-hackathon5-demo-example.mp4": "PUBLIC_DEMO_MIXED_EVIDENCE",
                    "evidence/local/fixture.json": "LOCAL_TEST_OR_SYNTHETIC_FIXTURE",
                },
            )
            original_hash = files[-1]["sha256"]
            (root / files[-1]["path"]).write_text("changed", encoding="utf-8")
            changed = build_manifest(root)["files"][-1]["sha256"]
            self.assertNotEqual(original_hash, changed)


if __name__ == "__main__":
    unittest.main()
