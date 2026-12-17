#!/usr/bin/env python3
"""Prepare a dedicated BERTH test identity without exposing its credential.

The generated SQL contains only a SHA-256 digest of a 256-bit random access
key. Apply it to BERTH D1 using an already authenticated Cloudflare connection
after migration 0019. Keep the credential file outside the repository and use
it only for bounded authenticated verification. No inference is sent here.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import secrets
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out-dir", type=Path, help="A new empty directory outside the repository")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    out = args.out_dir or Path(tempfile.mkdtemp(prefix="berth-isolated-workspace-"))
    out = out.resolve()
    if out == root or root in out.parents:
        parser.error("credential files must be written outside the repository")
    out.mkdir(mode=0o700, parents=True, exist_ok=True)
    if any(out.iterdir()):
        parser.error("output directory must be empty")
    os.chmod(out, 0o700)

    access_key = "berth_mem_" + base64.urlsafe_b64encode(secrets.token_bytes(32)).decode().rstrip("=")
    credential_hash = hashlib.sha256(("membership:v1:" + access_key).encode()).hexdigest()
    workspace_id, principal_id, member_id = str(uuid.uuid4()), str(uuid.uuid4()), str(uuid.uuid4())
    created = datetime.now(timezone.utc).isoformat()
    sql = (
        "INSERT INTO workspaces(id,label,founder_principal_id,source,created_at) "
        f"VALUES('{workspace_id}','BERTH isolated verification','{principal_id}','ISOLATED_TEST','{created}');\n"
        "INSERT INTO workspace_memberships(id,workspace_id,principal_id,role,credential_sha256,created_at) "
        f"VALUES('{member_id}','{workspace_id}','{principal_id}','owner','{credential_hash}','{created}');\n"
    )
    for name, contents in (
        ("d1-insert.sql", sql),
        ("access-key.txt", access_key + "\n"),
        ("metadata.json", json.dumps({"workspace_id": workspace_id, "member_id": member_id,
                                      "source": "ISOLATED_TEST", "created_at": created,
                                      "credential_display": "LOCAL_FILE_ONLY", "inference_sent": False}, indent=2) + "\n"),
    ):
        path = out / name
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as file:
            file.write(contents)
    print(json.dumps({"output_dir": str(out), "workspace_id": workspace_id,
                      "sql_path": str(out / "d1-insert.sql"),
                      "credential_path": str(out / "access-key.txt"),
                      "credential_printed": False}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
