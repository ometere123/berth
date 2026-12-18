"""Guard BERTH's product identity against green status colors."""

from __future__ import annotations

import colorsys
import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "apps" / "web" / "app"
COLOR = re.compile(r"#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)")


def rgb(value: str) -> tuple[float, float, float] | None:
    if value.startswith("#"):
        raw = value[1:]
        if len(raw) in (3, 4):
            raw = "".join(character * 2 for character in raw[:3])
        if len(raw) < 6:
            return None
        return tuple(int(raw[index : index + 2], 16) / 255 for index in (0, 2, 4))
    values = [float(item) for item in re.findall(r"-?\d+(?:\.\d+)?", value)]
    if value.startswith("rgb") and len(values) >= 3:
        return tuple(number / 255 for number in values[:3])
    if value.startswith("hsl") and len(values) >= 3:
        return colorsys.hls_to_rgb((values[0] % 360) / 360, values[2] / 100, values[1] / 100)
    return None


class BerthPaletteTests(unittest.TestCase):
    def test_frontend_has_no_green_words_or_green_hue_color_literals(self) -> None:
        files = [path for path in APP.rglob("*") if path.suffix.lower() in {".css", ".ts", ".tsx", ".svg"}]
        self.assertTrue(files, "expected frontend style and component files")
        forbidden: list[str] = []
        for path in files:
            text = path.read_text(errors="ignore")
            if re.search(r"\bgreen\b", text, re.IGNORECASE):
                forbidden.append(f"{path.relative_to(ROOT)}: green color name")
            for match in COLOR.finditer(text):
                color = rgb(match.group())
                if color is None:
                    continue
                hue, lightness, saturation = colorsys.rgb_to_hls(*color)
                if 75 <= hue * 360 <= 170 and saturation > 0.12 and lightness > 0.08:
                    forbidden.append(f"{path.relative_to(ROOT)}: {match.group()} ({hue * 360:.1f}°)")
        self.assertEqual(forbidden, [])

    def test_berth_graphite_violet_design_tokens_are_present(self) -> None:
        tokens = (APP / "design-system.css").read_text()
        self.assertIn("--ink: #202029", tokens)
        self.assertIn("--brand: #51408C", tokens)
        self.assertIn("--brand-2: #7766A5", tokens)
        self.assertIn("--brand-soft: #EAE6F2", tokens)


if __name__ == "__main__":
    unittest.main()
