from datetime import UTC, datetime, timedelta
from itertools import combinations
import unittest

from berth.planner import Job, Problem, plan, verify
from berth.quota_windows import PriorUsage, QuotaPolicy, compile_windows


class QuotaWindowTests(unittest.TestCase):
    def test_spring_and_fall_are_23_and_25_elapsed_hours(self):
        for epoch, boundary in (
            ("2026-03-08T00:00:00-05:00", 23),
            ("2026-11-01T00:00:00-04:00", 25),
        ):
            with self.subTest(epoch=epoch):
                windows = compile_windows(
                    epoch=epoch, slot_seconds=3600, horizon=27,
                    policies=(QuotaPolicy("requests", 2, "CALENDAR_DAY", "America/New_York"),),
                    prior_usage=(),
                )
                self.assertEqual([(w.start, w.end) for w in windows], [(0, boundary), (boundary, 27)])

    def test_calendar_midnight_and_monday_reset_accounted_usage(self):
        windows = compile_windows(
            epoch="2026-12-20T23:00:00+01:00", slot_seconds=3600, horizon=4,
            policies=(
                QuotaPolicy("day", 20, "CALENDAR_DAY", "Africa/Lagos"),
                QuotaPolicy("week", 30, "CALENDAR_WEEK", "Africa/Lagos"),
            ),
            prior_usage=(
                PriorUsage("day", "2026-12-19T23:00:00Z", 4),
                PriorUsage("day", "2026-12-19T22:59:59.999999Z", 10),
                PriorUsage("week", "2026-12-13T23:00:00Z", 7),
            ),
        )
        self.assertEqual([(w.dimension, w.start, w.end, w.used) for w in windows], [
            ("day", 0, 1, 4), ("day", 1, 4, 0), ("week", 0, 1, 7), ("week", 1, 4, 0),
        ])

    def test_month_boundary_clips_to_next_available_start(self):
        windows = compile_windows(
            epoch="2026-12-31T21:30:00Z", slot_seconds=3600, horizon=4,
            policies=(QuotaPolicy("requests", 20, "CALENDAR_MONTH", "Africa/Lagos"),),
            prior_usage=(PriorUsage("requests", "2026-11-30T23:00:00Z", 5),),
        )
        self.assertEqual([(w.start, w.end, w.used) for w in windows], [(0, 2, 5), (2, 4, 0)])

    def test_rolling_is_not_reset_at_midnight_and_honors_exclusive_lower_bound(self):
        windows = compile_windows(
            epoch="2026-12-18T23:30:00Z", slot_seconds=1800, horizon=4,
            policies=(QuotaPolicy("requests", 2, "ROLLING", rolling_seconds=3600),),
            prior_usage=(
                PriorUsage("requests", "2026-12-18T22:30:00Z", 5),
                PriorUsage("requests", "2026-12-18T23:00:01Z", 2),
            ),
        )
        self.assertEqual([(w.start, w.end, w.used) for w in windows],
                         [(0, 1, 2), (0, 2, 2), (1, 3, 0), (2, 4, 0)])
        problem = Problem(4, 1, (Job("a", 0, 4, 1, {"requests": 1}),), windows)
        result = plan(problem)
        self.assertTrue(result["verified"])
        self.assertGreaterEqual(result["schedule"]["a"], 2)
        self.assertTrue(verify(problem, {"a": 1}))

    def test_rolling_generated_windows_match_datetime_oracle_for_all_subsets(self):
        epoch = datetime(2026, 12, 18, 23, 58, tzinfo=UTC)
        past = (epoch - timedelta(seconds=121), epoch - timedelta(seconds=61))
        for duration in (1, 60, 61, 120, 121, 181):
            windows = compile_windows(
                epoch=epoch.isoformat(), slot_seconds=60, horizon=5,
                policies=(QuotaPolicy("requests", 2, "ROLLING", rolling_seconds=duration),),
                prior_usage=tuple(PriorUsage("requests", p.isoformat(), 1) for p in past),
            )
            times = [epoch + timedelta(minutes=i) for i in range(5)]
            for n in range(6):
                for chosen in combinations(range(5), n):
                    events = (*past, *(times[i] for i in chosen))
                    for w, t in zip(windows, times, strict=True):
                        actual = w.used + sum(w.start <= i < w.end for i in chosen)
                        expected = sum(t - timedelta(seconds=duration) < event <= t for event in events)
                        self.assertEqual(actual, expected, (duration, chosen, w))

    def test_invalid_offsets_future_usage_and_skipped_calendar_boundary_fail_closed(self):
        policy = QuotaPolicy("requests", 4, "ROLLING", rolling_seconds=60)
        args = dict(epoch="2026-12-18T20:00:00Z", slot_seconds=60, horizon=2,
                    policies=(policy,), prior_usage=())
        for changed in (
            {"epoch": "2026-12-18T20:00:00"},
            {"epoch": "2026-12-18T20:00:00-00:00"},
            {"prior_usage": (PriorUsage("requests", args["epoch"], 1),)},
            {"policies": (QuotaPolicy("requests", 4, "CALENDAR_DAY", "Invalid/Zone"),)},
            {"policies": (QuotaPolicy("requests", 4, "ROLLING", "UTC", 60),)},
            {"policies": (policy,) * 3, "horizon": 512},
            {"epoch": "2011-12-29T12:00:00-10:00", "policies": (
                QuotaPolicy("requests", 4, "CALENDAR_DAY", "Pacific/Apia"),)},
        ):
            with self.subTest(changed=changed), self.assertRaises(ValueError):
                compile_windows(**(args | changed))
