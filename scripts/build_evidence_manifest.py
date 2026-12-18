#!/usr/bin/env python3
"""Build or verify checksums and provenance classes for BERTH evidence."""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path
from typing import Any


MANIFEST_PATH = Path("evidence/evidence-manifest.json")


def evidence_class(path: str) -> str:
    parts = Path(path).parts
    if parts[0] == "evidence":
        if len(parts) > 1 and parts[1] == "hosted" and Path(path).name.startswith(
            "berth-hackathon5-demo-"
        ):
            return "PUBLIC_DEMO_MIXED_EVIDENCE"
        if len(parts) > 1 and parts[1] == "live":
            if Path(path).name.startswith("real-trace-replay-"):
                return "LIVE_TRACE_REPLAY"
            if Path(path).name.startswith("production-capacity-plan-"):
                return "LIVE_DERIVED_PLAN"
            return "CORTENSOR_LIVE"
        if len(parts) > 1 and parts[1] == "hosted":
            return "HOSTED_OBSERVATION"
        if len(parts) > 1 and parts[1] == "local":
            return "LOCAL_TEST_OR_SYNTHETIC_FIXTURE"
    if len(parts) > 2 and parts[:2] == ("docs", "screenshots") and any(
        part.startswith("berth-ui-redesign-") for part in parts[2:]
    ):
        return "LOCAL_SYNTHETIC_UI"
    name = Path(path).name
    if name.startswith("local-worker-fixture-"):
        return "LOCAL_SYNTHETIC_INTEGRATION"
    if name.startswith("private-evidence-fixture-"):
        return "LOCAL_SYNTHETIC_UI"
    if name.startswith("production-showcase-") or name.startswith("showcase-"):
        return "HOSTED_PUBLIC_SHOWCASE_SYNTHETIC_FIXTURE"
    if name.startswith("landing-"):
        return "HOSTED_PUBLIC_PAGE"
    return "UNCLASSIFIED_REVIEW_REQUIRED"


def collect_files(root: Path) -> list[dict[str, Any]]:
    candidates: set[Path] = set()
    for directory in (root / "evidence", root / "docs" / "screenshots"):
        if directory.exists():
            candidates.update(path for path in directory.rglob("*") if path.is_file())

    manifest_path = root / MANIFEST_PATH
    entries = []
    for path in sorted(candidates):
        relative = path.relative_to(root).as_posix()
        if path == manifest_path:
            continue
        entries.append(
            {
                "path": relative,
                "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                "evidence_class": evidence_class(relative),
            }
        )
    return entries


def build_manifest(root: Path) -> dict[str, Any]:
    return {
        "schema": "berth.evidence-manifest.v1",
        "hash": "SHA-256",
        "scope": ["evidence/**/*", "docs/screenshots/**/*"],
        "files": collect_files(root),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify the committed manifest without rewriting it")
    parser.add_argument("--root", type=Path, default=Path.cwd(), help=argparse.SUPPRESS)
    args = parser.parse_args()
    root = args.root.resolve()
    target = root / MANIFEST_PATH
    current = build_manifest(root)

    if args.check:
        if not target.exists():
            print(f"missing evidence manifest: {MANIFEST_PATH}", file=sys.stderr)
            return 1
        try:
            committed = json.loads(target.read_text())
        except (OSError, json.JSONDecodeError) as error:
            print(f"invalid evidence manifest: {error}", file=sys.stderr)
            return 1
        if committed != current:
            print("evidence manifest does not match current artifacts; run python scripts/build_evidence_manifest.py", file=sys.stderr)
            return 1
        print(f"verified {len(current['files'])} evidence artifacts")
        return 0

    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(current, indent=2, ensure_ascii=False) + "\n")
    print(f"wrote {len(current['files'])} evidence checksums to {MANIFEST_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
