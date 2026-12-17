"""Reproducible, entirely synthetic capacity comparison; never sends inference."""
from dataclasses import asdict, dataclass
from time import perf_counter
from .planner import Job, Problem, Window, plan, verify


@dataclass(frozen=True)
class Scenario:
    name: str
    cap_tokens: int
    unknown_hold: int
    request_cap: int
    concurrency: int
    deadlines: tuple[int, ...]
    actual_tokens: tuple[int, ...]
    actual_requests: tuple[int, ...]
    succeeds: tuple[bool, ...]
    actual_duration: tuple[int, ...]


SCENARIOS = (
    Scenario('neutral', 20_000, 0, 20, 3, (4, 4, 4), (1000, 1000, 1000), (1, 1, 1), (True, True, True), (1, 1, 1)),
    Scenario('quota_pressure', 6_000, 2_000, 10, 4, (4, 4, 4, 4), (1800, 1900, 2200, 1600), (1, 2, 1, 1), (True, True, True, True), (1, 1, 1, 1)),
    Scenario('latency_deadline', 10_000, 0, 10, 1, (2, 2), (1200, 1300), (1, 1), (True, True), (2, 2)),
    Scenario('provider_failure', 10_000, 0, 10, 2, (4, 4), (1800, 1700), (2, 1), (True, False), (2, 1)),
    Scenario('incomplete_telemetry', 4_000, 2_000, 10, 2, (4, 4), (900, 900), (1, 1), (True, True), (1, 1)),
)


def evaluate(scenario: Scenario, strategy: str) -> dict:
    if strategy not in ('naive', 'historical_average', 'berth'):
        raise ValueError('unknown strategy')
    per_job_tokens = {'naive': 1000, 'historical_average': 1500, 'berth': 2000}[strategy]
    per_job_requests = 2 if strategy == 'berth' else 1
    considered_hold = scenario.unknown_hold if strategy == 'berth' else 0
    jobs = tuple(Job(str(i), 0, deadline, 1, {'tokens': per_job_tokens, 'requests': per_job_requests}) for i, deadline in enumerate(scenario.deadlines))
    problem = Problem(4, scenario.concurrency, jobs,
                      (Window('tokens', 0, 4, scenario.cap_tokens, considered_hold),
                       Window('requests', 0, 4, scenario.request_cap)))
    start = perf_counter()
    result = plan(problem)
    planning_ms = round((perf_counter() - start) * 1000, 3)
    schedule = result['schedule'] or {}
    assert result['verified'] and not verify(problem, schedule)
    indices = [int(i) for i in schedule]
    used_tokens = sum(scenario.actual_tokens[i] for i in indices)
    used_requests = sum(scenario.actual_requests[i] for i in indices)
    actual_with_hold = scenario.unknown_hold + used_tokens
    # A false rejection is a rejected job that would fit if substituted for one
    # admitted job under the realized tokens; this is a local, not global, test.
    false_rejections = sum(
        scenario.unknown_hold + used_tokens + scenario.actual_tokens[i] <= scenario.cap_tokens
        and used_requests + scenario.actual_requests[i] <= scenario.request_cap
        and len(indices) < scenario.concurrency
        for i in range(len(jobs)) if i not in indices
    )
    return {
        'strategy': strategy, 'source': 'SYNTHETIC', 'requested': len(jobs),
        'admitted': len(indices), 'successful': sum(scenario.succeeds[i] for i in indices),
        'deadline_misses': sum(schedule[str(i)] + scenario.actual_duration[i] > scenario.deadlines[i] for i in indices),
        'capacity_violations': int(actual_with_hold > scenario.cap_tokens) + int(used_requests > scenario.request_cap),
        'false_rejections_local': false_rejections,
        'actual_tokens': used_tokens, 'actual_requests': used_requests,
        'request_amplification': round(used_requests / len(indices), 3) if indices else None,
        'predicted_tokens': len(indices) * per_job_tokens,
        'prediction_error_tokens': used_tokens - len(indices) * per_job_tokens,
        'unknown_outcomes': 0, 'unknown_hold_tokens': scenario.unknown_hold,
        'planning_ms': planning_ms, 'remaining_tokens_conservative': scenario.cap_tokens - actual_with_hold,
        'schedule': schedule, 'independently_verified': True,
    }


def report() -> dict:
    return {'protocol': 'docs/benchmark-protocol-2026-12-16.md', 'seed': 20261216,
            'source': 'SYNTHETIC', 'scenarios': [
                {'input': asdict(s), 'results': [evaluate(s, method) for method in ('naive', 'historical_average', 'berth')]}
                for s in SCENARIOS]}
