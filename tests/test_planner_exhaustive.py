"""Small seeded problems checked against an independent brute-force oracle.

The oracle does not call BERTH's verifier or reuse its constraint expressions.
All data is synthetic and this test makes no provider calls.
"""
import itertools
import random
import unittest

from berth.planner import Job, Problem, Window, plan, verify


def brute_force(problem):
    choices = []
    for job in problem.jobs:
        starts = range(job.release, job.deadline - job.duration + 1) if job.eligible else ()
        choices.append([None, *starts])
    best = None
    for candidate in itertools.product(*choices):
        valid = True
        for slot in range(problem.horizon):
            active = sum(start is not None and start <= slot < start + job.duration
                         for job, start in zip(problem.jobs, candidate))
            if active > problem.concurrency:
                valid = False
                break
        for window in problem.windows:
            spent = window.used
            for job, start in zip(problem.jobs, candidate):
                if start is not None and window.start <= start < window.end:
                    spent += job.resources.get(window.dimension, 0)
            if spent > window.cap:
                valid = False
                break
        if valid:
            score = sum(job.priority for job, start in zip(problem.jobs, candidate) if start is not None)
            best = score if best is None else max(best, score)
    return best


class ExhaustivePlannerTests(unittest.TestCase):
    def test_seeded_small_problems_match_independent_optimum(self):
        rng = random.Random(20261218)
        for case in range(100):
            horizon = 4
            jobs = []
            for i in range(4):
                release = rng.randrange(horizon)
                deadline = rng.randrange(release + 1, horizon + 1)
                jobs.append(Job(str(i), release, deadline, rng.randint(1, deadline - release),
                                {'requests': rng.randint(0, 2), 'tokens': rng.randint(0, 4)},
                                rng.randint(1, 4), rng.choice([True, True, False])))
            windows = []
            for dimension, ceiling in [('requests', 6), ('tokens', 10)]:
                for start, end in [(0, 4), (0, 2), (1, 3), (2, 4)]:
                    used = rng.randint(0, 2)
                    # Reserve a quarter of cases for already-overdrawn limits,
                    # while ensuring the rest admit at least the empty plan.
                    cap = rng.randint(0 if case < 25 else used, ceiling)
                    windows.append(Window(dimension, start, end, cap, used))
            problem = Problem(horizon, rng.randint(0, 2), tuple(jobs), windows)
            with self.subTest(case=case):
                optimum = brute_force(problem)
                result = plan(problem)
                if optimum is None:
                    self.assertEqual(result['solver_status'], 'INFEASIBLE')
                    self.assertIsNone(result['schedule'])
                else:
                    self.assertEqual(result['solver_status'], 'OPTIMAL')
                    self.assertEqual(result['objective'], optimum)
                    self.assertEqual(verify(problem, result['schedule']), [])
                    self.assertEqual(sum(j.priority for j in jobs if j.id in result['schedule']), optimum)
