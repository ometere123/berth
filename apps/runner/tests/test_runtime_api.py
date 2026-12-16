import os
import sys
import unittest
from unittest.mock import patch
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fastapi.testclient import TestClient
from berth_runner.main import app


class RunnerApiTests(unittest.TestCase):
    def setUp(self):
        self.previous = os.environ.get('BERTH_RUNNER_TOKEN')
        os.environ['BERTH_RUNNER_TOKEN'] = 'fixture-runner-token'
        self.client = TestClient(app)

    def tearDown(self):
        if self.previous is None: os.environ.pop('BERTH_RUNNER_TOKEN', None)
        else: os.environ['BERTH_RUNNER_TOKEN'] = self.previous

    def test_public_health_contains_no_provider_credentials(self):
        result = self.client.get('/healthz')
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()['sdk'], '0.1.27')
        self.assertNotIn('api_key', result.text.lower())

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

    def test_execution_failure_exposes_only_safe_error_class(self):
        body = {
            'job_id': 'job-fixture', 'workload_id': 'workload-fixture',
            'adapter_id': 'docs-assistance', 'question': 'Explain the safe retry boundary',
            'model': 'oss-20b', 'workload_intent': 'Summarize bounded retry policy',
            'acceptance_criteria': ['State the retry rule'],
        }
        with patch('berth_runner.main.run_workload', side_effect=RuntimeError('fixture secret must not escape')):
            response = self.client.post('/internal/execute', headers={'Authorization': 'Bearer fixture-runner-token'}, json=body)
        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.json()['detail'], 'OpenMinion execution failed: RuntimeError')
        self.assertNotIn('fixture secret', response.text)


if __name__ == '__main__':
    unittest.main()
