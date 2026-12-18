#!/usr/bin/env python3
"""Check relative Markdown links within the repository."""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlparse


LINK_RE = re.compile(r"!?\[[^\]]*\]\(([^)]+)\)")
SKIP_DIRS = {".git", ".next", ".venv", ".wrangler", "build", "dist", "node_modules"}
EXTERNAL_SCHEMES = {"data", "http", "https", "javascript", "mailto", "tel"}


def _markdown_files(root: Path) -> list[Path]:
    return sorted(
        path
        for path in root.rglob("*.md")
        if not any(part in SKIP_DIRS for part in path.relative_to(root).parts)
    )


def _link_target(raw: str) -> str:
    value = raw.strip()
    if value.startswith("<") and ">" in value:
        return value[1 : value.index(">")]
    return value.split(maxsplit=1)[0] if value else ""


def check_links(root: Path) -> dict[str, object]:
    markdown = _markdown_files(root)
    errors: list[dict[str, object]] = []
    checked = 0
    for document in markdown:
        for line_number, line in enumerate(document.read_text(encoding="utf-8").splitlines(), start=1):
            for match in LINK_RE.finditer(line):
                target = _link_target(match.group(1))
                parsed = urlparse(target)
                if not target or target.startswith("#") or parsed.scheme.lower() in EXTERNAL_SCHEMES:
                    continue
                relative = unquote(parsed.path)
                if not relative:
                    continue
                checked += 1
                destination = (document.parent / relative).resolve()
                if not destination.exists():
                    errors.append(
                        {
                            "document": document.relative_to(root).as_posix(),
                            "line": line_number,
                            "target": target,
                            "resolved_path": destination.relative_to(root.resolve()).as_posix()
                            if destination.is_relative_to(root.resolve())
                            else str(destination),
                        }
                    )
    return {
        "schema": "berth.release-links.v1",
        "markdown_files": len(markdown),
        "relative_links_checked": checked,
        "broken_links": errors,
        "result": "PASS" if not errors else "FAIL",
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path.cwd())
    parser.add_argument("--json", action="store_true", help="print the machine-readable report")
    args = parser.parse_args()
    root = args.root.resolve()
    report = check_links(root)
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print(
            f"{report['result']}: checked {report['relative_links_checked']} relative Markdown links "
            f"across {report['markdown_files']} files"
        )
        for error in report["broken_links"]:
            print(
                f"{error['document']}:{error['line']}: {error['target']} "
                f"(missing {error['resolved_path']})",
                file=sys.stderr,
            )
    return 0 if report["result"] == "PASS" else 1


if __name__ == "__main__":
    raise SystemExit(main())
