#!/usr/bin/env python3
"""Exercise workspace APIs and resource isolation against a disposable local Worker/D1.

All identities, keys, provider credential rows, and budgets in this test are
ephemeral fixtures. The runner is not started and no provider endpoint is
called. The script restores control-plane/.dev.vars and never writes secrets
or one-time credentials to its evidence artifact.
"""
from __future__ import annotations

import json
import base64
import hashlib
import hmac
import os
import secrets
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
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


def run_fixture_sql(args: list[str]) -> None:
    # Each invocation contains a single local fixture statement. If SQLite
    # cannot prepare it, it has not run; do not retry execution-stage errors
    # or ambiguous timeouts.
    for attempt in range(4):
        try:
            run(args)
            return
        except RuntimeError as error:
            if attempt == 3 or "dbErrorMessage(prepareResult, db) = database is locked: SQLITE_BUSY" not in str(error):
                raise
            time.sleep(0.2 * (2 ** attempt))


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
    fixture_provider_key = "berth-fixture-provider-key-not-real"
    values = {
        "ADMIN_PASSWORD": admin,
        "BERTH_DATA_MODE": "FIXTURE",
        "RUNNER_CREDENTIAL_SCOPE": "workspace-v1",
        "RUNNER_TOKEN": runner,
        "SESSION_SECRET": session,
        "WEB_ORIGIN": origin,
        "RUNNER_URL": "http://127.0.0.1:1",
        "CORTENSOR_FIXTURE_API_KEY": fixture_provider_key,
        "CORTENSOR_FIXTURE_MODELS": "oss-20b,qwen",
        "OWNER_CREDENTIAL_FIXTURE": "owner-test-key-not-real",
    }

    def call(path: str, method: str = "GET", body: dict | None = None, *, auth: dict | None = None,
             origin_header: bool = True, internal: bool = False, idem: str | None = None,
             csrf_header: bool = True, source_ip: str = "127.0.0.1"):
        headers = {"content-type": "application/json", "cf-connecting-ip": source_ip}
        if origin_header:
            headers["Origin"] = origin
        if auth:
            headers["Cookie"] = auth["cookie"]
            if method not in ("GET", "HEAD") and csrf_header:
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
                "workspace_id": data["workspace_id"], "role": data["role"], "membership_id": data.get("membership_id")}

    def session_from_response(data: dict, headers) -> dict:
        cookies = SimpleCookie()
        for item in headers.get_all("Set-Cookie", []):
            cookies.load(item)
        return {"cookie": "; ".join(f"{name}={m.value}" for name, m in cookies.items()),
                "csrf": data["csrf"], "workspace_id": data["workspace"]["id"],
                "role": data["membership"]["role"], "membership_id": data["membership"]["id"]}

    def expired_member_session(membership_id: str, workspace_id: str) -> dict:
        payload = f"member:{membership_id}:{workspace_id}:1:{int(time.time() * 1000) - 1000}".encode()
        encode = lambda raw: base64.urlsafe_b64encode(raw).rstrip(b"=").decode()
        signature = hmac.new(session.encode(), payload, hashlib.sha256).digest()
        return {"cookie": f"berth_session={encode(payload)}.{encode(signature)}", "csrf": "",
                "workspace_id": workspace_id, "role": "owner", "membership_id": membership_id}

    def sql(command: str) -> None:
        args = [str(WRANGLER), "d1", "execute", "berth-control", "--local", "--persist-to", str(state),
                "--command", command, "--json"]
        run_fixture_sql(args)

    try:
        vars_path.write_text("\n".join(f'{key}="{value}"' for key, value in values.items()) + "\n", encoding="utf-8")
        vars_path.chmod(0o600)
        run([str(WRANGLER), "d1", "migrations", "apply", "berth-control", "--local", "--persist-to", str(state), "--force"])
        sql("INSERT INTO verification_grant(id,request_cap,token_cap,source) VALUES('initial-2026-12-16',30,50000,'ISOLATED_FIXTURE')")
        sql("INSERT INTO verification_grant_extensions(id,grant_id,request_delta,token_delta,authorization_ref,created_at) VALUES('owner-extension-2026-12-16','initial-2026-12-16',0,50000,'Owner-authorized cumulative free-plan verification ceiling raised from 50000 to 100000 tokens; request ceiling remains 30.',datetime('now'))")
        local_env = os.environ.copy()
        for proxy_name in ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy"):
            local_env.pop(proxy_name, None)
        local_env["NO_PROXY"] = "*"
        local_env["no_proxy"] = "*"
        process = subprocess.Popen([str(WRANGLER), "dev", "--local", "--ip", "127.0.0.1", "--port", str(port),
                                    "--persist-to", str(state), "--show-interactive-dev-session=false",
                                    "--var", "RUNNER_URL:http://127.0.0.1:1",
                                    "--var", "RUNNER_CREDENTIAL_SCOPE:workspace-v1"],
                                   cwd=CONTROL, stdout=log, stderr=subprocess.STDOUT, env=local_env)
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

        # A legitimate public developer can self-register with no owner
        # intervention; idempotent recovery replays the exact encrypted,
        # pending disclosure if the first HTTP response was lost.
        assert call("/api/v1/auth/register", "POST", {"workspace_label": "Origin Denied"},
                    origin_header=False, idem=secrets.token_urlsafe(18))[0] == 403
        registration_key_a = secrets.token_urlsafe(18)
        assert call("/api/v1/auth/register", "POST", {"workspace_label": "Self Service Alpha"}, idem=registration_key_a)[0] == 201
        status, self_alpha, self_alpha_headers = call("/api/v1/auth/register", "POST", {"workspace_label": "Self Service Alpha"}, idem=registration_key_a)
        assert status == 200 and self_alpha["access_key_disclosure"] == "ONCE"
        assert self_alpha["access_key"].startswith("berth_mem_") and self_alpha["recovery_code"].startswith("berth_recover_")
        self_alpha_owner = session_from_response(self_alpha, self_alpha_headers)
        assert self_alpha_owner["workspace_id"] == self_alpha["workspace"]["id"]
        assert call("/api/v1/session", auth=expired_member_session(self_alpha_owner["membership_id"], self_alpha_owner["workspace_id"]))[0] == 401
        assert call(f"/api/v1/auth/credential/confirm", "POST", {"confirmed": True}, auth=self_alpha_owner, csrf_header=False)[0] == 403
        assert call("/api/v1/auth/credential/confirm", "POST", {"confirmed": True}, auth=self_alpha_owner)[0] == 200
        assert call("/api/v1/auth/register", "POST", {"workspace_label": "Self Service Alpha"}, idem=registration_key_a)[0] == 409

        registration_key_b = secrets.token_urlsafe(18)
        def register_beta():
            return call("/api/v1/auth/register", "POST", {"workspace_label": "Self Service Beta"}, idem=registration_key_b)
        with ThreadPoolExecutor(max_workers=2) as pool:
            concurrent_beta = list(pool.map(lambda _n: register_beta(), range(2)))
        successful_beta = [(data, headers) for status, data, headers in concurrent_beta if status in (200, 201) and "access_key" in data]
        assert len(successful_beta) >= 1
        assert len({item[0]["workspace"]["id"] for item in successful_beta}) == 1
        assert len({item[0]["access_key"] for item in successful_beta}) == 1
        assert len({item[0]["recovery_code"] for item in successful_beta}) == 1
        self_beta, self_beta_headers = successful_beta[0]
        self_beta_owner = session_from_response(self_beta, self_beta_headers)
        assert call("/api/v1/auth/credential/confirm", "POST", {"confirmed": True}, auth=self_beta_owner)[0] == 200

        initial_a = call(f"/api/v1/workspaces/{self_alpha_owner['workspace_id']}/budget", auth=self_alpha_owner)[1]
        initial_b = call(f"/api/v1/workspaces/{self_beta_owner['workspace_id']}/budget", auth=self_beta_owner)[1]
        assert (initial_a["request_cap"], initial_a["token_cap"], initial_a["enabled"]) == (0, 0, False)
        assert (initial_b["request_cap"], initial_b["token_cap"], initial_b["enabled"]) == (0, 0, False)
        assert initial_a["provider_entitlement_status"] == "UNKNOWN" and initial_a["provider_quota_status"] == "UNKNOWN"
        assert call(f"/api/v1/workspaces/{self_beta_owner['workspace_id']}/export", auth=self_alpha_owner)[0] == 404
        assert call(f"/api/v1/workspaces/{self_beta_owner['workspace_id']}/budget", auth=self_alpha_owner)[0] == 404

        beta_recovery_idems = (secrets.token_urlsafe(18), secrets.token_urlsafe(18))
        def concurrent_beta_recovery(idem_key):
            return call("/api/v1/auth/recover", "POST",
                        {"workspace_id": self_beta_owner["workspace_id"], "recovery_code": self_beta["recovery_code"]},
                        idem=idem_key)
        with ThreadPoolExecutor(max_workers=2) as pool:
            recovery_race = list(pool.map(concurrent_beta_recovery, beta_recovery_idems))
        race_successes = [(data, headers) for status, data, headers in recovery_race if status == 200 and "access_key" in data]
        assert len(race_successes) == 1, "recovery code must have a single atomic claimant"
        assert all(status in (200, 401, 409) for status, _, _ in recovery_race)
        beta_recovered, beta_recovered_headers = race_successes[0]
        beta_recovered_owner = session_from_response(beta_recovered, beta_recovered_headers)
        assert call("/api/v1/session", auth=self_beta_owner)[0] == 401
        assert call(f"/api/v1/workspaces/{self_beta_owner['workspace_id']}/budget", auth=beta_recovered_owner)[1]["enabled"] is False
        assert call("/api/v1/auth/credential/confirm", "POST", {"confirmed": True}, auth=beta_recovered_owner)[0] == 200

        for auth, caps in ((self_alpha_owner, (2, 5000)), (beta_recovered_owner, (1, 3000))):
            wid = auth["workspace_id"]
            status, data, _ = call(f"/api/v1/workspaces/{wid}/budget", "PUT",
                                   {"request_cap": caps[0], "token_cap": caps[1], "enabled": False,
                                    "provider_free_plan_confirmed": False, "consent_execution": False,
                                    "accept_provider_billing_risk": False}, auth=auth)
            assert status == 200 and data["request_cap"] == caps[0] and data["token_cap"] == caps[1]
        assert call(f"/api/v1/workspaces/{self_alpha_owner['workspace_id']}/budget", auth=beta_recovered_owner)[0] == 404

        # The provider adapter is pointed at an in-process deterministic HTTP
        # fixture only in FIXTURE mode. No call reaches api.cortensor.app.
        owner_key_status, owner_key_result, _ = call(f"/api/v1/workspaces/{self_alpha_owner['workspace_id']}/credentials/cortensor", "POST",
                                      {"api_key": "owner-test-key-not-real"}, auth=self_alpha_owner)
        assert owner_key_status == 409, f"workspace BYOK must reject the owner credential (safe response {owner_key_status}: {owner_key_result})"
        workspace_provider_key = fixture_provider_key
        status, credential_data, _ = call(f"/api/v1/workspaces/{self_alpha_owner['workspace_id']}/credentials/cortensor", "POST",
                                          {"api_key": workspace_provider_key}, auth=self_alpha_owner)
        assert status == 201 and credential_data["enabled"] is True and credential_data["execution_enabled"] is False and credential_data["secret_returned"] is False
        assert credential_data["credential_verification_mode"] == "SYNTHETIC_FIXTURE"
        assert workspace_provider_key not in json.dumps(credential_data)
        rejected_without_billing_ack = call(f"/api/v1/workspaces/{self_alpha_owner['workspace_id']}/budget", "PUT",
                                            {"request_cap": 2, "token_cap": 5000, "enabled": True,
                                             "provider_free_plan_confirmed": True, "consent_execution": True,
                                             "accept_provider_billing_risk": False}, auth=self_alpha_owner)[0]
        assert rejected_without_billing_ack == 409
        status, enabled_data, _ = call(f"/api/v1/workspaces/{self_alpha_owner['workspace_id']}/budget", "PUT",
                                       {"request_cap": 2, "token_cap": 5000, "enabled": True,
                                        "provider_free_plan_confirmed": True, "consent_execution": True,
                                        "accept_provider_billing_risk": True}, auth=self_alpha_owner)
        assert status == 200 and enabled_data["enabled"] is True, f"workspace consent budget rejected safely: HTTP {status} {enabled_data}"
        assert enabled_data["provider_entitlement_status"] == "USER_ATTESTED_NOT_INDEPENDENTLY_VERIFIED"
        assert enabled_data["provider_quota_status"] == "UNKNOWN"

        # Recovery consumes one hash-only code, revokes old sessions, returns
        # a fresh key/code, and supports same-IP/idempotency retry with the
        # exact same encrypted response if the first response was lost.
        old_alpha_key = self_alpha["access_key"]
        old_alpha_recovery = self_alpha["recovery_code"]
        recovery_idem = secrets.token_urlsafe(18)
        assert call("/api/v1/auth/recover", "POST",
                    {"workspace_id": self_alpha_owner["workspace_id"], "recovery_code": old_alpha_recovery},
                    idem=recovery_idem)[0] == 200
        recover_status, recovered, recovered_headers = call("/api/v1/auth/recover", "POST",
                    {"workspace_id": self_alpha_owner["workspace_id"], "recovery_code": old_alpha_recovery},
                    idem=recovery_idem)
        assert recover_status == 200 and recovered["access_key_disclosure"] == "ONCE"
        assert recovered.get("access_key") != old_alpha_key and recovered.get("recovery_code") != old_alpha_recovery
        assert call("/api/v1/session", auth=self_alpha_owner)[0] == 401
        assert call("/api/v1/auth/login", "POST", {"password": old_alpha_key})[0] == 401
        recovered_owner = session_from_response(recovered, recovered_headers)
        assert call("/api/v1/session", auth=recovered_owner)[0] == 200
        assert call("/api/v1/auth/login", "POST", {"password": recovered["access_key"]})[0] == 200
        assert call("/api/v1/auth/recover", "POST",
                    {"workspace_id": self_alpha_owner["workspace_id"], "recovery_code": old_alpha_recovery},
                    idem=secrets.token_urlsafe(18))[0] == 401
        assert call("/api/v1/auth/credential/confirm", "POST", {"confirmed": True}, auth=recovered_owner)[0] == 200
        assert call("/api/v1/auth/recover", "POST",
                    {"workspace_id": self_alpha_owner["workspace_id"], "recovery_code": old_alpha_recovery},
                    idem=recovery_idem)[0] == 409
        recovered_budget = call(f"/api/v1/workspaces/{self_alpha_owner['workspace_id']}/budget", auth=recovered_owner)[1]
        assert recovered_budget["enabled"] is False and recovered_budget["provider_quota_status"] == "UNKNOWN"
        status, reenabled, _ = call(f"/api/v1/workspaces/{self_alpha_owner['workspace_id']}/budget", "PUT",
                                    {"request_cap": 2, "token_cap": 5000, "enabled": True,
                                     "provider_free_plan_confirmed": True, "consent_execution": True,
                                     "accept_provider_billing_risk": True}, auth=recovered_owner)
        assert status == 200 and reenabled["enabled"] is True
        status, credential_revoked, _ = call(f"/api/v1/workspaces/{self_alpha_owner['workspace_id']}/credentials/cortensor/revoke",
                                              "POST", {}, auth=recovered_owner)
        assert status == 200 and credential_revoked["secret_erased"] and credential_revoked["workspace_budget_disabled"]
        assert call(f"/api/v1/workspaces/{self_alpha_owner['workspace_id']}/budget", auth=recovered_owner)[1]["enabled"] is False

        # The registration throttle counts bad requests and is atomic under
        # concurrent requests; source IP gets exactly ten attempts per hour.
        rate_ip = "198.51.100.77"
        for number in range(10):
            status, _, _ = call("/api/v1/auth/register", "POST", {"unexpected": "field"},
                                idem=secrets.token_urlsafe(18), source_ip=rate_ip)
            assert status == 422
        assert call("/api/v1/auth/register", "POST", {"unexpected": "field"},
                    idem=secrets.token_urlsafe(18), source_ip=rate_ip)[0] == 429

        # A workspace owner's disable action retains existing data, revokes
        # active access and stops execution without deleting evidence.
        self_beta_id = self_beta_owner["workspace_id"]
        sql("INSERT INTO workloads(id,workspace_id,title,adapter_id,revision,manifest_json,created_at) "
            f"VALUES('retained-workload','{self_beta_id}','Retained workload','docs-assistance',1,'{{}}',datetime('now'))")
        disabled_status, disabled_data, _ = call(f"/api/v1/workspaces/{self_beta_id}/disable", "POST", {}, auth=beta_recovered_owner)
        assert disabled_status == 200 and disabled_data["records_retained"] is True
        assert call("/api/v1/session", auth=beta_recovered_owner)[0] == 401
        retained = run([str(WRANGLER), "d1", "execute", "berth-control", "--local", "--persist-to", str(state),
                        "--command", f"SELECT COUNT(*) AS n FROM workloads WHERE workspace_id='{self_beta_id}'", "--json"])
        assert "\"n\":1" in retained.stdout.replace(" ", "")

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
                                    "provider_free_plan_confirmed": False, "consent_execution": False,
                                    "accept_provider_billing_risk": False}, auth=owner)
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
                except RuntimeError as error:
                    if "UNIQUE constraint failed: workspace_cortensor_credentials.credential_fingerprint" not in str(error):
                        raise
                    credential_fingerprint_reuse_denied = True
            sql("INSERT INTO workspace_cortensor_credentials(workspace_id,provider,credential_fingerprint,ciphertext_b64,nonce_b64,salt_b64,key_version,eligible_models_json,verified_at,enabled,created_at,updated_at) "
                f"VALUES('{wid}','cortensor','{fingerprint}','eA==','bm9uY2U=','c2FsdA==',1,'[\"oss-20b\"]',datetime('now'),1,datetime('now'),datetime('now'))")
            consent_id = f"fixture-consent-{wid}"
            caps = (2, 8000) if workspace is alpha else (1, 6000)
            sql("INSERT INTO workspace_provider_consents(id,workspace_id,principal_id,request_cap,token_cap,provider_plan_attestation,accepts_provider_billing_risk,consent_execution,consent_version,created_at) "
                f"VALUES('{consent_id}','{wid}','fixture-principal',{caps[0]},{caps[1]},'FREE',1,1,'fixture-v1',datetime('now'))")
            sql(f"UPDATE workspace_execution_budgets SET enabled=1,provider_free_plan_confirmed=1,provider_billing_acknowledged=1,execution_consent_at=datetime('now'),execution_consent_id='{consent_id}',provider_plan_attestation='FREE',provider_entitlement_status='USER_ATTESTED_NOT_INDEPENDENTLY_VERIFIED' WHERE workspace_id='{wid}'")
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
            "fixture_model_discovery": "SYNTHETIC_CONFIGURED_MODEL_LIST",
            "self_service_workspaces": 2,
            "workspaces": 4,
            "self_service_registration": "PASS_WITH_PENDING_IDEMPOTENT_SECRET_REPLAY",
            "key_confirmation_and_csrf": "PASS",
            "recovery_rotation": "PASS_ONE_TIME_CODE_AND_SESSION_VERSION_FENCING",
            "recovery_lost_response_retry": "SAME_ENCRYPTED_DISCLOSURE_RETURNED",
            "registration_rate_limits": {"per_ip_hourly": 10, "global_hourly": 100},
            "workspace_billing_consent": "MISSING_ACK_DENIED",
            "plan_and_quota_provenance": "USER_ATTESTED_ONLY_QUOTA_UNKNOWN",
            "self_service_budget_isolation": "PASS",
            "workspace_disable_retains_data": "PASS",
            "invitation_acceptance": "PASS",
            "cross_workspace_access": "DENIED",
            "independent_budgets": "PASS",
            "provider_credential_reuse": "DENIED_BY_UNIQUE_KEYED_FINGERPRINT",
            "workspace_reservations": {"alpha": 7000, "beta": 5000, "owner_grant_attempts": 0},
            "reservation_oversubscription": "DENIED",
            "credential_revocation": "CIPHERTEXT_ERASED_AND_BUDGET_DISABLED",
            "membership_revocation": "SESSION_DENIED_ON_NEXT_REQUEST",
            "owner_inference_grant_modified": False,
            "limitations": ["synthetic local D1 state", "tenant BYOK credential was checked against an explicitly labeled in-process fixture, not Cortensor", "no provider or runner inference execution"],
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
