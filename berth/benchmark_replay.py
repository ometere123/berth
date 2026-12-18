"""Deterministic replay of a verified live BERTH receipt and evidence plan."""
from __future__ import annotations

from typing import Any

from .receipts import verify_receipt_document


def replay_live_trace(receipt_document: dict[str, Any], trust_store: dict[str, Any], plan: dict[str, Any]) -> dict[str, Any]:
    trust = verify_receipt_document(receipt_document.get("envelope", receipt_document), trust_store)
    if not trust.get("integrity") or not trust.get("authenticity"):
        raise ValueError("live trace receipt is not trusted")
    envelope = receipt_document.get("envelope", receipt_document)
    body = envelope["body"]
    if body.get("mode") != "LIVE" or body.get("outcome") != "SUCCEEDED":
        raise ValueError("trace is not a successful LIVE workload")
    if plan.get("evidence_class") != "LIVE" or plan.get("measured_scope", {}).get("profile_sample_count", 0) < 1:
        raise ValueError("matching live measured profile is required")
    # v1 evidence predates the portable plan export. Accept both layouts while
    # keeping workload/revision matching and the required profile evidence.
    workload = plan.get("live_workload") or plan.get("workload") or {}
    workload_id = workload.get("workload_id", workload.get("id"))
    workload_revision = workload.get("revision")
    if workload_id != body.get("workload_id"):
        raise ValueError("trace and profile workload differ")
    if workload_revision != body.get("workload_revision"):
        raise ValueError("trace and profile revision differ")

    attempt_rows = body.get("attempts", [])
    if len(attempt_rows) != 1 or attempt_rows[0].get("state") != "SUCCEEDED":
        raise ValueError("the replay requires exactly one settled successful provider attempt")
    metrics = {item["dimension"]: item for item in attempt_rows[0].get("metrics", [])}
    observed_tokens = metrics.get("TOTAL_TOKENS", {}).get("value")
    observed_requests = metrics.get("REQUESTS", {}).get("value")
    if not isinstance(observed_tokens, int) or not isinstance(observed_requests, int):
        raise ValueError("live trace token or request usage is unknown")

    grant = plan["capacity"]["project_grant"]
    ledger = plan["ledger"]
    # The current sanitized plan uses `accounted_tokens`; historical evidence
    # used `conservative_accounted_tokens`. Normalize the names without
    # changing or inferring any underlying usage.
    accounted = ledger.get("accounted_tokens", ledger.get("conservative_accounted_tokens"))
    if not isinstance(accounted, int):
        raise ValueError("conservative ledger accounting is required")
    attempts = ledger.get("attempts", ledger.get("cumulative_attempts"))
    if not isinstance(attempts, int):
        raise ValueError("cumulative attempt count is required")
    confirmed = ledger.get("confirmed_provider_tokens")
    unsettled_tokens = ledger.get("unresolved_token_exposure", ledger.get("unresolved_reserved_tokens"))
    unsettled_attempts = ledger.get("unresolved_attempts")
    if not isinstance(confirmed, int) or not isinstance(unsettled_tokens, int) or not isinstance(unsettled_attempts, int):
        raise ValueError("complete settled and unsettled ledger fields are required")
    headroom = {
        "naive": grant["tokens"] - confirmed,
        "historical_average": grant["tokens"] - confirmed,
        "berth": grant["tokens"] - accounted,
    }
    request_headroom = grant["attempts"] - attempts
    measured = plan["measured_scope"]
    avg = measured.get("successful_token_p95")
    admission = plan.get("admission") or {
        "tokens": measured.get("admission_tokens"),
        "requests": measured.get("admission_requests"),
    }
    bound = admission.get("tokens")
    berth_requests = admission.get("requests")
    if not isinstance(avg, int) or not isinstance(bound, int) or not isinstance(berth_requests, int):
        raise ValueError("measured successful usage and conservative admission envelope are required")
    assumptions = {
        "naive": {"tokens": 1000, "requests": 1, "ignores_unsettled_exposure": True},
        "historical_average": {"tokens": avg, "requests": 1, "ignores_unsettled_exposure": True},
        "berth": {"tokens": bound, "requests": berth_requests, "ignores_unsettled_exposure": False},
    }
    results = []
    for strategy, assumption in assumptions.items():
        fits = assumption["tokens"] <= headroom[strategy] and assumption["requests"] <= request_headroom
        predicted = assumption["tokens"] if fits else 0
        results.append({
            "strategy": strategy,
            "source": "LIVE_TRACE_REPLAY",
            "requested": 1,
            "admitted": int(fits),
            "successful_observed_workload_replay": int(fits),
            "deadline_misses": None,
            "capacity_violations_from_available_evidence": "UNKNOWN_UNSETTLED_PROVIDER_EXPOSURE",
            "false_rejections_measurable": 0 if fits else None,
            "predicted_tokens": predicted,
            "observed_tokens": observed_tokens if fits else 0,
            "prediction_error_observed_minus_predicted": (observed_tokens - predicted) if fits else None,
            "predicted_requests": assumption["requests"] if fits else 0,
            "observed_requests": observed_requests if fits else 0,
            "request_amplification": observed_requests if fits else None,
            "remaining_tokens_under_strategy_accounting": headroom[strategy] - predicted,
            "unsettled_attempts_preserved": unsettled_attempts,
            "unsettled_token_exposure_preserved": unsettled_tokens,
            "planning_ms": None,
        })
    return {
        "schema": "berth.live-trace-replay.v1",
        "evidence_class": "LIVE_TRACE_REPLAY",
        "trace": {
            "run_id": body["run_id"],
            "receipt_id": receipt_document.get("receipt_id"),
            "workload_id": body["workload_id"],
            "workload_revision": body["workload_revision"],
            "model": attempt_rows[0].get("actual_model"),
            "provider_latency_ms": attempt_rows[0].get("elapsed_ms"),
            "observed_tokens": observed_tokens,
            "observed_requests": observed_requests,
            "outcome": body["outcome"],
            "receipt_signature_verified": True,
        },
        "common_constraints": {
            "project_grant_attempts": grant["attempts"],
            "project_grant_tokens": grant["tokens"],
            "remaining_attempts": request_headroom,
            "confirmed_provider_tokens": confirmed,
            "conservative_accounted_tokens": accounted,
            "unresolved_token_exposure": unsettled_tokens,
            "provider_capacity": plan["capacity"]["provider_capacity"],
            "provider_quota_freshness": plan["capacity"]["provider_quota_freshness"],
        },
        "baseline_assumptions": assumptions,
        "results": results,
        "interpretation": (
            "All three methods admit this single observed workload. "
            f"BERTH reserves {bound} tokens against {observed_tokens} observed, "
            f"a {bound - observed_tokens}-token conservative overestimate on this trace. "
            "This one trace is not a performance or reliability estimate; prior unknown provider exposure remains unmeasured."
        ),
    }
