"""Test the actual D1 aggregation SQL and additive workspace constraints."""

import json
import pathlib
import re
import sqlite3
import subprocess
import sys
import tempfile
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]


class WorkspaceTenancyTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        for migration in sorted((ROOT / "apps/control-plane/migrations").glob("*.sql")):
            self.db.executescript(migration.read_text(encoding="utf-8"))
        worker = (ROOT / "apps/control-plane/src/index.ts").read_text(encoding="utf-8")
        section = worker[worker.index("if(path==='/api/v1/operator/demand'"):]
        match = re.search(r"const sql=`(.*?)`;", section, re.S)
        self.assertIsNotNone(match)
        self.sql = match.group(1)

    def tearDown(self):
        self.db.close()

    def add_contract(self, workspace, number=1, *, opt_in=True, expired=False, withdrawn=False, source="ISOLATED_TEST", founder=None):
        self.db.execute(
            "INSERT OR IGNORE INTO workspaces(id,label,founder_principal_id,source,created_at) VALUES(?,?,?,?,?)",
            (workspace, workspace, founder or f"principal-{workspace}", source, "2026-12-17"),
        )
        body = {
            "provider_constraints": ["cortensor"], "required_capabilities": ["text"],
            "consent_scope": "AGGREGATE_ONLY" if opt_in else "PRIVATE",
            "buckets": [{"requested_runs": 2, "resource_envelope": [
                {"dimension": "REQUESTS", "value": 2},
                {"dimension": "TOTAL_TOKENS", "value": 6000},
            ]}],
        }
        self.db.execute(
            "INSERT INTO demand_contracts(id,workspace_id,revision,body_json,body_sha256,consented_at,created_at,expires_at,withdrawn_at) VALUES(?,?,?,?,?,?,?,?,?)",
            (f"{workspace}-{number}", workspace, 1, json.dumps(body), f"hash-{workspace}-{number}",
             "2026-12-17", f"2026-12-{17+number:02d}", "2020-01-01" if expired else "2099-01-01",
             "2026-12-18" if withdrawn else None),
        )

    def test_five_distinct_workspaces_and_principals_aggregate_without_duplicates(self):
        for n in range(1, 6):
            self.add_contract(f"w{n}")
        self.add_contract("w1", 2)  # an identical declaration cannot double count
        rows = self.db.execute(self.sql).fetchall()
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0], ("ISOLATED_TEST", "cortensor", "text", 5, 5, 10, 30000))

    def test_withdrawal_expiry_private_consent_and_disabled_workspace_suppress(self):
        for n in range(1, 5):
            self.add_contract(f"w{n}")
        self.add_contract("withdrawn", withdrawn=True)
        self.add_contract("expired", expired=True)
        self.add_contract("private", opt_in=False)
        self.add_contract("disabled")
        self.db.execute("UPDATE workspaces SET disabled_at='2026-12-18' WHERE id='disabled'")
        self.assertEqual(self.db.execute(self.sql).fetchall(), [])

    def test_distinct_principal_and_source_floor(self):
        for n in range(1, 6):
            self.add_contract(f"w{n}")
        self.db.execute("UPDATE workspaces SET founder_principal_id='principal-w1' WHERE id='w5'")
        self.assertEqual(self.db.execute(self.sql).fetchall(), [])
        self.db.execute("UPDATE workspaces SET founder_principal_id='principal-w5',source='OWNER_MANAGED' WHERE id='w5'")
        self.assertEqual(self.db.execute(self.sql).fetchall(), [])

    def test_membership_constraints_and_owner_seed(self):
        row = self.db.execute("SELECT id,founder_principal_id,source FROM workspaces WHERE id='owner'").fetchone()
        self.assertEqual(row, ("owner", "legacy-owner", "LEGACY_OWNER"))
        self.db.execute("INSERT INTO workspace_memberships(id,workspace_id,principal_id,role,credential_sha256,created_at) VALUES('m1','owner','a','viewer','hash-a','2026-12-17')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO workspace_memberships(id,workspace_id,principal_id,role,credential_sha256,created_at) VALUES('m2','owner','b','viewer','hash-a','2026-12-17')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO workspace_memberships(id,workspace_id,principal_id,role,credential_sha256,created_at) VALUES('m3','owner','c','administrator','hash-c','2026-12-17')")

    def test_isolated_provisioning_never_prints_or_embeds_credential_in_sql(self):
        with tempfile.TemporaryDirectory(prefix="berth-identity-test-") as directory:
            result = subprocess.run(
                [sys.executable, str(ROOT / "scripts/provision_isolated_workspace.py"), "--out-dir", directory],
                capture_output=True, text=True, check=True,
            )
            path = pathlib.Path(directory)
            access_key = (path / "access-key.txt").read_text().strip()
            sql = (path / "d1-insert.sql").read_text()
            self.assertRegex(access_key, r"^berth_mem_[A-Za-z0-9_-]{43}$")
            self.assertNotIn(access_key, sql + result.stdout + result.stderr)
            self.assertEqual((path / "access-key.txt").stat().st_mode & 0o777, 0o600)
            self.assertEqual(path.stat().st_mode & 0o777, 0o700)


if __name__ == "__main__":
    unittest.main()
