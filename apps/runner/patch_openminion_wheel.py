"""Build a reproducible OpenMinion wheel with Pillow 13 metadata support.

OpenMinion 0.1.27 caps Pillow below 13 even though BERTH does not replace or
patch SDK code. Pillow 13 is the first release without the vulnerabilities in
the current Pillow 12.3 line. This script downloads the exact official PyPI
wheel, checks its published SHA-256, widens only the Pillow metadata upper
bound, regenerates wheel RECORD, and emits hashes for both artifacts.

The SDK source files remain byte-for-byte identical to the upstream wheel.
Run the compatibility regression test before deploying this custom wheel.
"""

from __future__ import annotations

import base64
import csv
import hashlib
import io
import json
import sys
import urllib.request
import zipfile
from pathlib import Path


VERSION = "0.1.27"
FILENAME = f"openminion-{VERSION}-py3-none-any.whl"
PYPI_JSON = f"https://pypi.org/pypi/openminion/{VERSION}/json"
UPSTREAM_SHA256 = "801da1b7e78a13567b96212af613e6bae7441a049cee6b501a29601c1dffc1d2"
OLD_REQUIREMENT = b"Requires-Dist: Pillow<13,>=11"
NEW_REQUIREMENT = b"Requires-Dist: Pillow<14,>=11"


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def wheel_record(files: dict[str, bytes], record_name: str) -> bytes:
    output = io.StringIO(newline="")
    writer = csv.writer(output, lineterminator="\n")
    for name, data in sorted(files.items()):
        digest = base64.urlsafe_b64encode(hashlib.sha256(data).digest()).rstrip(b"=").decode()
        writer.writerow((name, f"sha256={digest}", len(data)))
    writer.writerow((record_name, "", ""))
    return output.getvalue().encode()


def main() -> int:
    destination = Path(sys.argv[1] if len(sys.argv) > 1 else ".build/openminion")
    destination.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(PYPI_JSON, timeout=30) as response:
        pypi = json.load(response)
    file_info = next((item for item in pypi["urls"] if item["filename"] == FILENAME), None)
    if file_info is None:
        raise SystemExit(f"Pinned upstream wheel is missing from PyPI: {FILENAME}")
    if file_info["digests"]["sha256"] != UPSTREAM_SHA256:
        raise SystemExit("PyPI release metadata does not match the pinned upstream wheel hash")
    with urllib.request.urlopen(file_info["url"], timeout=60) as response:
        original = response.read()
    upstream_sha = sha256(original)
    if upstream_sha != UPSTREAM_SHA256:
        raise SystemExit("Upstream wheel SHA-256 does not match the PyPI release record")

    with zipfile.ZipFile(io.BytesIO(original)) as source:
        files = {name: source.read(name) for name in source.namelist()}
    metadata_name = next(name for name in files if name.endswith(".dist-info/METADATA"))
    metadata = files[metadata_name]
    if metadata.count(OLD_REQUIREMENT) != 1:
        raise SystemExit("Expected exactly one upstream Pillow<13 requirement")
    files[metadata_name] = metadata.replace(OLD_REQUIREMENT, NEW_REQUIREMENT, 1)
    record_name = next(name for name in files if name.endswith(".dist-info/RECORD"))
    del files[record_name]
    files[record_name] = wheel_record(files, record_name)

    patched = io.BytesIO()
    with zipfile.ZipFile(patched, "w", compression=zipfile.ZIP_DEFLATED) as target:
        for name, data in sorted(files.items()):
            info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            target.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    wheel = patched.getvalue()
    output_path = destination / FILENAME
    output_path.write_bytes(wheel)
    print(json.dumps({
        "package": "openminion",
        "version": VERSION,
        "source": file_info["url"],
        "upstream_sha256": upstream_sha,
        "patched_sha256": sha256(wheel),
        "metadata_change": "Pillow<13,>=11 -> Pillow<14,>=11",
        "sdk_code_modified": False,
        "wheel": str(output_path),
    }, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
