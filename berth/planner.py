"""Finite-horizon conservative planner. This module never dispatches inference.

All resources are integer envelopes charged at start; the caller must supply
proven/declared eligibility, per-window caps, and each job's upper bounds.
"""
from dataclasses import dataclass
from hashlib import sha256
import json
from typing import Mapping

from ortools.sat.python import cp_model

@dataclass(frozen=True)
class Job:
    id: str
    release: int
    deadline: int
    duration: int
    resources: Mapping[str, int]
    priority: int = 1
    eligible: bool = True

@dataclass(frozen=True)
class Window:
    dimension: str
    start: int
    end: int
    cap: int
    used: int = 0

@dataclass(frozen=True)
class Problem:
    horizon: int
    concurrency: int
    jobs: tuple[Job, ...]
    windows: tuple[Window, ...]


def validate(problem):
    # CP-SAT uses signed 64-bit coefficients. Keep separate policy ceilings so a
    # real 2,000,000-token weekly window is representable without allowing
    # arbitrary solver coefficients or an overflowing aggregate expression.
    def natural(n, ceiling): return type(n) is int and 0 <= n <= ceiling
    def resource_limit(dimension):
        name = dimension.lower()
        if 'token' in name: return 10_000_000
        if 'request' in name: return 1_000_000
        return 10_000_000
    if not natural(problem.horizon, 512) or not problem.horizon or not natural(problem.concurrency, 100):
        raise ValueError('invalid horizon or concurrency')
    if len(problem.jobs) > 100 or len(problem.windows) > 1000:
        raise ValueError('problem exceeds bounded solver size')
    ids = set()
    for j in problem.jobs:
        if not isinstance(j.id, str) or not j.id or j.id in ids:
            raise ValueError('job ids must be distinct nonempty strings')
        ids.add(j.id)
        if not all(natural(n, 512) for n in (j.release, j.deadline, j.duration)) or not natural(j.priority, 1_000_000_000) or not j.duration or not j.priority or j.deadline > problem.horizon or j.release > j.deadline:
            raise ValueError('invalid job window or priority')
        if type(j.eligible) is not bool or not j.resources or any(not isinstance(k,str) or not k or not natural(v, resource_limit(k)) for k,v in j.resources.items()):
            raise ValueError('invalid eligibility or resource envelope')
    for w in problem.windows:
        if not isinstance(w.dimension,str) or not w.dimension or not natural(w.start,512) or not natural(w.end,512) or not natural(w.cap,resource_limit(w.dimension)) or not natural(w.used,resource_limit(w.dimension)) or not w.start < w.end <= problem.horizon:
            raise ValueError('invalid resource window')
        # Bound the full linear expression, including already-used capacity.
        if w.used + sum(j.resources.get(w.dimension, 0) for j in problem.jobs) >= 2**63:
            raise ValueError('resource expression exceeds solver integer range')
    if sum(j.priority for j in problem.jobs) >= 2**63:
        raise ValueError('objective exceeds solver integer range')
    # A missing hard limit is not an unlimited limit.
    required = {d for j in problem.jobs for d in j.resources}
    if any(not any(w.dimension == d and w.start <= t < w.end for w in problem.windows) for d in required for t in range(problem.horizon)):
        raise ValueError('unknown resource limit in planning horizon')


def verify(problem, schedule):
    """Recompute every modeled hard constraint without consulting CP-SAT."""
    validate(problem)
    jobs = {j.id:j for j in problem.jobs}
    errors=[]
    if not isinstance(schedule, dict): return ['schedule must be an object']
    for key, start in schedule.items():
        j=jobs.get(key)
        if j is None or type(start) is not int:
            errors.append('unknown job or invalid start'); continue
        if not j.eligible or start < j.release or start+j.duration > j.deadline:
            errors.append(f'{key}: eligibility or deadline')
    for t in range(problem.horizon):
        count=sum(1 for k,s in schedule.items() if k in jobs and type(s) is int and s <= t < s+jobs[k].duration)
        if count > problem.concurrency: errors.append(f'concurrency at {t}')
    for w in problem.windows:
        total=w.used+sum(jobs[k].resources.get(w.dimension,0) for k,s in schedule.items() if k in jobs and type(s) is int and w.start <= s < w.end)
        if total > w.cap: errors.append(f'{w.dimension} limit [{w.start},{w.end})')
    return errors


def plan(problem, time_limit=5.0):
    validate(problem)
    model=cp_model.CpModel(); choices={}
    for j in problem.jobs:
        for t in range(j.release, j.deadline-j.duration+1):
            if j.eligible: choices[j.id,t]=model.NewBoolVar(f'{j.id}@{t}')
        model.Add(sum(v for (key,_),v in choices.items() if key==j.id) <= 1)
    for t in range(problem.horizon):
        model.Add(sum(v for (key,s),v in choices.items() if s <= t < s+next(j.duration for j in problem.jobs if j.id==key)) <= problem.concurrency)
    jobs={j.id:j for j in problem.jobs}
    for w in problem.windows:
        model.Add(w.used+sum(jobs[key].resources.get(w.dimension,0)*v for (key,s),v in choices.items() if w.start <= s < w.end) <= w.cap)
    model.Maximize(sum(jobs[key].priority*v for (key,_),v in choices.items()))
    solver=cp_model.CpSolver(); solver.parameters.num_search_workers=1; solver.parameters.random_seed=0; solver.parameters.max_time_in_seconds=time_limit
    status=solver.Solve(model); status_name=solver.StatusName(status)
    result={'solver_status':status_name, 'schedule':None, 'verified':False, 'scope':'Finite modeled horizon; envelopes charged at start. No reservation or execution.'}
    if status in (cp_model.OPTIMAL,cp_model.FEASIBLE):
        schedule={key:t for (key,t),v in choices.items() if solver.Value(v)}
        errors=verify(problem,schedule)
        if errors: raise RuntimeError('independent verification failed: '+str(errors))
        result.update(schedule=schedule,verified=True,objective=int(solver.ObjectiveValue()),objective_bound=solver.BestObjectiveBound(),decisions={j.id: ('ADMIT' if j.id in schedule else ('BLOCKED_POLICY' if not j.eligible else 'NOT_SELECTED')) for j in problem.jobs})
    return result
