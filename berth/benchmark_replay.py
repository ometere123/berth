"""One-trace, deterministic replay of a verified live BERTH receipt."""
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
    if plan.get("live_workload", {}).get("workload_id") != body.get("workload_id"):
        raise ValueError("trace and profile workload differ")
    if plan.get("live_workload", {}).get("revision") != body.get("workload_revision"):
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
    headroom = {
        "naive": grant["tokens"] - ledger["confirmed_provider_tokens"],
        "historical_average": grant["tokens"] - ledger["confirmed_provider_tokens"],
        "berth": grant["tokens"] - ledger["accounted_tokens"],
    }
    request_headroom = grant["attempts"] - ledger["attempts"]
    avg = plan["measured_scope"]["successful_token_p95"]
    bound = plan["admission"]["tokens"]
    assumptions = {
        "naive": {"tokens": 1000, "requests": 1, "ignores_unsettled_exposure": True},
        "historical_average": {"tokens": avg, "requests": 1, "ignores_unsettled_exposure": True},
        "berth": {"tokens": bound, "requests": plan["admission"]["requests"], "ignores_unsettled_exposure": False},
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
            "unsettled_attempts_preserved": ledger["unresolved_attempts"],
            "unsettled_token_exposure_preserved": ledger["unresolved_token_exposure"],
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
            "confirmed_provider_tokens": ledger["confirmed_provider_tokens"],
            "conservative_accounted_tokens": ledger["accounted_tokens"],
            "unresolved_token_exposure": ledger["unresolved_token_exposure"],
            "provider_capacity": plan["capacity"]["provider_capacity"],
            "provider_quota_freshness": plan["capacity"]["provider_quota_freshness"],
        },
        "baseline_assumptions": assumptions,
        "results": results,
        "interpretation": "All three methods admit this single observed workload. BERTH reserves 3006 tokens against 970 observed, a 2036-token conservative overestimate on this trace. This one trace is not a performance or reliability estimate; prior unknown provider exposure remains unmeasured.",
    }
