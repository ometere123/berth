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
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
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
            "BERTH_CONTROL_ORIGIN": "http://127.0.0.1:8787",
            "BERTH_WEB_ORIGIN": web_origin,
            "BERTH_LOCAL_ADMIN_PASSWORD": admin_password,
            "BERTH_LOCAL_EVIDENCE_PATH": str(ROOT / "evidence" / "local" / "browser-local-worker-fixture-20261216.json"),
            "BERTH_E2E_SCREENSHOT_DIR": str(ROOT / "docs" / "screenshots"),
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

        evidence_path = ROOT / "evidence" / "local" / "browser-local-worker-fixture-20261216.json"
        evidence = json.loads(evidence_path.read_text(encoding="utf-8"))
        evidence["runner_requests"] = [{"path": item["path"], "job_id": item["job_id"]} for item in events]
        evidence["d1_persistence"] = counts
        evidence["receipt"]["cli_verification"] = "pending"
        evidence_path.write_text(json.dumps(evidence, indent=2) + "\n", encoding="utf-8")
        evidence_path.chmod(0o600)

        receipt_path = ROOT / "evidence" / "local" / "browser-local-worker-fixture-receipt.json"
        bundle = json.loads(receipt_path.read_text(encoding="utf-8"))
        trust_path = temp_root / "local-trust.json"
        trust_path.write_text(json.dumps({"trust": bundle["trust"]}), encoding="utf-8")
        verification = run([str(PYTHON), "-m", "berth", "verify-receipt", str(receipt_path), "--trust-store", str(trust_path)], cwd=ROOT, env=child_env)
        verified = json.loads(verification.stdout)
        if verified.get("integrity") is not True or verified.get("authenticity") is not True:
            raise AssertionError(f"portable receipt verification failed: {verified}")
        evidence["receipt"]["cli_verification"] = {"integrity": True, "authenticity": True, "key_scope": "ephemeral local fixture trust only"}
        evidence_path.write_text(json.dumps(evidence, indent=2) + "\n", encoding="utf-8")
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
