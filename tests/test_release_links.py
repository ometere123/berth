import tempfile
import unittest
from pathlib import Path

from scripts.check_release_links import check_links


class ReleaseLinkTests(unittest.TestCase):
    def test_relative_links_are_resolved_from_each_document(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "docs").mkdir()
            (root / "assets").mkdir()
            (root / "assets/report.json").write_text("{}", encoding="utf-8")
            (root / "README.md").write_text("[guide](docs/guide.md)\n", encoding="utf-8")
            (root / "docs/guide.md").write_text(
                "[report](../assets/report.json) [external](https://example.com)\n",
                encoding="utf-8",
            )

            report = check_links(root)

            self.assertEqual(report["result"], "PASS")
            self.assertEqual(report["markdown_files"], 2)
            self.assertEqual(report["relative_links_checked"], 2)

    def test_missing_relative_link_fails_with_source_location(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            doc = root / "README.md"
            doc.write_text("line one\n[missing](docs/not-here.md)\n", encoding="utf-8")

            report = check_links(root)

            self.assertEqual(report["result"], "FAIL")
            self.assertEqual(report["broken_links"][0]["document"], "README.md")
            self.assertEqual(report["broken_links"][0]["line"], 2)


if __name__ == "__main__":
    unittest.main()
