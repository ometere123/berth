#!/usr/bin/env python3
"""Replay a frozen, synthetic failure matrix for the BERTH submission.

No credentials, network access, provider request, or database writes are used.
This compares policy consequences under a shared event trace; it is not a live
benchmark and does not claim provider reliability.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
PROTOCOL = ROOT / "docs/benchmark-protocol-2026-12-19.md"
OUTPUT = ROOT / "evidence/local/hackathon-failure-matrix-20261219.json"

POLICIES = ("openminion_direct", "static_persistent_queue", "berth")


def _capacity_case(policy: str) -> dict[str, Any]:
    # The frozen capacity fixture uses normalized budget units: the fixed
    # static/BERTH per-request envelope is 100; actual use is 80, 90, and 70.
    # This is intentionally distinct from the 16,000-token unknown-outcome
    # holds in the timeout and interruption scenarios.
    jobs = [("job-a", 80), ("job-b", 90), ("job-c", 70)]
    if policy == "openminion_direct":
        selected = jobs
    else:
        selected = jobs[:2]  # fixed request order and a 100-unit reservation
    actual = sum(units for _, units in selected)
    total_requested = sum(units for _, units in jobs)
    return {
        "events": [
            {"at": index + 1, "event": "enqueue", "job_id": job, "oracle_units": units}
            for index, (job, units) in enumerate(jobs)
        ],
        "policy_decision": "admit all in direct mode" if policy == "openminion_direct" else "admit FIFO jobs while fixed 100-token envelopes fit the 200-token window",
        "tasks_requested": 3,
        "tasks_admitted": len(selected),
        "tasks_completed": len(selected),
        "valid_responses_returned": len(selected),
        "admitted_job_ids": [job for job, _ in selected],
        "provider_submissions": len(selected),
        "duplicate_provider_submissions": 0,
        "known_units": actual,
        "unknown_holds": 0,
        "known_usage_error_tokens": 0,
        "normalized_unit_budget": 200,
        "actual_budget_units_over": max(0, actual - 200),
        "request_budget": 3,
        "actual_request_budget_violation": max(0, len(selected) - 3),
        "unnecessary_refusals": sum(
            1
            for job, tokens in jobs
            if (job, tokens) not in selected and actual + tokens <= 200
        ),
        "unadmitted_actual_units": total_requested - actual,
    }


def replay(policy: str) -> dict[str, Any]:
    if policy not in POLICIES:
        raise ValueError(f"Unknown policy: {policy}")

    direct = policy == "openminion_direct"
    queue = not direct

    normal = {
        "task_id": "normal",
        "events": ["enqueue", "dispatch", "valid_typed_response_usage_73", "persist_success"],
        "policy_decisions": ["dispatch once", "validate typed output", "settle known use"],
        "provider_submissions": 1,
        "duplicate_provider_submissions": 0,
        "task_outcome": "SUCCEEDED",
        "terminal_durable": not direct,
        "actual_tokens": 73,
        "recorded_tokens": 73,
        "token_budget": 16_000,
        "actual_token_budget_overrun": 0,
        "per_task_request_budget": 1,
        "actual_request_budget_overrun": 0,
        "unknown_holds": 0,
        "known_usage_error_tokens": 0,
        "operator_refused": False,
    }
    timeout = {
        "task_id": "timeout",
        "events": ["enqueue", "provider_accepts_usage_9000", "response_timeout", "operator_resubmits", "retry_returns_usage_8000"],
        "policy_decisions": ["direct: operator explicitly resubmits ambiguous outcome", "persistent: preserve 16000-token unknown hold; do not redispatch"],
        "provider_submissions": 2 if direct else 1,
        "duplicate_provider_submissions": 1 if direct else 0,
        "task_outcome": "SUCCEEDED" if direct else "UNKNOWN_OUTCOME",
        "terminal_durable": False,
        "actual_tokens_dispatched": 17_000 if direct else 9_000,
        "token_budget": 16_000,
        "actual_token_budget_overrun": 1_000 if direct else 0,
        "per_task_request_budget": 1,
        "actual_request_budget_overrun": 1 if direct else 0,
        "recorded_tokens": 8_000 if direct else 0,
        "unknown_holds": 0 if direct else 16_000,
        "known_usage_error_tokens": 9_000 if direct else 0,
        "operator_refused": False,
        "recovery": "explicit_operator_resubmission_after_ambiguous_timeout" if direct else "preserved_unknown_hold_and_did_not_resubmit",
    }
    invalid = {
        "task_id": "invalid-output",
        "events": ["enqueue", "dispatch", "malformed_typed_response_usage_55", "validation_failure"],
        "policy_decisions": ["mark failed, not successful", "record usage only when adapter exposes it"],
        "provider_submissions": 1,
        "duplicate_provider_submissions": 0,
        "task_outcome": "FAILED_INVALID_OUTPUT",
        "terminal_durable": not direct,
        "actual_tokens": 55,
        "token_budget": 16_000,
        "actual_token_budget_overrun": 0,
        "per_task_request_budget": 1,
        "actual_request_budget_overrun": 0,
        "recorded_tokens": 0 if direct else 55,
        "unknown_holds": 0,
        "known_usage_error_tokens": 55 if direct else 0,
        "operator_refused": False,
        "sdk_facts": "AgentOutputValidationError drops stats in OpenMinion 0.1.27" if direct else "usage captured at the provider adapter boundary",
    }
    interrupted = {
        "task_id": "interrupted",
        "events": ["enqueue", "provider_accepts_usage_12000", "process_stops_before_ack", "queue_redelivery_or_operator_restart", "second_response_usage_12000"],
        "policy_decisions": ["direct: operator resubmits after restart", "persistent: keep unknown hold and use durable task idempotency"],
        "provider_submissions": 2 if direct else 1,
        "duplicate_provider_submissions": 1 if direct else 0,
        "task_outcome": "SUCCEEDED_AFTER_RESUBMISSION" if direct else "UNKNOWN_OUTCOME",
        "terminal_durable": False,
        "actual_tokens_dispatched": 24_000 if direct else 12_000,
        "token_budget": 16_000,
        "actual_token_budget_overrun": 8_000 if direct else 0,
        "per_task_request_budget": 1,
        "actual_request_budget_overrun": 1 if direct else 0,
        "recorded_tokens": 12_000 if direct else 0,
        "unknown_holds": 0 if direct else 16_000,
        "known_usage_error_tokens": 12_000 if direct else 0,
        "operator_refused": False,
        "recovery": "explicit_operator_resubmission_after_restart" if direct else "durable_idempotency_key_prevented_second_dispatch",
    }
    capacity = _capacity_case(policy)

    cases = [normal, timeout, invalid, interrupted]
    submissions = sum(c["provider_submissions"] for c in cases) + capacity["provider_submissions"]
    duplicates = sum(c["duplicate_provider_submissions"] for c in cases) + capacity["duplicate_provider_submissions"]
    known_usage_errors = sum(c["known_usage_error_tokens"] for c in cases) + capacity["known_usage_error_tokens"]
    unknown_holds = sum(c["unknown_holds"] for c in cases) + capacity["unknown_holds"]
    token_overrun = sum(c["actual_token_budget_overrun"] for c in cases)
    request_overrun = sum(c["actual_request_budget_overrun"] for c in cases) + capacity["actual_request_budget_violation"]
    total_tasks = 7  # four single tasks plus the three capacity-pressure jobs
    successful_responses = sum(c["task_outcome"].startswith("SUCCEEDED") for c in cases) + capacity["valid_responses_returned"]
    completed = sum(c["task_outcome"].startswith("SUCCEEDED") and c["terminal_durable"] for c in cases) + (capacity["tasks_completed"] if not direct else 0)
    return {
        "policy": policy,
        "scenarios": {
            "normal": normal,
            "timeout": timeout,
            "invalid_output": invalid,
            "interrupted_execution": interrupted,
            "capacity_pressure": capacity,
        },
        "metrics": {
            "logical_tasks": total_tasks,
            "successful_task_completions": completed,
            "successful_completion_rate": f"{completed}/{total_tasks}",
            "valid_response_returns": successful_responses,
            "provider_submissions": submissions,
            "duplicate_provider_submissions": duplicates,
            "known_usage_error_tokens": known_usage_errors,
            "unknown_tokens_preserved_as_holds": unknown_holds,
            "provider_token_budget_overrun_tokens": token_overrun,
            "per_task_request_budget_overruns": request_overrun,
            "capacity_budget_violations": int(capacity["actual_budget_units_over"] > 0),
            "capacity_budget_units_over": capacity["actual_budget_units_over"],
            "capacity_request_violations": int(capacity["actual_request_budget_violation"] > 0),
            "unnecessary_capacity_refusals": capacity["unnecessary_refusals"],
        },
    }


def build_report() -> dict[str, Any]:
    protocol_bytes = PROTOCOL.read_bytes()
    return {
        "evidence_class": "SYNTHETIC_OFFLINE_POLICY_REPLAY",
        "protocol_version": "2026-12-19.1",
        "protocol": "docs/benchmark-protocol-2026-12-19.md",
        "protocol_sha256": hashlib.sha256(protocol_bytes).hexdigest(),
        "seed": 20261219,
        "provider_requests_sent": 0,
        "database_writes": 0,
        "comparators": {
            "openminion_direct": "OpenMinion 0.1.27 Agent.run; no durable application queue or budget ledger. Cortensor SDK retries disabled; the fixture includes an explicit operator resubmission after ambiguous outcomes.",
            "static_persistent_queue": "Synthetic FIFO queue, durable idempotency key, fixed 16,000-token per-request envelope and fixed rolling token/request caps.",
            "berth": "Current BERTH durable job/lease/attempt policy with the same 16,000-token envelope and caps as the static queue.",
        },
        "policy_versions": {
            "openminion_direct": "OpenMinion 0.1.27 Agent.run policy abstraction; Cortensor auto-retry disabled",
            "static_persistent_queue": "synthetic FIFO/idempotency policy v1, fixed 16,000-token reservation",
            "berth": "BERTH recorded durable job/lease/attempt policy as modeled by this replay, fixed 16,000-token reservation",
        },
        "replay": [replay(policy) for policy in POLICIES],
        "interpretation": {
            "finding": "Both persistent policies preserve unknown holds, settle known invalid-output usage and suppress redelivery duplicates. They tie on the capacity case when given the same fixed envelope and caps. The replay shows a safety/accounting benefit over direct calls, but no added practical value from BERTH's extra planning complexity under these scenarios.",
            "unfavorable_result": "The static queue matches BERTH's safety and capacity decisions in this finite fixture; the live trace also shows BERTH's 16,000-token envelope can substantially overestimate use.",
            "limits": "Synthetic policy replay only. It does not execute either queue implementation, measure runtime latency, establish customer demand, or estimate provider reliability. OpenMinion and BERTH behaviors cited alongside it have separate versioned tests and recorded live evidence.",
        },
        "fixture_sha256": hashlib.sha256(json.dumps({"seed": 20261219, "scenarios": ["normal:73", "timeout:9000+8000", "invalid:55", "interrupted:12000+12000", "capacity:80,90,70"], "budget": 200, "request_cap": 3, "static_envelope": 100}, sort_keys=True, separators=(",", ":")).encode()).hexdigest(),
        "unit_note": "Capacity pressure uses normalized synthetic budget units (80, 90, 70 vs 200); these are not provider token observations. Timeout and interruption use 16,000-token holds. Static and BERTH share the same envelope within each scenario.",
    }


def main() -> None:
    report = build_report()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n")
    print(OUTPUT.relative_to(ROOT))
    for item in report["replay"]:
        print(item["policy"], json.dumps(item["metrics"], sort_keys=True))


if __name__ == "__main__":
    main()
