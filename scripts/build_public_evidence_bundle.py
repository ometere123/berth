#!/usr/bin/env python3
"""Assemble and validate the public, sanitized production evidence bundle."""
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from berth.receipts import verify_receipt_document

SOURCES = {
    "receipt": ROOT / "evidence/live/openminion-run-af26ef07-receipt.json",
    "run_observation": ROOT / "evidence/live/openminion-run-af26ef07-observation.json",
    "scheduled_run_receipt": ROOT / "evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json",
    "scheduled_run_observation": ROOT / "evidence/live/openminion-scheduled-occurrence-5740470a-observation.json",
    "capacity_plan": ROOT / "evidence/live/production-capacity-plan-rev3-20261218.json",
    "plan_and_schedule": ROOT / "evidence/live/production-plan-and-schedule-rev3-20261218.json",
    "ledger_observation": ROOT / "evidence/hosted/production-ledger-observation-20261218T0955Z.json",
    "trace_replay": ROOT / "evidence/live/real-trace-replay-revision3-20261218.json",
}
TARGET = ROOT / "evidence/live/public-evidence-bundle-rev4-20261218.json"
WEB_TARGET = ROOT / "apps/web/public/evidence/berth-live-evidence-rev4-20261218.json"
FORBIDDEN_KEYS = {
    "prompt", "private_prompt", "private_question", "question", "model_output",
    "output_text", "response_text", "reasoning", "api_key", "password", "secret",
    "authorization", "cookie", "access_token", "refresh_token", "credential_plaintext",
}


def read(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text())


def reject_private_fields(value: Any, path: str = "$") -> None:
    if isinstance(value, dict):
        for key, item in value.items():
            if key.lower() in FORBIDDEN_KEYS:
                raise ValueError(f"sensitive field {path}.{key} is not allowed in the public bundle")
            reject_private_fields(item, f"{path}.{key}")
    elif isinstance(value, list):
        for index, item in enumerate(value):
            reject_private_fields(item, f"{path}[{index}]")


def build() -> dict[str, Any]:
    for name, path in SOURCES.items():
        try:
            relative = path.resolve().relative_to(ROOT).as_posix()
        except ValueError as exc:
            raise ValueError(f"public source {name} is outside the repository") from exc
        parts = Path(relative).parts
        if len(parts) < 3 or parts[0] != "evidence" or parts[1] not in {"live", "hosted"}:
            raise ValueError(f"public evidence cannot mix local/synthetic source {name}")
    artifacts = {name: read(path) for name, path in SOURCES.items()}
    receipt_check = verify_receipt_document(artifacts["receipt"].get("envelope", artifacts["receipt"]), read(ROOT / "docs/BERTH_RECEIPT_TRUST.json"))
    if not receipt_check.get("integrity") or not receipt_check.get("authenticity"):
        raise ValueError("production receipt must verify before public export")
    scheduled_check = verify_receipt_document(artifacts["scheduled_run_receipt"].get("envelope", artifacts["scheduled_run_receipt"]), read(ROOT / "docs/BERTH_RECEIPT_TRUST.json"))
    if not scheduled_check.get("integrity") or not scheduled_check.get("authenticity"):
        raise ValueError("scheduled production receipt must verify before public export")
    if artifacts["run_observation"].get("sensitive_content_included") is not False:
        raise ValueError("run observation is not explicitly marked sanitized")
    if artifacts["scheduled_run_observation"].get("sensitive_content_included") is not False:
        raise ValueError("scheduled run observation is not explicitly marked sanitized")
    if artifacts["scheduled_run_observation"].get("application_state") != "SUCCEEDED":
        raise ValueError("scheduled run observation must describe a successful application outcome")
    if artifacts["scheduled_run_observation"].get("schedule", {}).get("enabled") is not False or artifacts["scheduled_run_observation"].get("schedule", {}).get("remaining_runs") != 0:
        raise ValueError("public scheduled run must be terminal and bounded")
    if artifacts["capacity_plan"].get("private_question_included") is not False:
        raise ValueError("plan must explicitly omit private question")
    if artifacts["plan_and_schedule"].get("private_question_included") is not False:
        raise ValueError("plan and schedule evidence must explicitly omit private question")
    if artifacts["capacity_plan"].get("provider_capacity_reserved") is not False:
        raise ValueError("bundle must not imply a provider reservation")
    result = {
        "schema": "berth.public-evidence-bundle.v1",
        "evidence_class": "SANITIZED_LIVE_EVIDENCE",
        "environment": "production",
        "generated_from": {name: path.relative_to(ROOT).as_posix() for name, path in SOURCES.items()},
        "privacy": {
            "private_prompt_included": False,
            "model_response_included": False,
            "reasoning_included": False,
            "provider_credential_included": False,
            "owner_session_included": False,
        },
        "verification": {
            "receipt_integrity": True,
            "receipt_authenticity": True,
            "scheduled_receipt_integrity": True,
            "scheduled_receipt_authenticity": True,
            "plan_independent_constraints": True,
            "provider_capacity_reserved": False,
        },
        "artifacts": artifacts,
        "limitations": [
            "The latest profile has three complete runs, two accepted successes and one failed application run; its estimates remain provisional.",
            "The included schedule is a completed one-run occurrence and is disabled with zero runs remaining. Its exact plan was approved before this latest profile version was produced; a future run requires a newly verified plan.",
            "The plan is an internal BERTH admission decision, not a Cortensor provider capacity reservation.",
            "Current provider rolling quota is unknown; the included D1 point-in-time snapshot does not replace provider telemetry.",
        ],
    }
    reject_private_fields(result)
    return result


def main() -> None:
    value = build()
    encoded = json.dumps(value, indent=2, ensure_ascii=False) + "\n"
    TARGET.write_text(encoded)
    WEB_TARGET.parent.mkdir(parents=True, exist_ok=True)
    WEB_TARGET.write_text(encoded)
    print(f"wrote verified sanitized bundle to {TARGET.relative_to(ROOT)} and {WEB_TARGET.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
