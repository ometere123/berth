"""Local Worker/D1 contract lifecycle tests; they never call provider services."""
from __future__ import annotations

import base64
import copy
import hashlib
import json
import os
import secrets
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
import unittest
from http.cookies import SimpleCookie
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey


ROOT = Path(__file__).resolve().parents[1]
CONTROL = ROOT / "apps" / "control-plane"
WRANGLER = CONTROL / "node_modules" / ".bin" / "wrangler"


def b64(raw: bytes) -> str:
    return base64.b64encode(raw).decode("ascii")


class DemandContractLifecycleTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not WRANGLER.exists():
            raise unittest.SkipTest("install apps/control-plane dependencies to run Worker lifecycle tests")
        cls.temp = tempfile.TemporaryDirectory(prefix="berth-contract-lifecycle-")
        cls.state = Path(cls.temp.name) / "wrangler-state"
        cls.vars_path = CONTROL / ".dev.vars"
        cls.old_vars = cls.vars_path.read_bytes() if cls.vars_path.exists() else None
        cls.old_mode = cls.vars_path.stat().st_mode & 0o777 if cls.vars_path.exists() else None
        cls.admin = secrets.token_urlsafe(32)
        cls.session_secret = secrets.token_hex(48)
        cls.owner_credential_fixture = secrets.token_urlsafe(32)
        cls.private = Ed25519PrivateKey.generate()
        private_der = cls.private.private_bytes(serialization.Encoding.DER, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
        public_der = cls.private.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
        cls.private_b64, cls.public_b64 = b64(private_der), b64(public_der)
        cls.origin = "http://127.0.0.1:3211"
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            cls.port = sock.getsockname()[1]
        cls.vars_path.write_text("\n".join((
            f'ADMIN_PASSWORD="{cls.admin}"',
            'BERTH_DATA_MODE="FIXTURE"',
            'RUNNER_CREDENTIAL_SCOPE="workspace-v1"',
            f'SESSION_SECRET="{cls.session_secret}"',
            f'WEB_ORIGIN="{cls.origin}"',
            f'OWNER_CREDENTIAL_FIXTURE="{cls.owner_credential_fixture}"',
            f'RECEIPT_PRIVATE_KEY="{cls.private_b64}"',
            f'RECEIPT_PUBLIC_KEY="{cls.public_b64}"',
        )) + "\n", encoding="utf-8")
        cls.vars_path.chmod(0o600)
        subprocess.run([str(WRANGLER), "d1", "migrations", "apply", "berth-control", "--local", "--persist-to", str(cls.state), "--force"],
                       cwd=CONTROL, check=True, capture_output=True, text=True, timeout=120)
        cls.log_path = Path(cls.temp.name) / "worker.log"
        cls.log_file = cls.log_path.open("wb")
        cls.process = subprocess.Popen([str(WRANGLER), "dev", "--local", "--ip", "127.0.0.1", "--port", str(cls.port),
                                        "--persist-to", str(cls.state), "--show-interactive-dev-session=false"],
                                       cwd=CONTROL, stdout=cls.log_file, stderr=subprocess.STDOUT)
        cls.base = f"http://127.0.0.1:{cls.port}"
        deadline = time.monotonic() + 40
        while time.monotonic() < deadline:
            if cls.process.poll() is not None:
                raise RuntimeError("local Worker exited; inspect isolated test log")
            try:
                with urllib.request.urlopen(cls.base + "/healthz", timeout=1) as response:
                    if response.status == 200:
                        break
            except (OSError, urllib.error.URLError):
                time.sleep(.25)
        else:
            raise TimeoutError("local Worker did not become healthy")
        cls.owner = cls.register_tenant()

    @classmethod
    def tearDownClass(cls):
        if hasattr(cls, "process") and cls.process.poll() is None:
            cls.process.terminate()
            try:
                cls.process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                cls.process.kill()
        if hasattr(cls, "log_file"):
            cls.log_file.close()
        if hasattr(cls, "vars_path"):
            if cls.old_vars is None:
                cls.vars_path.unlink(missing_ok=True)
            else:
                cls.vars_path.write_bytes(cls.old_vars)
                cls.vars_path.chmod(cls.old_mode or 0o600)
        if hasattr(cls, "temp"):
            cls.temp.cleanup()

    @classmethod
    def call(cls, path, method="GET", body=None, *, auth=None, idem=None):
        headers = {"Origin": cls.origin, "content-type": "application/json", "cf-connecting-ip": "127.0.0.1"}
        if auth:
            headers["Cookie"] = auth["cookie"]
            if method not in ("GET", "HEAD"):
                headers["x-berth-csrf"] = auth["csrf"]
        if idem:
            headers["Idempotency-Key"] = idem
        request = urllib.request.Request(cls.base + path, json.dumps(body).encode() if body is not None else None,
                                         headers=headers, method=method)
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                return response.status, json.load(response), response.headers
        except urllib.error.HTTPError as error:
            return error.code, json.load(error), error.headers

    @classmethod
    def login(cls, password):
        status, payload, headers = cls.call("/api/v1/auth/login", "POST", {"password": password})
        if status != 200:
            raise RuntimeError(f"isolated local owner login failed with HTTP {status}")
        cookies = SimpleCookie()
        for item in headers.get_all("Set-Cookie", []):
            cookies.load(item)
        return {"cookie": "; ".join(f"{name}={cookie.value}" for name, cookie in cookies.items()),
                "csrf": payload["data"]["csrf"], "workspace_id": payload["data"]["workspace_id"]}

    @classmethod
    def register_tenant(cls):
        status, payload, headers = cls.call("/api/v1/auth/register", "POST", {"workspace_label": "Contract test tenant"}, idem=secrets.token_urlsafe(20))
        if status != 201:
            raise RuntimeError(f"isolated tenant registration failed with HTTP {status}")
        data = payload["data"]
        cookies = SimpleCookie()
        for item in headers.get_all("Set-Cookie", []):
            cookies.load(item)
        return {"cookie": "; ".join(f"{name}={cookie.value}" for name, cookie in cookies.items()),
                "csrf": data["csrf"], "workspace_id": data["workspace"]["id"]}

    @classmethod
    def valid_contract(cls, *, opt_in=True, expires_days=3, requests=4, tokens=3200):
        from datetime import datetime, timedelta, timezone
        expires = (datetime.now(timezone.utc) + timedelta(days=expires_days)).isoformat(timespec="milliseconds").replace("+00:00", "Z")
        return {"resource_envelope": {"requests": requests, "total_tokens": tokens},
                "declared_runs_per_day": 2,
                "expires_at": expires,
                "consent": {"owner_confirmed": True, "operator_opt_in": opt_in},
                "capacity_reservation": False}

    @classmethod
    def verify_contract_signature(cls, contract):
        envelope = contract["envelope"]
        if envelope.get("signature_algorithm") != "Ed25519":
            raise AssertionError(f"expected Ed25519 contract signature; got algorithm={envelope.get('signature_algorithm')}")
        signed_body = envelope["body"]
        canonical = json.dumps(signed_body, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()
        digest = hashlib.sha256(canonical).hexdigest()
        if digest != envelope["content_sha256"] or digest != contract["body_sha256"]:
            return False
        trust = contract.get("trust")
        public_der = base64.b64decode(trust["public_key_base64"]) if trust else base64.b64decode(cls.public_b64)
        public = serialization.load_der_public_key(public_der)
        try:
            public.verify(base64.b64decode(envelope["signature_base64"]), canonical)
            return True
        except Exception:
            return False

    @classmethod
    def resign_envelope(cls, contract, mutate=None):
        envelope = copy.deepcopy(contract["envelope"])
        body = envelope["body"]
        if mutate:
            mutate(body)
        canonical = json.dumps(body, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()
        envelope["content_sha256"] = hashlib.sha256(canonical).hexdigest()
        envelope["signature_base64"] = b64(cls.private.sign(canonical))
        return envelope

    @staticmethod
    def import_request(envelope, trust, *, consent=True, capacity_reservation=False):
        return {"envelope": envelope, "trust": trust,
                "consent": {"owner_confirmed": True, "import_opt_in": consent},
                "capacity_reservation": capacity_reservation}

    def test_contract_create_idempotent_revision_history_signature_withdrawal_and_isolation(self):
        first_body = self.valid_contract(opt_in=True)
        first_key = secrets.token_urlsafe(20)
        status, created_payload, _ = self.call("/api/v1/demand-contracts", "POST", first_body, auth=self.owner, idem=first_key)
        self.assertEqual(status, 201)
        first = created_payload["data"]
        self.assertEqual(first["revision"], 1)
        self.assertEqual(first["body"]["consent_scope"], "AGGREGATE_ONLY")
        self.assertFalse(first["body"]["capacity_reservation"])
        self.assertEqual(first["body"]["observation"]["accounting_coverage"], "UNKNOWN")
        self.assertIsNotNone(first.get("trust"), "create response must include portable signing-key trust")
        self.assertTrue(self.verify_contract_signature(first))
        status, listed_payload, _ = self.call("/api/v1/demand-contracts", auth=self.owner)
        self.assertEqual(status, 200)
        listed_first = next(item for item in listed_payload["data"] if item["id"] == first["id"])
        self.assertIsNotNone(listed_first.get("trust"), "listed signed contract should include its portable public-key trust material")
        self.assertTrue(self.verify_contract_signature(listed_first))

        status, replay_payload, _ = self.call("/api/v1/demand-contracts", "POST", first_body, auth=self.owner, idem=first_key)
        self.assertEqual(status, 200)
        self.assertTrue(replay_payload["data"]["replayed"])
        self.assertEqual(replay_payload["data"]["id"], first["id"])
        self.assertEqual(replay_payload["data"]["body_sha256"], first["body_sha256"])

        invalid = self.valid_contract(opt_in=True)
        invalid["capacity_reservation"] = True
        self.assertEqual(self.call("/api/v1/demand-contracts", "POST", invalid, auth=self.owner, idem=secrets.token_urlsafe(20))[0], 422)
        invalid = self.valid_contract(opt_in=True, expires_days=0)
        self.assertEqual(self.call("/api/v1/demand-contracts", "POST", invalid, auth=self.owner, idem=secrets.token_urlsafe(20))[0], 422)

        revised_body = self.valid_contract(opt_in=False, requests=6, tokens=4400)
        revision_key = secrets.token_urlsafe(20)
        status, revised_payload, _ = self.call(f"/api/v1/demand-contracts/{first['id']}/revise", "POST", revised_body, auth=self.owner, idem=revision_key)
        self.assertEqual(status, 201)
        revised = revised_payload["data"]
        self.assertEqual(revised["revision"], 2)
        self.assertEqual(revised["body"]["consent_scope"], "PRIVATE")
        self.assertEqual(revised["envelope"]["body"]["supersedes_digest"], first["body_sha256"])
        self.assertIsNotNone(revised.get("trust"), "revision response must include portable signing-key trust")
        self.assertTrue(self.verify_contract_signature(revised))
        status, replay_revision, _ = self.call(f"/api/v1/demand-contracts/{first['id']}/revise", "POST", revised_body, auth=self.owner, idem=revision_key)
        self.assertEqual(status, 200)
        self.assertTrue(replay_revision["data"]["replayed"])

        status, history_payload, _ = self.call(f"/api/v1/demand-contracts/{first['id']}/revisions", auth=self.owner)
        self.assertEqual(status, 200)
        history = history_payload["data"]
        self.assertEqual([item["revision"] for item in history], [2, 1])
        self.assertTrue(all(item.get("trust") for item in history))
        self.assertTrue(all(self.verify_contract_signature(item) for item in history))

        tenant = self.register_tenant()
        tenant_payload = self.valid_contract(opt_in=True, requests=2, tokens=900)
        tenant_status, tenant_contract_payload, _ = self.call("/api/v1/demand-contracts", "POST", tenant_payload, auth=tenant, idem=secrets.token_urlsafe(20))
        self.assertEqual(tenant_status, 201)
        tenant_contract = tenant_contract_payload["data"]
        owner_list = self.call("/api/v1/demand-contracts", auth=self.owner)[1]["data"]
        self.assertNotIn(tenant_contract["id"], {item["id"] for item in owner_list})
        self.assertEqual(self.call(f"/api/v1/demand-contracts/{tenant_contract['id']}/revisions", auth=self.owner)[1]["data"], [])
        self.assertEqual(self.call(f"/api/v1/demand-contracts/{tenant_contract['id']}/withdraw", "POST", {}, auth=self.owner)[0], 404)
        self.assertEqual(self.call(f"/api/v1/demand-contracts/{tenant_contract['id']}/revise", "POST", tenant_payload, auth=self.owner, idem=secrets.token_urlsafe(20))[0], 404)
        operator_payload = self.call("/api/v1/operator/demand", auth=self.owner)[1]["data"]
        self.assertEqual(operator_payload["minimum_workspaces"], 5)
        self.assertEqual(operator_payload["minimum_distinct_principals"], 5)
        self.assertEqual(operator_payload["cohorts"], [], "a self-service workspace must not become an independent organization cohort")
        self.assertFalse(operator_payload["capacity_reservation"])

        status, withdraw_payload, _ = self.call(f"/api/v1/demand-contracts/{first['id']}/withdraw", "POST", {}, auth=self.owner)
        self.assertEqual(status, 200)
        self.assertTrue(withdraw_payload["data"]["withdrawn"])
        status, list_payload, _ = self.call("/api/v1/demand-contracts", auth=self.owner)
        self.assertEqual(status, 200)
        withdrawn = next(item for item in list_payload["data"] if item["id"] == first["id"])
        self.assertIsNotNone(withdrawn["withdrawn_at"])
        self.assertEqual(self.call(f"/api/v1/demand-contracts/{first['id']}/withdraw", "POST", {}, auth=self.owner)[0], 404)

    def test_signed_contract_import_is_trusted_idempotent_revisable_and_tenant_scoped(self):
        source = self.owner
        destination = self.register_tenant()
        source_body = self.valid_contract(opt_in=True, requests=5, tokens=4100)
        status, created_payload, _ = self.call("/api/v1/demand-contracts", "POST", source_body,
                                               auth=source, idem=secrets.token_urlsafe(20))
        self.assertEqual(status, 201)
        source_v1 = created_payload["data"]
        self.assertEqual(source_v1["envelope"]["body"]["mode"], "FIXTURE")
        self.assertTrue(self.verify_contract_signature(source_v1))
        import_v1 = self.import_request(source_v1["envelope"], source_v1["trust"])

        revised_body = self.valid_contract(opt_in=True, requests=8, tokens=7000)
        status, revised_payload, _ = self.call(f"/api/v1/demand-contracts/{source_v1['id']}/revise", "POST",
                                                revised_body, auth=source, idem=secrets.token_urlsafe(20))
        self.assertEqual(status, 201)
        source_v2 = revised_payload["data"]
        self.assertTrue(self.verify_contract_signature(source_v2))
        import_v2 = self.import_request(source_v2["envelope"], source_v2["trust"])
        self.assertEqual(self.call("/api/v1/demand-contracts/import", "POST", import_v2,
                                   auth=destination, idem=secrets.token_urlsafe(20))[0], 409,
                         "revision gap must be rejected before predecessor import")

        # No destination import without the destination owner’s explicit consent or
        # with a false claim that importing a demand contract reserves provider capacity.
        denied_consent = self.import_request(source_v1["envelope"], source_v1["trust"], consent=False)
        self.assertEqual(self.call("/api/v1/demand-contracts/import", "POST", denied_consent,
                                   auth=destination, idem=secrets.token_urlsafe(20))[0], 422)
        reservation_claim = self.import_request(source_v1["envelope"], source_v1["trust"], capacity_reservation=True)
        self.assertEqual(self.call("/api/v1/demand-contracts/import", "POST", reservation_claim,
                                   auth=destination, idem=secrets.token_urlsafe(20))[0], 422)

        import_key = secrets.token_urlsafe(20)
        status, imported_payload, _ = self.call("/api/v1/demand-contracts/import", "POST", import_v1,
                                                 auth=destination, idem=import_key)
        self.assertEqual(status, 201)
        imported_v1 = imported_payload["data"]
        self.assertTrue(imported_v1["imported"])
        self.assertEqual(imported_v1["provenance"], "IMPORTED_SIGNED")
        self.assertFalse(imported_v1["capacity_reservation"])
        self.assertNotEqual(imported_v1["id"], source_v1["id"], "destination must use its tenant-scoped local ID")
        self.assertEqual(imported_v1["envelope"], source_v1["envelope"], "signed source envelope must remain byte-semantically unchanged")
        self.assertEqual(imported_v1["trust"], source_v1["trust"])
        self.assertTrue(self.verify_contract_signature(imported_v1), "destination must independently verify the portable signature")

        status, replay_payload, _ = self.call("/api/v1/demand-contracts/import", "POST", import_v1,
                                               auth=destination, idem=import_key)
        self.assertEqual(status, 200)
        self.assertTrue(replay_payload["data"]["replayed"])
        self.assertEqual(replay_payload["data"]["id"], imported_v1["id"])
        # Semantic idempotency also applies when a client retries with a new key.
        status, dedup_payload, _ = self.call("/api/v1/demand-contracts/import", "POST", import_v1,
                                              auth=destination, idem=secrets.token_urlsafe(20))
        self.assertEqual(status, 200)
        self.assertTrue(dedup_payload["data"]["deduplicated"])
        self.assertEqual(dedup_payload["data"]["id"], imported_v1["id"])

        # Reject unknown trust, tampering, expired source evidence, and private source contracts.
        unknown_trust = copy.deepcopy(import_v1)
        unknown_trust["envelope"]["key_id"] = "untrusted-key-id"
        unknown_trust["trust"]["key_id"] = "untrusted-key-id"
        self.assertEqual(self.call("/api/v1/demand-contracts/import", "POST", unknown_trust,
                                   auth=destination, idem=secrets.token_urlsafe(20))[0], 422)
        bad_signature = copy.deepcopy(import_v1)
        bad_signature["envelope"]["signature_base64"] = b64(b"invalid")
        self.assertEqual(self.call("/api/v1/demand-contracts/import", "POST", bad_signature,
                                   auth=destination, idem=secrets.token_urlsafe(20))[0], 422)
        bad_hash = copy.deepcopy(import_v1)
        bad_hash["envelope"]["body"]["buckets"][0]["requested_runs"] += 1
        self.assertEqual(self.call("/api/v1/demand-contracts/import", "POST", bad_hash,
                                   auth=destination, idem=secrets.token_urlsafe(20))[0], 422)
        expired_envelope = self.resign_envelope(source_v1, lambda body: body.update({"expires_at": "2020-01-01T00:00:00.000Z"}))
        self.assertEqual(self.call("/api/v1/demand-contracts/import", "POST",
                                   self.import_request(expired_envelope, source_v1["trust"]), auth=destination,
                                   idem=secrets.token_urlsafe(20))[0], 422)
        private_status, private_payload, _ = self.call("/api/v1/demand-contracts", "POST",
                                                        self.valid_contract(opt_in=False), auth=source,
                                                        idem=secrets.token_urlsafe(20))
        self.assertEqual(private_status, 201)
        private = private_payload["data"]
        self.assertEqual(self.call("/api/v1/demand-contracts/import", "POST",
                                   self.import_request(private["envelope"], private["trust"]),
                                   auth=destination, idem=secrets.token_urlsafe(20))[0], 422)

        # The importing tenant cannot read or mutate the source workspace record.
        self.assertEqual(self.call(f"/api/v1/demand-contracts/{source_v1['id']}/revisions", auth=destination)[1]["data"], [])
        self.assertEqual(self.call(f"/api/v1/demand-contracts/{source_v1['id']}/withdraw", "POST", {}, auth=destination)[0], 404)

        # Importing a later revision before its predecessor is rejected. After v1,
        # only a signed next revision that supersedes the exact prior hash is accepted.
        status, imported_v2_payload, _ = self.call("/api/v1/demand-contracts/import", "POST", import_v2,
                                                    auth=destination, idem=secrets.token_urlsafe(20))
        self.assertEqual(status, 200)
        imported_v2 = imported_v2_payload["data"]
        self.assertEqual(imported_v2["id"], imported_v1["id"])
        self.assertEqual(imported_v2["revision"], 2)
        self.assertEqual(imported_v2["envelope"]["body"]["supersedes_digest"], imported_v1["body_sha256"])
        self.assertTrue(self.verify_contract_signature(imported_v2))

        conflict_envelope = self.resign_envelope(source_v2, lambda body: body["buckets"][0]["resource_envelope"][1].update({"value": 9999}))
        conflict = self.import_request(conflict_envelope, source_v2["trust"])
        self.assertEqual(self.call("/api/v1/demand-contracts/import", "POST", conflict,
                                   auth=destination, idem=secrets.token_urlsafe(20))[0], 409,
                         "a different digest cannot replace an already imported revision")
        same_key_v2 = self.call("/api/v1/demand-contracts/import", "POST", import_v2,
                                auth=destination, idem=import_key)[0]
        self.assertEqual(same_key_v2, 409, "an idempotency key cannot be rebound to another revision")

        history_status, history_payload, _ = self.call(f"/api/v1/demand-contracts/{imported_v1['id']}/revisions", auth=destination)
        self.assertEqual(history_status, 200)
        history = history_payload["data"]
        self.assertEqual([item["revision"] for item in history], [2, 1])
        self.assertTrue(all(item.get("trust") and self.verify_contract_signature(item) for item in history))
        source_list = self.call("/api/v1/demand-contracts", auth=source)[1]["data"]
        destination_list = self.call("/api/v1/demand-contracts", auth=destination)[1]["data"]
        self.assertNotIn(imported_v1["id"], {item["id"] for item in source_list})
        self.assertIn(imported_v1["id"], {item["id"] for item in destination_list})

        # A locally withdrawn import stays withdrawn; replay cannot silently revive it.
        self.assertEqual(self.call(f"/api/v1/demand-contracts/{imported_v1['id']}/withdraw", "POST", {}, auth=destination)[0], 200)
        self.assertEqual(self.call("/api/v1/demand-contracts/import", "POST", import_v1,
                                   auth=destination, idem=secrets.token_urlsafe(20))[0], 409)


if __name__ == "__main__":
    unittest.main()
