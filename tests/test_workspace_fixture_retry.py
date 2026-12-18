"""Regression coverage for the disposable local Worker/D1 harness."""
import subprocess
import unittest
from unittest.mock import call, patch

from scripts import test_local_workspace_isolation as fixture


class WorkspaceFixtureRetryTests(unittest.TestCase):
    command = ["wrangler", "d1", "execute", "berth-control", "--local"]
    prepare_busy = "dbErrorMessage(prepareResult, db) = database is locked: SQLITE_BUSY"

    @patch.object(fixture.time, "sleep")
    @patch.object(fixture, "run")
    def test_exact_prepare_busy_is_retried(self, run, sleep):
        run.side_effect = [RuntimeError(self.prepare_busy), None]
        fixture.run_fixture_sql(self.command)
        self.assertEqual(run.call_args_list, [call(self.command), call(self.command)])
        sleep.assert_called_once_with(0.2)

    @patch.object(fixture.time, "sleep")
    @patch.object(fixture, "run")
    def test_prepare_busy_retry_is_bounded(self, run, sleep):
        run.side_effect = RuntimeError(self.prepare_busy)
        with self.assertRaisesRegex(RuntimeError, "SQLITE_BUSY"):
            fixture.run_fixture_sql(self.command)
        self.assertEqual(run.call_count, 4)
        self.assertEqual(sleep.call_args_list, [call(0.2), call(0.4), call(0.8)])

    @patch.object(fixture.time, "sleep")
    @patch.object(fixture, "run")
    def test_uncertain_and_permanent_errors_are_not_retried(self, run, sleep):
        failures = (
            RuntimeError("dbErrorMessage(stepResult, db) = database is locked: SQLITE_BUSY"),
            RuntimeError("UNIQUE constraint failed: workspace_cortensor_credentials.credential_fingerprint"),
            subprocess.TimeoutExpired(self.command, 120),
        )
        for failure in failures:
            with self.subTest(failure=failure):
                run.reset_mock()
                run.side_effect = failure
                with self.assertRaises(type(failure)) as caught:
                    fixture.run_fixture_sql(self.command)
                self.assertIs(caught.exception, failure)
                run.assert_called_once_with(self.command)
        sleep.assert_not_called()
