from __future__ import annotations

import io
import unittest

from PIL import Image

from openminion.modules.artifact.errors import ArtifactCtlError
from openminion.modules.artifact.images import normalize_image


class OpenMinionPillow13CompatibilityTests(unittest.TestCase):
    def test_sdk_image_normalizer_accepts_png_with_pillow_13(self):
        image = Image.new("RGB", (3, 2), (12, 34, 56))
        encoded = io.BytesIO()
        image.save(encoded, format="PNG")

        normalized, width, height = normalize_image(encoded.getvalue(), "image/png")

        self.assertEqual((width, height), (3, 2))
        with Image.open(io.BytesIO(normalized)) as result:
            self.assertEqual(result.format, "PNG")
            self.assertEqual(result.size, (3, 2))
            self.assertEqual(result.mode, "RGB")

    def test_sdk_image_normalizer_rejects_invalid_input_with_pillow_13(self):
        with self.assertRaises(ArtifactCtlError):
            normalize_image(b"not an image", "image/png")


if __name__ == "__main__":
    unittest.main()
