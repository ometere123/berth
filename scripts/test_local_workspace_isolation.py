#!/usr/bin/env python3
"""Exercise workspace APIs and resource isolation against a disposable local Worker/D1.

All identities, keys, provider credential rows, and budgets in this test are
ephemeral fixtures. The runner is not started and no provider endpoint is
called. The script restores control-plane/.dev.vars and never writes secrets
or one-time credentials to its evidence artifact.
"""
from __future__ import annotations

import json
import os
import secrets
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from http.cookies import SimpleCookie
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTROL = ROOT / "apps" / "control-plane"
WRANGLER = CONTROL / "node_modules" / ".bin" / "wrangler"


def run(args: list[str], *, timeout: int = 120) -> subprocess.CompletedProcess[str]:
    result = subprocess.run(args, cwd=CONTROL, text=True, capture_output=True, timeout=timeout)
    if result.returncode:
        raise RuntimeError((result.stdout + "\n" + result.stderr)[-5000:])
    return result


def main() -> int:
    if not WRANGLER.exists():
        raise RuntimeError("install apps/control-plane dependencies before running this test")
    vars_path = CONTROL / ".dev.vars"
    old = vars_path.read_bytes() if vars_path.exists() else None
    old_mode = vars_path.stat().st_mode & 0o777 if vars_path.exists() else None
    temp = tempfile.TemporaryDirectory(prefix="berth-workspace-worker-")
    state = Path(temp.name) / "wrangler-state"
    log = (Path(temp.name) / "worker.log").open("wb")
    process = None
    port = 8789
    origin = "http://127.0.0.1:3211"
    admin = secrets.token_urlsafe(36)
    session = secrets.token_hex(48)
    runner = secrets.token_urlsafe(36)
    values = {
        "ADMIN_PASSWORD": admin,
        "BERTH_DATA_MODE": "FIXTURE",
        "RUNNER_CREDENTIAL_SCOPE": "workspace-v1",
        "RUNNER_TOKEN": runner,
        "SESSION_SECRET": session,
        "WEB_ORIGIN": origin,
    }

    def call(path: str, method: str = "GET", body: dict | None = None, *, auth: dict | None = None,
             origin_header: bool = True, internal: bool = False, idem: str | None = None):
        headers = {"content-type": "application/json"}
        if origin_header:
            headers["Origin"] = origin
        if auth:
            headers["Cookie"] = auth["cookie"]
            if method not in ("GET", "HEAD"):
                headers["x-berth-csrf"] = auth["csrf"]
        if internal:
            headers["Authorization"] = f"Bearer {runner}"
        if idem:
            headers["Idempotency-Key"] = idem
        request = urllib.request.Request(
            f"http://127.0.0.1:{port}{path}",
            data=json.dumps(body).encode() if body is not None else None,
            headers=headers,
            method=method,
        )
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                payload = json.load(response)
                return response.status, payload.get("data", payload), response.headers
        except urllib.error.HTTPError as error:
            try:
                payload = json.load(error)
            except Exception:
                payload = {"error": "unreadable"}
            return error.code, payload, error.headers

    def login(password: str) -> dict:
        status, data, headers = call("/api/v1/auth/login", "POST", {"password": password})
        # The response contains only a sanitized auth error; including it makes
        # local origin/proxy misconfiguration diagnosable without ever logging
        # the generated password or session material.
        assert status == 200, f"login failed with HTTP {status}: {data}"
        cookies = SimpleCookie()
        for item in headers.get_all("Set-Cookie", []):
            cookies.load(item)
        return {"cookie": "; ".join(f"{name}={m.value}" for name, m in cookies.items()), "csrf": data["csrf"],
                "workspace_id": data["workspace_id"], "role": data["role"]}

    def sql(command: str) -> None:
        run([str(WRANGLER), "d1", "execute", "berth-control", "--local", "--persist-to", str(state),
             "--command", command, "--json"])

    try:
        vars_path.write_text("\n".join(f'{key}="{value}"' for key, value in values.items()) + "\n", encoding="utf-8")
        vars_path.chmod(0o600)
        run([str(WRANGLER), "d1", "migrations", "apply", "berth-control", "--local", "--persist-to", str(state), "--force"])
        sql("INSERT INTO verification_grant(id,request_cap,token_cap,source) VALUES('initial-2026-12-16',30,50000,'ISOLATED_FIXTURE')")
        sql("INSERT INTO verification_grant_extensions(id,grant_id,request_delta,token_delta,authorization_ref,created_at) VALUES('owner-extension-2026-12-16','initial-2026-12-16',0,50000,'Owner-authorized cumulative free-plan verification ceiling raised from 50000 to 100000 tokens; request ceiling remains 30.',datetime('now'))")
        process = subprocess.Popen([str(WRANGLER), "dev", "--local", "--ip", "127.0.0.1", "--port", str(port),
                                    "--persist-to", str(state), "--show-interactive-dev-session=false"],
                                   cwd=CONTROL, stdout=log, stderr=subprocess.STDOUT)
        deadline = time.monotonic() + 35
        while time.monotonic() < deadline:
            if process.poll() is not None:
                raise RuntimeError("local Worker exited before health check")
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/healthz", timeout=2) as response:
                    if response.status == 200:
                        break
            except (OSError, urllib.error.URLError):
                time.sleep(0.25)
        else:
            raise TimeoutError("local Worker did not become healthy")

        owner = login(admin)
        assert owner["workspace_id"] == "owner" and owner["role"] == "owner"
        created = []
        for label in ("Isolation Alpha", "Isolation Beta"):
            status, data, _ = call("/api/v1/workspaces", "POST", {"label": label}, auth=owner, idem=secrets.token_urlsafe(16))
            assert status == 201, f"workspace creation failed with HTTP {status}"
            created.append(data)
        alpha, beta = created
        alpha_owner = login(alpha["credential"])
        beta_owner = login(beta["credential"])
        assert alpha_owner["workspace_id"] == alpha["id"] and beta_owner["workspace_id"] == beta["id"]
        assert call("/api/v1/workspaces", auth=alpha_owner)[1][0]["id"] == alpha["id"]
        assert call("/api/v1/workspaces", auth=beta_owner)[1][0]["id"] == beta["id"]
        assert call(f"/api/v1/workspaces/{beta['id']}/budget", auth=alpha_owner)[0] == 404

        # Create and accept a real one-time invitation, then prove its session
        # is workspace-bound and the owner's scoped credential is not required.
        status, invited, _ = call(f"/api/v1/workspaces/{alpha['id']}/invitations", "POST", {"role": "editor"},
                                  auth=alpha_owner, idem=secrets.token_urlsafe(16))
        assert status == 201
        accepted, accepted_data, _ = call("/api/v1/auth/invitations/accept", "POST", {"invite_token": invited["invite_token"]})
        assert accepted == 201
        developer = login(invited["invite_token"])
        assert developer["workspace_id"] == alpha["id"] and developer["role"] == "editor"
        assert call(f"/api/v1/workspaces/{beta['id']}/budget", auth=developer)[0] == 404

        for workspace, actor, request_cap, token_cap in ((alpha, alpha_owner, 2, 8000), (beta, beta_owner, 1, 6000)):
            status, data, _ = call(f"/api/v1/workspaces/{workspace['id']}/budget", "PUT",
                                   {"request_cap": request_cap, "token_cap": token_cap, "enabled": False,
                                    "provider_free_plan_confirmed": False}, auth=owner)
            assert status == 200 and data["scope"] == "WORKSPACE_ONLY", f"budget update failed: HTTP {status} {data}"
            assert data["available"] == {"attempts": request_cap, "tokens": token_cap}
        assert call("/api/v1/workspaces/owner/budget", auth=alpha_owner)[0] in (403, 404)
        owner_usage = call("/api/v1/usage", auth=owner)[1]
        assert owner_usage["usage_scope"] == "ACCOUNT_VERIFICATION_GRANT" and owner_usage["grant"]["attempts"] == 30
        assert owner_usage["usage"]["attempts"] == 0

        # Seed an opaque synthetic credential row locally. It is never sent to
        # a provider or disclosed; this verifies the atomic workspace-only
        # reservation guard through the real internal Worker route.
        credential_fingerprint_reuse_denied = False
        for workspace, fingerprint in ((alpha, 'opaque-provider-fingerprint-alpha'), (beta, 'opaque-provider-fingerprint-beta')):
            wid = workspace["id"]
            if workspace is beta:
                try:
                    sql("INSERT INTO workspace_cortensor_credentials(workspace_id,provider,credential_fingerprint,ciphertext_b64,nonce_b64,salt_b64,key_version,eligible_models_json,verified_at,enabled,created_at,updated_at) "
                        f"VALUES('{wid}','cortensor','opaque-provider-fingerprint-alpha','eA==','bm9uY2U=','c2FsdA==',1,'[\"oss-20b\"]',datetime('now'),1,datetime('now'),datetime('now'))")
                except RuntimeError:
                    credential_fingerprint_reuse_denied = True
            sql("INSERT INTO workspace_cortensor_credentials(workspace_id,provider,credential_fingerprint,ciphertext_b64,nonce_b64,salt_b64,key_version,eligible_models_json,verified_at,enabled,created_at,updated_at) "
                f"VALUES('{wid}','cortensor','{fingerprint}','eA==','bm9uY2U=','c2FsdA==',1,'[\"oss-20b\"]',datetime('now'),1,datetime('now'),datetime('now'))")
            sql(f"UPDATE workspace_execution_budgets SET enabled=1,provider_free_plan_confirmed=1 WHERE workspace_id='{wid}'")
        assert credential_fingerprint_reuse_denied, "a provider credential fingerprint was reused across workspaces"

        def running_job(wid: str, job_id: str) -> None:
            sql("INSERT INTO jobs(id,workspace_id,kind,state,idempotency_key,revision_hash,created_at,payload_json) "
                f"VALUES('{job_id}','{wid}','docs-assistance','RUNNING','{job_id}','fixture',datetime('now'),'{{}}')")

        running_job(alpha["id"], "fixture-job-alpha")
        running_job(beta["id"], "fixture-job-beta")
        reserve_body = {"model": "oss-20b", "reserve_tokens": 7000, "workload_id": "fixture-workload",
                        "session_id": "fixture-session", "workspace_id": alpha["id"], "job_id": "fixture-job-alpha", "id": "fixture-attempt-alpha"}
        status, reservation, _ = call("/internal/reserve", "POST", reserve_body, internal=True)
        assert status == 200 and reservation["accounting_scope"] == "WORKSPACE_ONLY", f"workspace A reservation failed: HTTP {status} {reservation}"
        too_large = {**reserve_body, "id": "fixture-attempt-beta-too-large", "workspace_id": beta["id"],
                     "job_id": "fixture-job-beta", "reserve_tokens": 6001}
        assert call("/internal/reserve", "POST", too_large, internal=True)[0] == 429
        beta_reservation = {**too_large, "id": "fixture-attempt-beta", "reserve_tokens": 5000}
        status, reservation, _ = call("/internal/reserve", "POST", beta_reservation, internal=True)
        assert status == 200 and reservation["accounting_scope"] == "WORKSPACE_ONLY"
        assert call("/api/v1/usage", auth=owner)[1]["usage"]["attempts"] == 0

        # Revocation erases the local ciphertext and disables budget. A fresh
        # reservation is denied while outstanding reservations stay intact.
        status, revoked, _ = call(f"/api/v1/workspaces/{alpha['id']}/credentials/cortensor/revoke", "POST", {}, auth=alpha_owner)
        assert status == 200 and revoked["secret_erased"] and revoked["workspace_budget_disabled"]
        running_job(alpha["id"], "fixture-job-after-revoke")
        post_revoke = {**reserve_body, "id": "fixture-attempt-after-revoke", "job_id": "fixture-job-after-revoke"}
        assert call("/internal/reserve", "POST", post_revoke, internal=True)[0] == 429

        # Session authorization consults membership revocation on every request.
        assert call("/api/v1/session", auth=developer)[0] == 200
        assert call(f"/api/v1/workspace-memberships/{accepted_data['member_id']}/revoke", "POST", {}, auth=alpha_owner)[0] == 200
        assert call("/api/v1/session", auth=developer)[0] == 401

        evidence = {
            "schema_version": "1.0",
            "mode": "ISOLATED_LOCAL_WORKER_D1_FIXTURE",
            "provider_calls": 0,
            "workspaces": 2,
            "invitation_acceptance": "PASS",
            "cross_workspace_access": "DENIED",
            "independent_budgets": "PASS",
            "provider_credential_reuse": "DENIED_BY_UNIQUE_KEYED_FINGERPRINT",
            "workspace_reservations": {"alpha": 7000, "beta": 5000, "owner_grant_attempts": 0},
            "reservation_oversubscription": "DENIED",
            "credential_revocation": "CIPHERTEXT_ERASED_AND_BUDGET_DISABLED",
            "membership_revocation": "SESSION_DENIED_ON_NEXT_REQUEST",
            "owner_inference_grant_modified": False,
            "limitations": ["synthetic local D1 state", "workspace credential ciphertext was a test-only opaque value", "no provider or runner execution"],
        }
        evidence_path = ROOT / "evidence" / "local" / "workspace-isolation-fixture-20261218.json"
        evidence_path.parent.mkdir(parents=True, exist_ok=True)
        evidence_path.write_text(json.dumps(evidence, indent=2) + "\n", encoding="utf-8")
        evidence_path.chmod(0o644)
        print(json.dumps(evidence, indent=2))
        return 0
    finally:
        if process and process.poll() is None:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
        log.close()
        if old is None:
            vars_path.unlink(missing_ok=True)
        else:
            vars_path.write_bytes(old)
            vars_path.chmod(old_mode or 0o600)
        temp.cleanup()


if __name__ == "__main__":
    raise SystemExit(main())
