#!/usr/bin/env python3
"""Run the real browser → BFF → local Worker/D1 → fixture-runner workflow.

The runner fixture has no provider SDK or network path. This harness removes
ambient provider credentials, uses isolated D1 state, and restores .dev.vars
even if a process or assertion fails.
"""

from __future__ import annotations

import base64
import json
import os
import secrets
import uuid
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from http.cookies import SimpleCookie
from pathlib import Path

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.hashes import SHA256
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.hazmat.primitives.serialization import Encoding, NoEncryption, PrivateFormat


ROOT = Path(__file__).resolve().parents[1]
CONTROL = ROOT / "apps" / "control-plane"
WEB = ROOT / "apps" / "web"
PYTHON = ROOT / ".venv" / "bin" / "python"
if not PYTHON.exists():
    PYTHON = Path(sys.executable)


def run(args: list[str], *, cwd: Path, env: dict[str, str] | None = None, timeout: int = 180) -> subprocess.CompletedProcess[str]:
    result = subprocess.run(args, cwd=cwd, env=env, text=True, capture_output=True, timeout=timeout)
    if result.returncode:
        output = (result.stdout + "\n" + result.stderr).strip()
        raise RuntimeError(f"command failed ({result.returncode}): {' '.join(args)}\n{output[-6000:]}")
    return result


def wait_health(url: str, process: subprocess.Popen[bytes], timeout: float = 45) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if process.poll() is not None:
            raise RuntimeError(f"local service exited before becoming healthy: {process.args[0]}")
        try:
            with urllib.request.urlopen(url, timeout=2) as response:
                if response.status == 200:
                    return
        except (OSError, urllib.error.URLError):
            time.sleep(0.25)
    raise TimeoutError(f"local service did not become healthy: {url}")


def query_json(output: str) -> list[dict[str, object]]:
    start = output.find("[")
    if start < 0:
        raise ValueError("Wrangler did not return D1 JSON results")
    result = json.loads(output[start:])
    return result[0]["results"]


def sql_quote(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def synthetic_workspace_credential(session_secret: str, workspace_id: str) -> dict[str, str]:
    """Make a correctly encrypted local fixture key that is never sent upstream."""
    salt, nonce = os.urandom(32), os.urandom(12)
    key = HKDF(
        algorithm=SHA256(), length=32, salt=salt,
        info=b"BERTH workspace Cortensor credential AES-GCM v1",
    ).derive(session_secret.encode())
    aad = f"workspace:{workspace_id}:provider:cortensor:key:v1".encode()
    ciphertext = AESGCM(key).encrypt(nonce, b"ct-fixture-only-no-provider", aad)
    return {
        "ciphertext_b64": base64.urlsafe_b64encode(ciphertext).decode().rstrip("="),
        "nonce_b64": base64.urlsafe_b64encode(nonce).decode().rstrip("="),
        "salt_b64": base64.urlsafe_b64encode(salt).decode().rstrip("="),
    }


def main() -> int:
    control_bin = CONTROL / "node_modules" / ".bin" / "wrangler"
    playwright = WEB / "node_modules" / ".bin" / "playwright"
    if not control_bin.exists() or not playwright.exists():
        raise RuntimeError("install the control-plane and web npm dependencies before running this verification")

    prior_dev_vars = CONTROL / ".dev.vars"
    prior_bytes = prior_dev_vars.read_bytes() if prior_dev_vars.exists() else None
    prior_mode = prior_dev_vars.stat().st_mode & 0o777 if prior_dev_vars.exists() else None
    temp = tempfile.TemporaryDirectory(prefix="berth-local-vertical-")
    temp_root = Path(temp.name)
    persist = temp_root / "wrangler-state"
    event_log = temp_root / "runner-events.jsonl"
    worker_log = (temp_root / "worker.log").open("wb")
    runner_log = (temp_root / "runner.log").open("wb")
    processes: list[subprocess.Popen[bytes]] = []
    session_secret = secrets.token_hex(48)
    admin_password = secrets.token_urlsafe(36)
    runner_token = secrets.token_urlsafe(36)
    private_key = Ed25519PrivateKey.generate().private_bytes(Encoding.DER, PrivateFormat.PKCS8, NoEncryption())
    receipt_key = base64.b64encode(private_key).decode("ascii")
    web_origin = "http://127.0.0.1:3210"
    local_values = {
        "ADMIN_PASSWORD": admin_password,
        "BERTH_DATA_MODE": "FIXTURE",
        "RECEIPT_PRIVATE_KEY": receipt_key,
        "RUNNER_TOKEN": runner_token,
        "RUNNER_URL": "http://127.0.0.1:8877",
        "SESSION_SECRET": session_secret,
        "WEB_ORIGIN": web_origin,
    }
    # These process-local values are generated only for this test. Never print
    # them or put them in a repository artifact.
    dev_vars = "\n".join(f'{key}="{value}"' for key, value in local_values.items()) + "\n"

    try:
        prior_dev_vars.write_text(dev_vars, encoding="utf-8")
        prior_dev_vars.chmod(0o600)

        run([str(control_bin), "d1", "migrations", "apply", "berth-control", "--local", "--persist-to", str(persist), "--force"], cwd=CONTROL, timeout=180)
        # Migrations deliberately do not create an inference grant. Seed only
        # this disposable fixture D1 with the authorized grant shape so the
        # positive capacity path has finite, explicit constraints.
        run([str(control_bin), "d1", "execute", "berth-control", "--local", "--persist-to", str(persist),
             "--command", "INSERT INTO verification_grant(id,request_cap,token_cap,source) VALUES('initial-2026-12-16',30,50000,'ISOLATED_SYNTHETIC_FIXTURE')"], cwd=CONTROL)
        run([str(control_bin), "d1", "execute", "berth-control", "--local", "--persist-to", str(persist),
             "--command", "INSERT INTO verification_grant_extensions(id,grant_id,request_delta,token_delta,authorization_ref,created_at) VALUES('owner-extension-2026-12-16','initial-2026-12-16',0,50000,'Owner-authorized cumulative free-plan verification ceiling raised from 50000 to 100000 tokens; request ceiling remains 30.',datetime('now'))"], cwd=CONTROL)
        if os.environ.get("BERTH_SKIP_BUILD") != "1":
            run(["npm", "run", "build"], cwd=WEB, timeout=240)

        child_env = os.environ.copy()
        for key in ("CORTENSOR_API_KEY", "OPENAI_API_KEY", "OPENAI_BASE_URL", "OPENAI_MODEL"):
            child_env.pop(key, None)
        child_env["BERTH_RUNNER_TOKEN"] = runner_token
        child_env["BERTH_FIXTURE_RUNNER_EVENT_FILE"] = str(event_log)
        runner = subprocess.Popen([str(PYTHON), str(WEB / "e2e" / "fixtures" / "runner_stub.py")], cwd=ROOT, env=child_env, stdout=runner_log, stderr=subprocess.STDOUT)
        processes.append(runner)

        worker_env = child_env.copy()
        worker = subprocess.Popen([
            str(control_bin), "dev", "--local", "--ip", "127.0.0.1", "--port", "8787",
            "--persist-to", str(persist), "--show-interactive-dev-session=false",
        ], cwd=CONTROL, env=worker_env, stdout=worker_log, stderr=subprocess.STDOUT)
        processes.append(worker)
        wait_health("http://127.0.0.1:8877/healthz", runner)
        wait_health("http://127.0.0.1:8787/healthz", worker)

        e2e_env = child_env.copy()
        e2e_env.update({
            # Never let Playwright reuse a stale local Next process that was
            # started without this test's isolated Worker and fixture URLs.
            # Reuse can silently turn the login form into a configuration
            # error and make the vertical result depend on another test run.
            "CI": "1",
            "BERTH_CONTROL_ORIGIN": "http://127.0.0.1:8787",
            "BERTH_WEB_ORIGIN": web_origin,
            "BERTH_LOCAL_ADMIN_PASSWORD": admin_password,
            "BERTH_LOCAL_EVIDENCE_PATH": str(ROOT / "evidence" / "local" / "browser-local-worker-fixture-20261218.json"),
            "BERTH_E2E_SCREENSHOT_DIR": str(ROOT / "docs" / "screenshots" / "local-worker-fixture-20261218"),
            "BERTH_LOCAL_INTEGRATION": "1",
        })
        e2e_result = run([
            str(playwright), "test", "e2e/local-vertical.spec.ts", "--project=chromium",
        ], cwd=WEB, env=e2e_env, timeout=180)
        print(e2e_result.stdout.strip())

        events = [json.loads(line) for line in event_log.read_text(encoding="utf-8").splitlines() if line.strip()]
        observed_paths = [item.get("path") for item in events]
        if sorted(observed_paths) != ["/internal/execute", "/internal/plan", "/internal/simulate"]:
            raise AssertionError(f"fixture runner request set was unexpected: {observed_paths}")
        execution_events = [item for item in events if item.get("path") == "/internal/execute"]
        if len(execution_events) != 1 or not execution_events[0].get("job_id"):
            raise AssertionError("fixture execution did not carry its persisted job identifier")

        query = run([
            str(control_bin), "d1", "execute", "berth-control", "--local", "--persist-to", str(persist),
            "--command", "SELECT (SELECT COUNT(*) FROM verification_attempts) AS attempts, "
            "(SELECT COUNT(*) FROM workloads) AS workloads, (SELECT COUNT(*) FROM workload_revisions) AS revisions, "
            "(SELECT COUNT(*) FROM jobs WHERE state='SUCCEEDED') AS successful_jobs, "
            "(SELECT COUNT(*) FROM workload_profiles WHERE status='PARTIAL_TELEMETRY' AND measured_tokens IS NULL) AS unknown_usage_profiles, "
            "(SELECT COUNT(*) FROM schedules WHERE enabled=1) AS enabled_schedules, "
            "(SELECT COUNT(*) FROM run_receipts WHERE signature_algorithm='Ed25519') AS signed_receipts;", "--json",
        ], cwd=CONTROL, timeout=60)
        counts = query_json(query.stdout)[0]
        expected = {"attempts": 0, "workloads": 1, "revisions": 1, "successful_jobs": 1, "unknown_usage_profiles": 1, "enabled_schedules": 0, "signed_receipts": 1}
        if counts != expected:
            raise AssertionError(f"local D1 persisted unexpected counts: {counts}")

        evidence_path = ROOT / "evidence" / "local" / "browser-local-worker-fixture-20261218.json"
        evidence = json.loads(evidence_path.read_text(encoding="utf-8"))
        evidence["runner_requests"] = [{"path": item["path"], "job_id": item["job_id"]} for item in events]
        evidence["d1_persistence"] = counts
        evidence["receipt"]["cli_verification"] = "pending"
        evidence_path.write_text(json.dumps(evidence, indent=2) + "\n", encoding="utf-8")
        evidence_path.chmod(0o600)

        receipt_path = ROOT / "evidence" / "local" / "browser-local-worker-fixture-20261218-receipt.json"
        bundle = json.loads(receipt_path.read_text(encoding="utf-8"))
        trust_path = temp_root / "local-trust.json"
        trust_path.write_text(json.dumps({"trust": bundle["trust"]}), encoding="utf-8")
        verification = run([str(PYTHON), "-m", "berth", "verify-receipt", str(receipt_path), "--trust-store", str(trust_path)], cwd=ROOT, env=child_env)
        verified = json.loads(verification.stdout)
        if verified.get("integrity") is not True or verified.get("authenticity") is not True:
            raise AssertionError(f"portable receipt verification failed: {verified}")
        evidence["receipt"]["cli_verification"] = {"integrity": True, "authenticity": True, "key_scope": "ephemeral local fixture trust only"}
        evidence_path.write_text(json.dumps(evidence, indent=2) + "\n", encoding="utf-8")

        # Exercise the positive plan → approval → Queue schedule chain using a
        # clearly synthetic profile in this disposable D1. The fixture runner
        # never contacted Cortensor; this proves wiring, not live measurement.
        profile_rows = query_json(run([
            str(control_bin), "d1", "execute", "berth-control", "--local", "--persist-to", str(persist),
            "--command", "SELECT workload_id,id FROM workload_profiles LIMIT 1", "--json",
        ], cwd=CONTROL).stdout)
        if len(profile_rows) != 1:
            raise AssertionError("expected one isolated fixture profile")
        fixture_workload = str(profile_rows[0]["workload_id"])
        fixture_profile = str(profile_rows[0]["id"])
        run([
            str(control_bin), "d1", "execute", "berth-control", "--local", "--persist-to", str(persist),
            "--command", f"UPDATE workload_profiles SET status='MEASURED',sample_count=1,run_count=1,complete_run_count=1,successful_sample_count=1,success_count=1,request_count=1,measured_tokens=3000,token_p95=3000,successful_token_p95=3000 WHERE id='{fixture_profile}'", "--json",
        ], cwd=CONTROL)

        def fixture_post(path: str, payload: dict[str, object], *, cookie: str = "", csrf: str = "", key: str = "") -> tuple[int, dict[str, object], object]:
            headers = {"Content-Type": "application/json", "Origin": web_origin}
            if cookie:
                headers["Cookie"] = cookie
                headers["x-berth-csrf"] = csrf
            if key:
                headers["Idempotency-Key"] = key
            request = urllib.request.Request("http://127.0.0.1:8787" + path, data=json.dumps(payload).encode(), headers=headers, method="POST")
            try:
                with urllib.request.urlopen(request, timeout=25) as response:
                    return response.status, json.load(response), response.headers
            except urllib.error.HTTPError as response:
                return response.code, json.load(response), response.headers

        login_status, login, login_headers = fixture_post("/api/v1/auth/login", {"password": admin_password})
        if login_status != 200:
            raise AssertionError("isolated owner sign-in failed")
        cookies = SimpleCookie()
        for header in login_headers.get_all("Set-Cookie", []):
            cookies.load(header)
        cookie_header = "; ".join(f"{name}={morsel.value}" for name, morsel in cookies.items())
        csrf = str(login["data"]["csrf"])
        plan_status, proposed, _ = fixture_post("/api/v1/evidence-plans", {
            "model": "oss-20b", "horizon": 4, "concurrency": 1,
            "workloads": [{"workload_id": fixture_workload, "quantity": 1, "deadline": 4, "priority": 1, "runs_per_day": 2,
                           "execution_question": "Explain this isolated synthetic capacity fixture."}],
        }, cookie=cookie_header, csrf=csrf)
        plan_body = proposed["data"]
        if (plan_status != 201 or not plan_body["result"]["verified"]
                or plan_body["context"]["scope"][0]["forecast"]["estimated_tokens_p95"] != 6000
                or plan_body["context"]["scope"][0]["admission_tokens"] != 16000
                or plan_body["context"]["scope"][0]["admission_source"] != "MAX_PROFILE_P95_PRIOR_RESERVATION_AND_GUARDED_PROVIDER_ATTEMPT_CEILING"):
            raise AssertionError(f"fixture profile did not produce a measured-profile plan: status={plan_status}, error={plan_body.get('error')}, plan={plan_body if plan_status != 201 else {'verified': plan_body['result'].get('verified'), 'forecast': plan_body['context']['scope'][0].get('forecast'), 'admission_tokens': plan_body['context']['scope'][0].get('admission_tokens'), 'admission_source': plan_body['context']['scope'][0].get('admission_source')}}")
        approval_status, approval, _ = fixture_post(f"/api/v1/evidence-plans/{plan_body['id']}/approve", {
            "approved": True, "plan_hash": plan_body["plan_hash"],
        }, cookie=cookie_header, csrf=csrf)
        if approval_status != 200 or approval["data"]["state"] != "APPROVED":
            raise AssertionError("exact fixture plan approval failed")
        mismatched_status, mismatched, _ = fixture_post("/api/v1/schedules", {
            "workload_id": fixture_workload, "question": "A different execution input must not inherit the plan.",
            "interval_minutes": 60, "model": "oss-20b", "approved": True,
            "verified_plan_id": plan_body["id"], "verified_plan_hash": plan_body["plan_hash"],
        }, cookie=cookie_header, csrf=csrf, key="fixture-question-mismatch")
        if mismatched_status != 409 or "question does not match" not in mismatched.get("error", ""):
            raise AssertionError("plan approval accepted an unbound scheduled input")
        schedule_status, schedule, _ = fixture_post("/api/v1/schedules", {
            "workload_id": fixture_workload, "question": "Explain this isolated synthetic capacity fixture.",
            "interval_minutes": 60, "model": "oss-20b", "approved": True,
            "verified_plan_id": plan_body["id"], "verified_plan_hash": plan_body["plan_hash"],
        }, cookie=cookie_header, csrf=csrf, key="fixture-positive-bound-schedule")
        if schedule_status != 201 or schedule["data"]["capacity_reservation"] is not False:
            raise AssertionError(f"plan-bound fixture schedule was not durably created: status={schedule_status}, response={schedule}, decision={plan_body['result'].get('schedule')}, scope={plan_body['context'].get('scope')}")
        plan_evidence = {
            "mode": "SYNTHETIC_FIXTURE", "provider_requests": 0,
            "measurement_source": "isolated D1 seed after a fixture job; never a live observed profile",
            "grant_source": "isolated finite fixture seed; production D1 was untouched",
            "forecast_horizon": "ONE_DAY", "declared_runs": 2,
            "forecast_tokens_p95": plan_body["context"]["scope"][0]["forecast"]["estimated_tokens_p95"],
            "planner_verified": plan_body["result"]["verified"],
            "admitted_jobs": len(plan_body["result"]["schedule"]),
            "approval_bound_to_plan_hash": approval["data"]["plan_hash"] == plan_body["plan_hash"],
            "schedule_bound_to_plan": schedule["data"]["id"] is not None,
            "dispatch": schedule["data"]["dispatch"],
            "provider_capacity_reserved": schedule["data"]["capacity_reservation"],
            "scheduled_execution_observed": False,
        }
        if plan_evidence["admitted_jobs"] != 1 or not plan_evidence["approval_bound_to_plan_hash"]:
            raise AssertionError("isolated plan admission or exact approval was not verified")
        workspace_status, isolated, _ = fixture_post("/api/v1/workspaces", {"label": "Isolated fixture workspace"},
                                                       cookie=cookie_header, csrf=csrf, key="fixture-isolated-workspace")
        if workspace_status != 201:
            raise AssertionError(f"isolated workspace provisioning failed: {workspace_status}")
        member_status, member_login, member_headers = fixture_post("/api/v1/auth/login", {"password": isolated["data"]["credential"]})
        if member_status != 200 or member_login["data"]["workspace_id"] != isolated["data"]["id"]:
            raise AssertionError("isolated workspace credential did not authenticate")
        member_cookies = SimpleCookie()
        for header in member_headers.get_all("Set-Cookie", []):
            member_cookies.load(header)
        member_cookie = "; ".join(f"{name}={morsel.value}" for name, morsel in member_cookies.items())
        member_csrf = str(member_login["data"]["csrf"])

        # New workspaces correctly start with zero budget and no credential.
        # Seed a local-only, authenticated ciphertext and finite synthetic cap
        # in this disposable D1 so the fixture runner can prove the durable
        # tenant execution path. The fake key is ignored by the fixture runner
        # and no credential verification or provider call is attempted.
        synthetic_credential = synthetic_workspace_credential(session_secret, str(isolated["data"]["id"]))
        fixture_workspace_id = str(isolated["data"]["id"])
        fixture_consent_id = "local-fixture-consent-" + fixture_workspace_id
        seed_sql = (
            "UPDATE workspace_execution_budgets SET request_cap=1,token_cap=12000,enabled=1,"
            "provider_free_plan_confirmed=1,provider_billing_acknowledged=1,"
            "execution_consent_at=datetime('now'),"
            f"execution_consent_id={sql_quote(fixture_consent_id)},"
            "provider_plan_attestation='FREE',"
            "provider_entitlement_status='USER_ATTESTED_NOT_INDEPENDENTLY_VERIFIED',"
            "updated_at=datetime('now'),updated_by='local-fixture' "
            f"WHERE workspace_id={sql_quote(fixture_workspace_id)};"
            "INSERT INTO workspace_provider_consents(id,workspace_id,principal_id,request_cap,token_cap,"
            "provider_plan_attestation,accepts_provider_billing_risk,consent_execution,consent_version,created_at) VALUES("
            f"{sql_quote(fixture_consent_id)},{sql_quote(fixture_workspace_id)},'local-fixture',1,12000,"
            "'FREE',1,1,'local-vertical-fixture-v1',datetime('now'));"
            "INSERT INTO workspace_cortensor_credentials(workspace_id,provider,credential_fingerprint,ciphertext_b64,nonce_b64,salt_b64,key_version,eligible_models_json,verified_at,enabled,created_at,updated_at,revoked_at) VALUES("
            f"{sql_quote(fixture_workspace_id)},'cortensor',{sql_quote('local-fixture:' + fixture_workspace_id)},{sql_quote(synthetic_credential['ciphertext_b64'])},"
            f"{sql_quote(synthetic_credential['nonce_b64'])},{sql_quote(synthetic_credential['salt_b64'])},1,'[\"oss-20b\"]',"
            "'SYNTHETIC_LOCAL_FIXTURE',1,datetime('now'),datetime('now'),NULL);"
        )
        run([
            str(control_bin), "d1", "execute", "berth-control", "--local", "--persist-to", str(persist),
            "--command", seed_sql,
        ], cwd=CONTROL)

        def fixture_get(path: str, cookie_value: str) -> tuple[int, dict[str, object]]:
            request = urllib.request.Request("http://127.0.0.1:8787" + path, headers={"Cookie": cookie_value})
            try:
                with urllib.request.urlopen(request, timeout=15) as response:
                    return response.status, json.load(response)
            except urllib.error.HTTPError as response:
                return response.code, json.load(response)

        _, owner_workloads = fixture_get("/api/v1/workloads", cookie_header)
        _, member_workloads = fixture_get("/api/v1/workloads", member_cookie)
        if len(owner_workloads["data"]) != 1 or member_workloads["data"] != []:
            raise AssertionError("cross-workspace workload isolation failed")
        own_workload_status, own_workload, _ = fixture_post("/api/v1/workloads", {
            "title": "Isolated member workload", "adapter_id": "docs-assistance",
            "intent": "Explain the isolated fixture tenant boundary.",
            "acceptance_criteria": ["citation:valid", "field:answer:present", "uncertainty:explicit"],
        }, cookie=member_cookie, csrf=member_csrf, key="fixture-member-workload")
        if own_workload_status != 201:
            raise AssertionError("member could not save a tenant-scoped workload")
        _, owner_after = fixture_get("/api/v1/workloads", cookie_header)
        if len(owner_after["data"]) != 1:
            raise AssertionError("member workload leaked into owner workspace")
        member_run_status, member_run, _ = fixture_post("/api/v1/workflows/docs-assistance", {
            "workload_id": own_workload["data"]["workload_id"],
            "question": "Explain the isolated fixture tenant boundary in one paragraph.", "model": "oss-20b",
        }, cookie=member_cookie, csrf=member_csrf, key="fixture-member-execution")
        if member_run_status != 202:
            raise AssertionError("member-owned fixture job was not durably queued")
        member_job_id = member_run["data"]["job_id"]
        for _ in range(30):
            _, member_job = fixture_get(f"/api/v1/jobs/{member_job_id}", member_cookie)
            if member_job["data"]["state"] == "SUCCEEDED":
                break
            time.sleep(0.2)
        else:
            raise AssertionError("member-owned fixture job did not complete")
        owner_job_status, _ = fixture_get(f"/api/v1/jobs/{member_job_id}", cookie_header)
        _, member_receipts = fixture_get("/api/v1/evidence", member_cookie)
        _, owner_receipts = fixture_get("/api/v1/evidence", cookie_header)
        _, member_usage = fixture_get("/api/v1/usage", member_cookie)
        if owner_job_status != 404 or not any(row["job_id"] == member_job_id for row in member_receipts["data"]) or any(row["job_id"] == member_job_id for row in owner_receipts["data"]):
            raise AssertionError("member job or receipt escaped its workspace")
        if member_usage["data"]["attempts"] != [] or member_usage["data"]["provider_snapshot"] is not None:
            raise AssertionError("member usage exposed owner attempt or Portal details")
        contract_status, contract, _ = fixture_post("/api/v1/demand-contracts", {
            "declared_runs_per_day": 2,
            "resource_envelope": {"requests": 1, "total_tokens": 3000, "source": "DECLARED"},
            "consent": {"owner_confirmed": True, "operator_opt_in": True},
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
            "capacity_reservation": False,
        }, cookie=member_cookie, csrf=member_csrf, key="fixture-member-contract")
        if contract_status != 201:
            raise AssertionError(f"member consented contract failed: {contract_status}")
        _, owner_contracts = fixture_get("/api/v1/demand-contracts", cookie_header)
        _, member_contracts = fixture_get("/api/v1/demand-contracts", member_cookie)
        _, operator_demand = fixture_get("/api/v1/operator/demand", cookie_header)
        if owner_contracts["data"] or len(member_contracts["data"]) != 1 or operator_demand["data"]["cohorts"]:
            raise AssertionError("cross-workspace demand privacy floor or contract isolation failed")
        viewer_status, viewer, _ = fixture_post(f"/api/v1/workspaces/{isolated['data']['id']}/members", {"role": "viewer"},
                                                 cookie=cookie_header, csrf=csrf)
        if viewer_status != 201:
            raise AssertionError("viewer membership provisioning failed")
        viewer_login_status, viewer_login, viewer_headers = fixture_post("/api/v1/auth/login", {"password": viewer["data"]["credential"]})
        if viewer_login_status != 200:
            raise AssertionError("viewer sign-in failed")
        viewer_cookies = SimpleCookie()
        for header in viewer_headers.get_all("Set-Cookie", []):
            viewer_cookies.load(header)
        viewer_cookie = "; ".join(f"{name}={morsel.value}" for name, morsel in viewer_cookies.items())
        viewer_write_status, _, _ = fixture_post("/api/v1/workloads", {"title": "Forbidden"},
                                                 cookie=viewer_cookie, csrf=viewer_login["data"]["csrf"], key="fixture-viewer-denied")
        if viewer_write_status != 403:
            raise AssertionError("viewer role was permitted to mutate workloads")
        revoke_status, _, _ = fixture_post(f"/api/v1/workspace-memberships/{viewer['data']['member_id']}/revoke", {},
                                            cookie=cookie_header, csrf=csrf)
        revoked_session_status, _ = fixture_get("/api/v1/session", viewer_cookie)
        if revoke_status != 200 or revoked_session_status != 401:
            raise AssertionError("member revocation did not invalidate the signed session")
        plan_evidence["tenant_isolation"] = {"mode": "SYNTHETIC_FIXTURE", "member_job_completed": True,
                                               "owner_workloads_hidden": True, "owner_job_read_denied": True,
                                               "receipt_scoped": True, "owner_portal_snapshot_hidden": True,
                                               "consented_contract_scoped": True, "aggregation_suppressed_below_five": True,
                                               "viewer_write_denied": True, "revoked_session_denied": True}
        plan_evidence["tenant_execution"] = {
            "mode": "SYNTHETIC_FIXTURE",
            "credential": "locally encrypted non-provider key; never sent upstream",
            "budget": {"requests": 1, "tokens": 12000, "source": "disposable D1 seed"},
            "provider_calls": 0,
            "owner_grant_used": False,
        }
        reservation_rows = ",".join(
            f"('{uuid.uuid4()}','oss-20b','RESERVED',16000,NULL,NULL,datetime('now'))"
            for _ in range(6)
        )
        run([str(control_bin), "d1", "execute", "berth-control", "--local", "--persist-to", str(persist),
             "--command", "INSERT INTO verification_attempts(id,model,state,reserved_tokens,actual_tokens,http_status,started_at) VALUES " + reservation_rows], cwd=CONTROL)
        no_fit_status, no_fit, _ = fixture_post("/api/v1/evidence-plans", {
            "model": "oss-20b", "horizon": 4, "concurrency": 1,
            "workloads": [{"workload_id": fixture_workload, "quantity": 1, "deadline": 4, "priority": 1, "runs_per_day": 2}],
        }, cookie=cookie_header, csrf=csrf)
        if no_fit_status != 201 or no_fit["data"]["result"]["schedule"] != {}:
            raise AssertionError("fixture quota pressure did not yield a verified no-admission plan")
        no_fit_approval_status, no_fit_approval, _ = fixture_post(f"/api/v1/evidence-plans/{no_fit['data']['id']}/approve", {
            "approved": True, "plan_hash": no_fit["data"]["plan_hash"],
        }, cookie=cookie_header, csrf=csrf)
        if no_fit_approval_status != 409 or "no admitted workload" not in no_fit_approval.get("error", ""):
            raise AssertionError("an empty quota-pressure plan was approved for execution")
        plan_evidence["quota_pressure"] = {"mode": "SYNTHETIC_FIXTURE", "accounted_reservation_tokens": 96000,
                                            "admitted_jobs": 0, "approval_denied": True}
        (ROOT / "evidence" / "local" / "plan-bound-schedule-fixture-20261218.json").write_text(json.dumps(plan_evidence, indent=2) + "\n", encoding="utf-8")
        print(json.dumps({"synthetic_plan_chain": "PASS", "forecast_tokens_per_day": 6000, "verified_plan": True, "approved_hash_bound": True, "schedule_queue": schedule["data"]["dispatch"], "live_provider_requests": 0}))
        print(json.dumps({"browser_workflow": "PASS", "runner_paths": observed_paths, "d1": counts, "receipt_cli": verified}, indent=2))
        return 0
    finally:
        for process in reversed(processes):
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=8)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait(timeout=5)
        worker_log.close()
        runner_log.close()
        if prior_bytes is None:
            prior_dev_vars.unlink(missing_ok=True)
        else:
            prior_dev_vars.write_bytes(prior_bytes)
            prior_dev_vars.chmod(prior_mode or 0o600)
        temp.cleanup()


if __name__ == "__main__":
    raise SystemExit(main())
