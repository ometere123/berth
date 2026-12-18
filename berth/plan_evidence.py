"""Independent verification for portable, redacted BERTH plan evidence.

This verifies the finite integer constraints in an exported decision. A backend
plan hash is retained as a provenance reference; because public exports omit
the workload question and other private context, this command does not claim
to recompute that backend hash or authenticate its issuer.
"""
from __future__ import annotations

import re
from typing import Any

from .planner import Job, Problem, Window, verify


def verify_plan_evidence(document: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(document, dict) or document.get("schema") != "berth.plan-evidence.v1":
        raise ValueError("unsupported plan evidence schema")
    if document.get("evidence_class") != "LIVE":
        raise ValueError("this verifier accepts only explicitly classified LIVE plan evidence")

    backend = document.get("backend")
    if not isinstance(backend, dict) or not re.fullmatch(r"[0-9a-f]{64}", str(backend.get("plan_hash", ""))):
        raise ValueError("backend plan hash reference is missing or malformed")
    if backend.get("state") != "APPROVED":
        raise ValueError("plan is not recorded as approved")

    plan_input = document.get("planning_input")
    result = document.get("solver_result")
    if not isinstance(plan_input, dict) or not isinstance(result, dict):
        raise ValueError("planning input or solver result is missing")
    if result.get("verified") is not True or result.get("solver_status") not in {"OPTIMAL", "FEASIBLE"}:
        raise ValueError("solver result does not claim a verified feasible decision")

    try:
        problem = Problem(
            horizon=plan_input["horizon"],
            concurrency=plan_input["concurrency"],
            jobs=tuple(Job(**item) for item in plan_input["jobs"]),
            windows=tuple(Window(**item) for item in plan_input["windows"]),
        )
        errors = verify(problem, result["schedule"])
    except (KeyError, TypeError, ValueError) as exc:
        raise ValueError("planning input is invalid") from exc
    if errors:
        raise ValueError("independent constraint verification failed: " + "; ".join(errors))

    scope = document.get("measured_scope")
    if not isinstance(scope, dict):
        raise ValueError("measured workload scope is missing")
    if scope.get("profile_status") != "MEASURED" or not isinstance(scope.get("profile_sample_count"), int) or scope["profile_sample_count"] < 1:
        raise ValueError("plan lacks a complete measured profile")
    if not isinstance(scope.get("measured_token_p95"), int) or not isinstance(scope.get("admission_tokens"), int):
        raise ValueError("profile or admission token bound is unknown")
    if scope["admission_tokens"] < scope["measured_token_p95"]:
        raise ValueError("admission bound is below the measured p95")

    return {
        "independently_verified": True,
        "admitted_jobs": len(result["schedule"]),
        "plan_hash_reference": backend["plan_hash"],
        "plan_hash_recomputed": False,
        "plan_hash_note": "The sanitized export omits private plan context; this verifies constraints, not backend hash authenticity.",
        "provider_capacity": document.get("capacity", {}).get("provider_capacity"),
        "provider_reservation_claimed": False,
    }
