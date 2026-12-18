import os
import sys
import threading
import unittest
from unittest.mock import patch
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fastapi.testclient import TestClient
from berth_runner.main import LeaseHeartbeat, app


class RunnerApiTests(unittest.TestCase):
    def setUp(self):
        self.previous = os.environ.get('BERTH_RUNNER_TOKEN')
        self.previous_credential_scope = os.environ.get('RUNNER_CREDENTIAL_SCOPE')
        os.environ['BERTH_RUNNER_TOKEN'] = 'fixture-runner-token'
        os.environ['RUNNER_CREDENTIAL_SCOPE'] = 'disabled'
        self.client = TestClient(app)

    def tearDown(self):
        if self.previous is None: os.environ.pop('BERTH_RUNNER_TOKEN', None)
        else: os.environ['BERTH_RUNNER_TOKEN'] = self.previous
        if self.previous_credential_scope is None: os.environ.pop('RUNNER_CREDENTIAL_SCOPE', None)
        else: os.environ['RUNNER_CREDENTIAL_SCOPE'] = self.previous_credential_scope

    def test_public_health_contains_no_provider_credentials(self):
        result = self.client.get('/healthz')
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()['sdk'], '0.1.27')
        self.assertEqual(result.json()['execution_policy'], {
            'provider_request_timeout_seconds': 240,
            'sdk_completion_timeout_seconds': 240,
            'provider_attempts_per_workload': 1,
            'max_output_tokens': 768,
            'llmctl_max_retries': 0,
            'known_failure_retries': 0,
            'provider_fallback_enabled': False,
            'eligible_models': ['oss-20b', 'qwen'],
            'workspace_credential_scope': False,
        })
        self.assertNotIn('api_key', result.text.lower())

    def test_public_health_reports_only_a_valid_render_source_revision(self):
        revision = 'a' * 40
        with patch.dict(os.environ, {'RENDER_GIT_COMMIT': revision}):
            valid = self.client.get('/healthz')
        self.assertEqual(valid.status_code, 200)
        self.assertEqual(valid.json()['source_revision'], revision)
        with patch.dict(os.environ, {'RENDER_GIT_COMMIT': 'private-value-not-a-commit'}):
            invalid = self.client.get('/healthz')
        self.assertEqual(invalid.status_code, 200)
        self.assertIsNone(invalid.json()['source_revision'])

    def test_execution_and_planning_require_runner_token(self):
        denied = self.client.post('/internal/plan', json={'horizon': 4, 'concurrency': 1, 'jobs': [], 'windows': []})
        self.assertEqual(denied.status_code, 401)
        allowed = self.client.post('/internal/plan', headers={'Authorization': 'Bearer fixture-runner-token'}, json={
            'horizon': 4, 'concurrency': 1,
            'jobs': [{'id': 'a', 'release': 0, 'deadline': 4, 'duration': 2, 'resources': {'tokens': 100}, 'priority': 1, 'eligible': True}],
            'windows': [{'dimension': 'tokens', 'start': 0, 'end': 4, 'cap': 200, 'used': 0}],
        })
        self.assertEqual(allowed.status_code, 200, allowed.text)
        self.assertTrue(allowed.json()['verified'])

    def test_declared_quota_windows_are_applied_and_invalid_times_rejected(self):
        headers = {'Authorization': 'Bearer fixture-runner-token'}
        body = {
            'horizon': 4, 'concurrency': 1,
            'jobs': [{'id': 'a', 'release': 0, 'deadline': 4, 'duration': 1, 'resources': {'requests': 1}}],
            'windows': [{'dimension': 'requests', 'start': 0, 'end': 4, 'cap': 5}],
            'quota_timeline': {
                'epoch': '2026-12-18T23:30:00Z', 'slot_seconds': 1800,
                'policies': [{'dimension': 'requests', 'cap': 1, 'basis': 'ROLLING', 'rolling_seconds': 3600}],
                'prior_usage': [{'dimension': 'requests', 'timestamp': '2026-12-18T23:00:01Z', 'amount': 1}],
            },
        }
        allowed = self.client.post('/internal/plan', headers=headers, json=body)
        self.assertEqual(allowed.status_code, 200, allowed.text)
        decision = allowed.json()
        self.assertEqual(decision['quota_window_basis'], 'CALLER_DECLARED_NOT_PROVIDER_TELEMETRY')
        self.assertTrue(decision['verified'])
        self.assertGreaterEqual(decision['schedule']['a'], 2)
        self.assertEqual(len(decision['quota_windows']), 5)
        body['quota_timeline']['epoch'] = '2026-12-18T23:30:00'
        self.assertEqual(self.client.post('/internal/plan', headers=headers, json=body).status_code, 422)

    def test_owner_provider_key_match_endpoint_is_internal_and_never_echoes_key(self):
        owner_key = 'owner-fixture-provider-key-0123456789'
        self.client.cookies.clear()
        with patch.dict(os.environ, {'CORTENSOR_API_KEY': owner_key}):
            body = {'api_key': owner_key}
            denied = self.client.post('/internal/provider-credential-match', json=body)
            self.assertEqual(denied.status_code, 401)
            headers = {'Authorization': 'Bearer fixture-runner-token'}
            response = self.client.post('/internal/provider-credential-match', headers=headers, json=body)
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(response.json(), {'matches_owner_credential': True})
            self.assertNotIn(owner_key, response.text)
            other_key = 'workspace-fixture-provider-key-012345'
            other = self.client.post('/internal/provider-credential-match', headers=headers, json={'api_key': other_key})
            self.assertEqual(other.status_code, 200, other.text)
            self.assertEqual(other.json(), {'matches_owner_credential': False})
            self.assertNotIn(other_key, other.text)

    def test_simulation_is_authenticated_and_seeded(self):
        body = {'arrivals': [0, 1], 'servers': 1, 'duration': 2, 'deadline': 5, 'seed': 42, 'failure_probability': 0.0, 'retry_limit': 0, 'outage': []}
        self.assertEqual(self.client.post('/internal/simulate', json=body).status_code, 401)
        headers = {'Authorization': 'Bearer fixture-runner-token'}
        first = self.client.post('/internal/simulate', headers=headers, json=body)
        second = self.client.post('/internal/simulate', headers=headers, json=body)
        self.assertEqual(first.status_code, 200, first.text)
        self.assertEqual(first.json(), second.json())
        self.assertEqual(first.json()['mode'], 'SIMULATION')

    def test_execution_schema_rejects_missing_reservation_context(self):
        response = self.client.post('/internal/execute', headers={'Authorization': 'Bearer fixture-runner-token'}, json={
            'workload_id': 'workload', 'question': 'Explain the retry policy', 'model': 'oss-20b'
        })
        self.assertEqual(response.status_code, 422)

    def test_execution_failure_logs_and_response_exclude_private_canaries(self):
        private_canaries = (
            'CT_PROVIDER_KEY_CANARY_4e59d5f1',
            'PRIVATE_JOB_PROMPT_CANARY_9c230d45',
            'PRIVATE_MODEL_OUTPUT_CANARY_0bb1b0ed',
        )
        body = {
            'job_id': 'job-fixture', 'workload_id': 'workload-fixture',
            'adapter_id': 'docs-assistance', 'question': 'Explain the safe retry boundary',
            'model': 'oss-20b', 'workload_intent': 'Summarize bounded retry policy',
            'acceptance_criteria': ['State the retry rule'],
        }
        exception_text = 'internal failure ' + ' '.join(private_canaries)
        with self.assertLogs('berth_runner.main', level='ERROR') as captured:
            with patch('berth_runner.main.run_workload', side_effect=RuntimeError(exception_text)):
                response = self.client.post('/internal/execute', headers={'Authorization': 'Bearer fixture-runner-token'}, json=body)
        self.assertEqual(response.status_code, 502)
        detail = response.json()['detail']
        self.assertEqual(detail['code'], 'UNEXPECTED_INTERNAL_EXCEPTION')
        self.assertEqual(detail['stage'], 'runner_entry')
        self.assertEqual(detail['diagnostics']['exception_type'], 'RuntimeError')
        self.assertGreater(detail['diagnostics']['exception_message_bytes'], 0)
        for canary in private_canaries:
            self.assertNotIn(canary, response.text)
            self.assertNotIn(canary, '\n'.join(captured.output))

    def test_fenced_execution_starts_and_stops_lease_heartbeat(self):
        created = []
        class FakeHeartbeat:
            def __init__(self, *args):
                self.args = args
                self.lease_lost_event = threading.Event()
                self.started = False
                self.stopped = False
                created.append(self)
            def start(self): self.started = True; return True
            def stop(self): self.stopped = True

        body = {
            'job_id': 'job-heartbeat', 'workload_id': 'workload-heartbeat',
            'adapter_id': 'docs-assistance', 'question': 'Explain bounded lease renewal',
            'model': 'oss-20b', 'workload_intent': 'Explain bounded lease renewal safely',
            'acceptance_criteria': ['State the bounded lease rule'], 'fencing_token': 11,
        }
        result = {'provider_attempts': [], 'tool_invocations': {'source_ids': []}, 'quality_checks': []}
        with patch.dict(os.environ, {'BERTH_CONTROL_URL': 'https://control.example', 'BERTH_RUNNER_TOKEN': 'fixture-runner-token'}):
            with patch('berth_runner.main.LeaseHeartbeat', FakeHeartbeat):
                with patch('berth_runner.main.run_workload', return_value=result) as execute:
                    response = self.client.post('/internal/execute', headers={'Authorization': 'Bearer fixture-runner-token'}, json=body)
        self.assertEqual(response.status_code, 200, response.text)
        heartbeat = created[0]
        self.assertTrue(heartbeat.started)
        self.assertTrue(heartbeat.stopped)
        self.assertEqual(heartbeat.args, ('job-heartbeat', 'owner', 11, 'https://control.example', 'fixture-runner-token'))
        self.assertIs(execute.call_args.kwargs['lease_lost_event'], heartbeat.lease_lost_event)

    def test_fenced_execution_fails_closed_if_heartbeat_authority_is_unavailable(self):
        body = {
            'job_id': 'job-heartbeat', 'workload_id': 'workload-heartbeat',
            'adapter_id': 'docs-assistance', 'question': 'Explain bounded lease renewal',
            'model': 'oss-20b', 'workload_intent': 'Explain bounded lease renewal safely',
            'acceptance_criteria': ['State the bounded lease rule'], 'fencing_token': 11,
        }
        with patch.dict(os.environ, {'BERTH_CONTROL_URL': '', 'BERTH_RUNNER_TOKEN': 'fixture-runner-token'}):
            with patch('berth_runner.main.run_workload') as execute:
                response = self.client.post('/internal/execute', headers={'Authorization': 'Bearer fixture-runner-token'}, json=body)
        self.assertEqual(response.status_code, 503)
        execute.assert_not_called()

    def test_lost_lease_prevents_runner_success_even_after_workload_returns(self):
        from berth_runner.agent import WorkloadExecutionFailure

        class LostHeartbeat:
            def __init__(self, *args):
                self.lease_lost_event = threading.Event()
            def start(self): self.lease_lost_event.set(); return True
            def stop(self): pass

        body = {
            'job_id': 'job-heartbeat', 'workload_id': 'workload-heartbeat',
            'adapter_id': 'docs-assistance', 'question': 'Explain bounded lease renewal',
            'model': 'oss-20b', 'workload_intent': 'Explain bounded lease renewal safely',
            'acceptance_criteria': ['State the bounded lease rule'], 'fencing_token': 11,
        }
        result = {
            'provider_attempts': [{'outcome': 'SUCCEEDED', 'actual_tokens': 123, 'http_status': 200}],
            'tool_invocations': {'source_ids': ['berth:planning:v1']},
            'quality_checks': [],
        }
        with patch.dict(os.environ, {'BERTH_CONTROL_URL': 'https://control.example', 'BERTH_RUNNER_TOKEN': 'fixture-runner-token'}):
            with patch('berth_runner.main.LeaseHeartbeat', LostHeartbeat):
                with patch('berth_runner.main.run_workload', return_value=result):
                    response = self.client.post('/internal/execute', headers={'Authorization': 'Bearer fixture-runner-token'}, json=body)
        self.assertEqual(response.status_code, 422)
        detail = response.json()['detail']
        self.assertEqual(detail['code'], 'JOB_LEASE_LOST')
        self.assertTrue(detail['provider_outcome_settled'])
        self.assertTrue(detail['provider_usage_settled'])
        self.assertEqual(detail['provider_attempts'][0]['actual_tokens'], 123)

    def test_immediate_lease_denial_prevents_workload_execution(self):
        class DeniedHeartbeat:
            def __init__(self, *args):
                self.lease_lost_event = threading.Event()
            def start(self):
                self.lease_lost_event.set()
                return False
            def stop(self): pass

        body = {
            'job_id': 'job-heartbeat', 'workload_id': 'workload-heartbeat',
            'adapter_id': 'docs-assistance', 'question': 'Explain bounded lease renewal',
            'model': 'oss-20b', 'workload_intent': 'Explain bounded lease renewal safely',
            'acceptance_criteria': ['State the bounded lease rule'], 'fencing_token': 11,
        }
        with patch.dict(os.environ, {'BERTH_CONTROL_URL': 'https://control.example', 'BERTH_RUNNER_TOKEN': 'fixture-runner-token'}):
            with patch('berth_runner.main.LeaseHeartbeat', DeniedHeartbeat):
                with patch('berth_runner.main.run_workload') as execute:
                    response = self.client.post('/internal/execute', headers={'Authorization': 'Bearer fixture-runner-token'}, json=body)
        self.assertEqual(response.status_code, 409)
        self.assertIn('execution was not started', response.text)
        execute.assert_not_called()

    def test_lease_heartbeat_posts_fenced_idempotent_request_and_stops_on_revocation(self):
        posted = threading.Event()
        call = {}
        class Response:
            status_code = 409
        class Client:
            def __init__(self, **kwargs): call['client'] = kwargs
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def post(self, url, *, headers, json):
                call.update(url=url, headers=headers, json=json)
                posted.set()
                return Response()
        with patch('berth_runner.main.httpx.Client', Client):
            heartbeat = LeaseHeartbeat('job-heartbeat', 'workspace-heartbeat', 11, 'https://control.example/', 'secret-runner-token', interval_seconds=0.01)
            started = heartbeat.start()
            self.assertTrue(posted.wait(1))
            self.assertTrue(heartbeat.lease_lost_event.wait(1))
            heartbeat.stop()
        self.assertFalse(started)
        self.assertFalse(heartbeat.thread.is_alive(), 'a denied initial renewal must not start the heartbeat loop')
        self.assertEqual(call['url'], 'https://control.example/internal/jobs/job-heartbeat/lease/renew')
        self.assertEqual(call['headers']['authorization'], 'Bearer secret-runner-token')
        self.assertRegex(call['headers']['idempotency-key'], r'^runner-lease:job-heartbeat:11:[0-9a-f-]{36}$')
        self.assertEqual(call['json'], {'workspace_id': 'workspace-heartbeat', 'fencing_token': 11})
        self.assertNotIn('secret-runner-token', str(call['json']))

    def test_settled_provider_response_with_rejected_application_output_is_not_unknown(self):
        from berth_runner.agent import WorkloadExecutionFailure

        failure = WorkloadExecutionFailure(
            'MODEL_OUTPUT_SCHEMA_INVALID', 'typed_output_validation',
            provider_attempts=[{
                'attempt_id': 'attempt-fixture', 'outcome': 'SUCCEEDED', 'http_status': 200,
                'actual_tokens': 67, 'provider_request_id': 'gw-fixture-123',
                'actual_model': 'oss-20b', 'provider_latency_ms': 21500,
            }],
            tool_invocations=['berth:planning:v1'],
            diagnostics={'output_bytes': 12, 'output_sha256': 'a' * 64},
        )
        body = {
            'job_id': 'job-fixture', 'workload_id': 'workload-fixture',
            'adapter_id': 'docs-assistance', 'question': 'Explain the safe retry boundary',
            'model': 'oss-20b', 'workload_intent': 'Summarize bounded retry policy',
            'acceptance_criteria': ['State the retry rule'],
        }
        with patch('berth_runner.main.run_workload', side_effect=failure):
            response = self.client.post('/internal/execute', headers={'Authorization': 'Bearer fixture-runner-token'}, json=body)
        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()['detail']['code'], 'MODEL_OUTPUT_SCHEMA_INVALID')
        self.assertTrue(response.json()['detail']['provider_outcome_settled'])
        self.assertTrue(response.json()['detail']['provider_usage_settled'])
        self.assertEqual(response.json()['detail']['provider_attempts'][0]['actual_tokens'], 67)
        self.assertNotIn('actual provider output', response.text)

    def test_unknown_provider_attempt_remains_server_error(self):
        from berth_runner.agent import WorkloadExecutionFailure

        failure = WorkloadExecutionFailure(
            'PROVIDER_OUTCOME_UNKNOWN', 'provider_completion',
            provider_attempts=[{'attempt_id': 'attempt-unknown', 'outcome': 'UNKNOWN', 'actual_tokens': None}],
            tool_invocations=['berth:planning:v1'],
        )
        body = {
            'job_id': 'job-fixture', 'workload_id': 'workload-fixture',
            'adapter_id': 'docs-assistance', 'question': 'Explain the safe retry boundary',
            'model': 'oss-20b', 'workload_intent': 'Summarize bounded retry policy',
            'acceptance_criteria': ['State the retry rule'],
        }
        with patch('berth_runner.main.run_workload', side_effect=failure):
            response = self.client.post('/internal/execute', headers={'Authorization': 'Bearer fixture-runner-token'}, json=body)
        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.json()['detail']['code'], 'PROVIDER_OUTCOME_UNKNOWN')

    def test_known_provider_failure_is_application_failed_but_usage_remains_unknown(self):
        from berth_runner.agent import WorkloadExecutionFailure

        failure = WorkloadExecutionFailure(
            'PROVIDER_REQUEST_FAILED', 'sdk_completion',
            provider_attempts=[{
                'attempt_id': 'known-failed-attempt', 'outcome': 'FAILED', 'http_status': 503,
                'actual_tokens': None, 'provider_latency_ms': 1200,
            }],
            tool_invocations=[],
            diagnostics={'validation_stage': 'sdk_completion'},
        )
        body = {
            'job_id': 'job-known-failed', 'workload_id': 'workload-fixture',
            'adapter_id': 'docs-assistance', 'question': 'Explain known failure accounting',
            'model': 'oss-20b', 'workload_intent': 'Explain settled provider failure',
            'acceptance_criteria': ['preserve unknown token usage'],
        }
        with patch('berth_runner.main.run_workload', side_effect=failure):
            response = self.client.post('/internal/execute', headers={'Authorization': 'Bearer fixture-runner-token'}, json=body)
        self.assertEqual(response.status_code, 422)
        detail = response.json()['detail']
        self.assertTrue(detail['provider_outcome_settled'])
        self.assertFalse(detail['provider_usage_settled'])
        self.assertIsNone(response.json()['detail']['provider_attempts'][0]['actual_tokens'])

    def test_workspace_credential_is_service_authenticated_and_fails_closed_until_enabled(self):
        body = {
            'job_id': 'job-workspace', 'workload_id': 'workload-workspace',
            'adapter_id': 'docs-assistance', 'question': 'Explain a bounded workspace budget',
            'model': 'oss-20b', 'workload_intent': 'Explain isolated workspace reservations',
            'acceptance_criteria': ['State the budget boundary'],
        }
        headers = {
            'Authorization': 'Bearer fixture-runner-token',
            'X-BERTH-WORKSPACE-ID': '12345678-1234-4234-8234-1234567890ab',
            'X-BERTH-CORTENSOR-KEY': 'workspace-fixture-credential-123456',
        }
        with patch('berth_runner.main.run_workload') as execute:
            denied = self.client.post('/internal/execute', headers=headers, json=body)
            self.assertEqual(denied.status_code, 503)
            execute.assert_not_called()
            os.environ['RUNNER_CREDENTIAL_SCOPE'] = 'workspace-v1'
            allowed = self.client.post('/internal/execute', headers=headers, json=body)
        self.assertEqual(allowed.status_code, 200, allowed.text)
        self.assertEqual(execute.call_args.kwargs['workspace_id'], headers['X-BERTH-WORKSPACE-ID'])
        self.assertEqual(execute.call_args.kwargs['workspace_credential'], headers['X-BERTH-CORTENSOR-KEY'])
        self.assertNotIn(headers['X-BERTH-CORTENSOR-KEY'], allowed.text)

    def test_workspace_credential_headers_must_be_paired_and_internal_auth_is_still_required(self):
        body = {
            'job_id': 'job-workspace', 'workload_id': 'workload-workspace',
            'adapter_id': 'docs-assistance', 'question': 'Explain a bounded workspace budget',
            'model': 'oss-20b', 'workload_intent': 'Explain isolated workspace reservations',
            'acceptance_criteria': ['State the budget boundary'],
        }
        headers = {'X-BERTH-WORKSPACE-ID': '12345678-1234-4234-8234-1234567890ab'}
        denied_auth = self.client.post('/internal/execute', headers=headers, json=body)
        self.assertEqual(denied_auth.status_code, 401)
        headers['Authorization'] = 'Bearer fixture-runner-token'
        partial = self.client.post('/internal/execute', headers=headers, json=body)
        self.assertEqual(partial.status_code, 400)


if __name__ == '__main__':
    unittest.main()
