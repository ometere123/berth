"""Bounded what-if analysis for one quota dimension. Never dispatches work."""
from dataclasses import replace
import math
import time

from .planner import Problem, plan, validate, verify


def minimum_cap_increase(
    problem: Problem, dimension: str, required_jobs: tuple[str, ...],
    maximum_increase: int, *, time_limit: float = 5.0,
) -> dict:
    """Find or bound the uniform increase across named-dimension windows.

    Only the requested jobs are considered. Every other constraint stays
    fixed. A verified feasible schedule witnesses an upper bound. Reducing
    the search range from below needs a solver-proven negative, not merely
    an incumbent that omitted some jobs.
    """
    validate(problem)
    if not isinstance(dimension, str) or not any(w.dimension == dimension for w in problem.windows):
        raise ValueError("the named quota dimension must exist")
    if type(maximum_increase) is not int or not 0 <= maximum_increase <= 10_000_000:
        raise ValueError("maximum increase is outside the bounded planner range")
    if (type(time_limit) not in (int, float) or not math.isfinite(time_limit)
            or not 0 < time_limit <= 15):
        raise ValueError("invalid counterfactual time limit")
    if not required_jobs or any(not isinstance(job_id, str) for job_id in required_jobs):
        raise ValueError("required jobs must be nonempty string identifiers")
    job_ids = set(required_jobs)
    job_by_id = {j.id: j for j in problem.jobs}
    if len(job_ids) != len(required_jobs) or not job_ids <= job_by_id.keys():
        raise ValueError("required jobs must be distinct and exist in the planning input")

    fixed = replace(problem, jobs=tuple(j for j in problem.jobs if j.id in job_ids))

    def relaxed(delta):
        return replace(fixed, windows=tuple(
            replace(w, cap=w.cap + delta) if w.dimension == dimension else w
            for w in fixed.windows
        ))

    validate(relaxed(maximum_increase))
    deadline = time.monotonic() + time_limit
    low = 0
    upper = None
    witness = None
    checks = 0

    def oracle(delta):
        nonlocal checks
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            return None, None
        candidate = relaxed(delta)
        checks += 1
        solved = plan(candidate, time_limit=remaining)
        schedule = solved.get("schedule")
        if isinstance(schedule, dict) and set(schedule) == job_ids:
            if solved.get("verified") is not True or verify(candidate, schedule):
                raise RuntimeError("counterfactual witness failed independent verification")
            return True, schedule
        if solved.get("solver_status") in ("OPTIMAL", "INFEASIBLE"):
            # Every eligible job has strictly positive priority. An optimal
            # schedule missing one cannot match the all-jobs objective.
            return False, None
        return None, None

    feasible, schedule = oracle(0)
    if feasible is True:
        upper, witness = 0, schedule
    elif feasible is False:
        low = 1

    if upper is None and low <= maximum_increase and maximum_increase > 0:
        feasible, schedule = oracle(maximum_increase)
        if feasible is True:
            upper, witness = maximum_increase, schedule
        elif feasible is False:
            low = maximum_increase + 1

    while upper is not None and low < upper:
        midpoint = (low + upper) // 2
        feasible, schedule = oracle(midpoint)
        if feasible is True:
            upper, witness = midpoint, schedule
        elif feasible is False:
            low = midpoint + 1
        else:
            break

    if upper is not None and low == upper:
        status = "PROVEN_MINIMUM"
    elif low > maximum_increase:
        status = "NO_SOLUTION_WITHIN_BOUND"
    elif upper is not None:
        status = "FEASIBLE_UPPER_BOUND"
    else:
        status = "UNKNOWN"
    return {
        "status": status,
        "dimension": dimension,
        "required_jobs": list(required_jobs),
        "search_ceiling": maximum_increase,
        "lower_bound": low,
        "upper_bound": upper,
        "schedule": witness,
        "independently_verified_feasible": witness is not None,
        "solver_checks": checks,
        "scope": "Uniform hypothetical cap increase only; no provider reservation or execution.",
    }
