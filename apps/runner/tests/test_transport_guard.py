import json
import os
import sys
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from openminion.modules.llm.errors import LLMCtlError

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from berth_runner import agent
import openminion.modules.llm.providers.openai.adapter as openai_adapter
import openminion.modules.llm.providers.cortensor.adapter as cortensor_adapter


class FakeClient:
    events = []
    lock = threading.Lock()

    def __init__(self, *args, **kwargs): pass
    def __enter__(self): return self
    def __exit__(self, *args): return False
    def post(self, url, **kwargs):
        with self.lock:
            self.events.append((url, kwargs.get('json')))
        return SimpleNamespace(status_code=200)


def sdk_decision_answer(content: str) -> str:
    """A fixture assistant body matching Agent.output_type's documented JSON contract."""
    return content


class TransportGuardTests(unittest.TestCase):
    def test_openminion_timeouts_fit_bounded_hosted_execution_chain(self):
        from pathlib import Path

        config = json.loads((Path(__file__).parents[1] / 'openminion.json').read_text())
        connection = config['agents']['berth_docs']['model_connections']['cortensor-portal']
        self.assertEqual(connection['provider_config_overrides']['timeout_seconds'], 240)
        self.assertEqual(connection['provider_config_overrides']['tool_call_strategy'], 'fallback')
        self.assertEqual(config['providers']['openai']['timeout_seconds'], 240)
        self.assertEqual(config['providers']['openai']['tool_call_strategy'], 'fallback')
        self.assertEqual(config['gateway']['api_turn_timeout_seconds'], 390)
        self.assertEqual(config['runtime']['chat_turn_timeout_seconds'], 390.0)
        self.assertEqual(config['runtime']['provider_retry_max_attempts'], 0)
        self.assertEqual(config['providers']['openai']['max_tokens'], 768)
        self.assertLess(240, config['gateway']['api_turn_timeout_seconds'])
        self.assertLess(config['gateway']['api_turn_timeout_seconds'], 420)
        self.assertLess(420, 480)  # Durable D1 lease is eight minutes.
        self.assertEqual(config['runtime']['tool_selection']['max_tools_per_turn'], 1)
        self.assertEqual(config['runtime']['tool_selection']['tool_prompt_token_budget'], 256)
        source = (Path(__file__).parents[1] / 'berth_runner' / 'agent.py').read_text()
        self.assertIn('_PROVIDER_REQUEST_TIMEOUT_SECONDS = 240', source)
        self.assertIn('metadata={"timeout_seconds": _PROVIDER_REQUEST_TIMEOUT_SECONDS}', source)
        self.assertIn('agent_runtime.llm.client.complete(', source)

    def setUp(self):
        self.openai_original = openai_adapter._http_json_post
        self.cortensor_original = cortensor_adapter._http_json_post
        self.saved_env = dict(os.environ)
        os.environ.update(BERTH_CONTROL_URL='https://berth-control.example', BERTH_RUNNER_TOKEN='fixture-token', CORTENSOR_API_KEY='fixture-only')
        FakeClient.events = []
        self.client_patch = patch.object(agent.httpx, 'Client', FakeClient)
        self.client_patch.start()

    def tearDown(self):
        openai_adapter._http_json_post = self.openai_original
        cortensor_adapter._http_json_post = self.cortensor_original
        os.environ.clear(); os.environ.update(self.saved_env)
        self.client_patch.stop()

    def guarded(self, model='oss-20b', original=None, url='https://api.cortensor.app/v1/chat/completions'):
        openai_adapter._http_json_post = self.openai_original
        cortensor_adapter._http_json_post = self.cortensor_original
        original = original or (lambda **kwargs: {'usage': {'total_tokens': 73}, 'ok': True})
        openai_adapter._http_json_post = original
        cortensor_adapter._http_json_post = original
        agent.install_transport_guard()
        agent._RUN_CONTEXT.set({'job_id': 'job-fixture', 'workload_id': 'workload-fixture', 'session_id': 'session-fixture'})
        call = openai_adapter._http_json_post
        self.assertTrue(getattr(call, '_berth_guard', False))
        return call, {'url': url, 'payload': {'model': model, 'max_tokens': 96, 'messages': [{'role': 'user', 'content': 'small fixture'}]}, 'headers': {}, 'response_metadata': {}}

    def test_reserves_before_call_and_settles_provider_usage(self):
        order = []
        def original(**kwargs):
            order.append('provider'); return {'usage': {'total_tokens': 73}}
        call, kwargs = self.guarded(original=original)
        result = call(**kwargs)
        self.assertEqual(result['usage']['total_tokens'], 73)
        self.assertEqual(len(FakeClient.events), 2)
        self.assertEqual(FakeClient.events[0][1]['reserve_tokens'], len(json.dumps(kwargs['payload'], ensure_ascii=False, separators=(',', ':')).encode()) + 96)
        self.assertEqual(FakeClient.events[0][1]['job_id'], 'job-fixture')
        self.assertEqual(FakeClient.events[1][1]['state'], 'SUCCEEDED')
        self.assertEqual(FakeClient.events[1][1]['actual_tokens'], 73)

    def test_workspace_credential_overrides_owner_key_only_on_guarded_request(self):
        workspace_id = '12345678-1234-4234-8234-1234567890ab'
        workspace_key = 'workspace-fixture-credential-123456'
        wire_authorization = []
        os.environ['CORTENSOR_API_KEY'] = 'owner-fixture-credential-should-not-be-sent'
        os.environ['RUNNER_CREDENTIAL_SCOPE'] = 'workspace-v1'
        call, kwargs = self.guarded(original=lambda **kw: (wire_authorization.append(kw['headers']['Authorization']) or {'usage': {'total_tokens': 73}, 'model': 'oss-20b'}))
        kwargs['headers']['Authorization'] = 'Bearer header-fixture'
        run = agent._RUN_CONTEXT.get()
        run.update(workspace_id=workspace_id, workspace_credential=workspace_key)
        result = call(**kwargs)
        self.assertEqual(result['usage']['total_tokens'], 73)
        self.assertEqual(wire_authorization, [f'Bearer {workspace_key}'])
        self.assertEqual(os.environ['CORTENSOR_API_KEY'], 'owner-fixture-credential-should-not-be-sent')
        bodies = [body for _, body in FakeClient.events]
        self.assertTrue(all(body['workspace_id'] == workspace_id for body in bodies))
        self.assertFalse(any(workspace_key in json.dumps(body) for body in bodies))
        self.assertNotIn(workspace_key, json.dumps(result))

    def test_generated_llmctl_config_bounds_retries_and_keeps_credentials_external(self):
        import tempfile
        import yaml
        with tempfile.TemporaryDirectory() as root:
            home = Path(root) / 'home'
            agent._install_llmctl_policy(home, 'oss-20b')
            config = yaml.safe_load((home / 'llmctl.yaml').read_text())
        self.assertEqual(config['llmctl']['retries'], {'max_retries': 0, 'backoff_ms': 0})
        self.assertEqual(config['llmctl']['timeouts'], {'request_timeout_sec': 240, 'connect_timeout_sec': 10})
        self.assertEqual(config['llmctl']['logging'], {'redaction': 'strict', 'include_provider_raw': False})
        self.assertEqual(config['providers']['openai']['api_key_env'], 'CORTENSOR_API_KEY')
        self.assertNotIn('api_key', config['providers']['openai'])
        self.assertNotIn('fallbacks', config['llmctl'])

    def test_provider_response_metadata_is_settled_per_request(self):
        def original(**kwargs):
            kwargs['response_metadata']['request_id'] = 'gw-fixture-123'
            return {'usage': {'total_tokens': 73}, 'model': 'oss-20b'}
        call, kwargs = self.guarded(original=original)
        call(**kwargs)
        settlement = [body for url, body in FakeClient.events if url.endswith('/internal/settle')][0]
        self.assertEqual(settlement['provider_request_id'], 'gw-fixture-123')
        self.assertEqual(settlement['actual_model'], 'oss-20b')
        self.assertGreaterEqual(settlement['provider_latency_ms'], 0)
        self.assertEqual(settlement['settlement_source'], 'openminion_provider_response')
        attempts = agent._RUN_CONTEXT.get()['provider_attempts']
        self.assertEqual(attempts[0]['provider_request_id'], 'gw-fixture-123')

    def test_provider_timeout_exceeds_owner_observed_120_second_unknown(self):
        """A live 120.4s unresolved attempt requires a longer bounded timeout."""
        timeout_values = []
        def provider(**kw):
            timeout_values.append(kw['timeout_seconds'])
            return {'usage': {'total_tokens': 2839}, 'model': 'oss-20b'}
        call, kwargs = self.guarded(original=provider)
        with patch.object(agent.time, 'monotonic', side_effect=[10.0, 91.8]):
            response = call(**kwargs)
        self.assertEqual(response['usage']['total_tokens'], 2839)
        self.assertEqual(timeout_values, [240])
        settlement = [body for url, body in FakeClient.events if url.endswith('/internal/settle')][0]
        self.assertEqual(settlement['state'], 'SUCCEEDED')
        self.assertEqual(settlement['actual_tokens'], 2839)
        self.assertEqual(settlement['provider_latency_ms'], 81800)

    def test_provider_request_limit_stops_before_an_unreserved_send(self):
        sent = []
        call, kwargs = self.guarded(original=lambda **kw: sent.append(True))
        agent._RUN_CONTEXT.get()['provider_attempts'] = [
            {'attempt_id': str(index)} for index in range(agent._MAX_PROVIDER_REQUESTS_PER_RUN)
        ]
        with self.assertRaises(LLMCtlError):
            call(**kwargs)
        self.assertEqual(sent, [])
        self.assertEqual(FakeClient.events, [])

    def test_unknown_timeout_is_not_retried_by_transport_guard(self):
        call, kwargs = self.guarded(original=lambda **kw: (_ for _ in ()).throw(TimeoutError('fixture timeout')))
        with self.assertRaises(LLMCtlError) as caught: call(**kwargs)
        self.assertEqual(caught.exception.code, 'BERTH_UNKNOWN_OUTCOME')
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual(len(reservations), 1)
        self.assertEqual([s['state'] for s in settlements], ['UNKNOWN'])
        self.assertIsNone(settlements[0]['actual_tokens'])

    def test_openminion_does_not_retry_unknown_provider_outcome(self):
        import tempfile
        calls = []
        def provider(**kwargs):
            calls.append(kwargs['payload'])
            raise TimeoutError('fixture transport timeout')
        openai_adapter._http_json_post = provider
        with tempfile.TemporaryDirectory() as root:
            os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
            os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
            with self.assertRaises(Exception):
                agent.run_docs('Explain the safe recovery policy', 'oss-20b', 'unknown-timeout-job', 'unknown-timeout-workload')
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual(len(calls), 1)
        self.assertEqual(len(reservations), 1)
        self.assertEqual([s['state'] for s in settlements], ['UNKNOWN'])

    def test_openminion_does_not_repeat_when_provider_usage_is_missing(self):
        import tempfile
        calls = []
        def provider(**kwargs):
            calls.append(kwargs['payload'])
            return {'choices': [{'message': {'role': 'assistant', 'content': '{}'}}]}
        openai_adapter._http_json_post = provider
        with tempfile.TemporaryDirectory() as root:
            os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
            os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
            with self.assertRaises(Exception):
                agent.run_docs('Explain why usage telemetry is required', 'oss-20b', 'missing-usage-job', 'missing-usage-workload')
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual(len(calls), 1)
        self.assertEqual(len(reservations), 1)
        self.assertEqual([s['state'] for s in settlements], ['UNKNOWN'])

    def test_openminion_stops_when_failed_attempt_settlement_is_unacknowledged(self):
        import tempfile
        calls = []
        def provider(**kwargs):
            calls.append(kwargs['payload'])
            raise LLMCtlError('PROVIDER_ERROR', 'fixture upstream failure', {'status_code': 503})
        class LostFailureSettlementClient(FakeClient):
            def post(self, url, **kwargs):
                super().post(url, **kwargs)
                if url.endswith('/internal/settle'):
                    return SimpleNamespace(status_code=503)
                return SimpleNamespace(status_code=200)
        openai_adapter._http_json_post = provider
        with tempfile.TemporaryDirectory() as root:
            os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
            os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
            with patch.object(agent.httpx, 'Client', LostFailureSettlementClient):
                with self.assertRaises(Exception):
                    agent.run_docs('Explain safe reservation settlement', 'oss-20b', 'lost-settlement-job', 'lost-settlement-workload')
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual(len(calls), 1)
        self.assertEqual(len(reservations), 1)
        self.assertEqual(len(settlements), 1)
        self.assertEqual(settlements[0]['state'], 'FAILED')

    def test_guard_disables_sdk_http_redirect_following(self):
        underlying = SimpleNamespace(follow_redirects=True)
        provider_client = SimpleNamespace(_get_client=lambda: underlying)
        wire_calls = []
        call, kwargs = self.guarded(original=lambda **kw: (wire_calls.append(1) or {'usage': {'total_tokens': 12}}))
        kwargs['http_client'] = provider_client
        call(**kwargs)
        self.assertFalse(underlying.follow_redirects)
        self.assertEqual(len(wire_calls), 1)

    def test_missing_provider_credential_fails_before_reservation(self):
        call, kwargs = self.guarded()
        os.environ.pop('CORTENSOR_API_KEY', None)
        with self.assertRaisesRegex(RuntimeError, 'credential unavailable'): call(**kwargs)
        self.assertEqual(FakeClient.events, [])

    def test_known_upstream_failure_is_settled_and_retries_are_disabled(self):
        error = LLMCtlError('PROVIDER_ERROR', 'fixture upstream failure', {'status_code': 503})
        calls = []
        def provider(**kwargs):
            calls.append(kwargs['payload'])
            if len(calls) == 1:
                raise error
            return {'usage': {'total_tokens': 17}}
        call, kwargs = self.guarded(original=provider)
        with self.assertRaises(LLMCtlError) as caught: call(**kwargs)
        self.assertIs(caught.exception, error)
        self.assertEqual(caught.exception.code, 'PROVIDER_ERROR')
        with self.assertRaises(LLMCtlError) as halted: call(**kwargs)
        self.assertEqual(halted.exception.code, 'POLICY_DENIED')
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual(len(calls), 1)
        self.assertEqual(len({x['id'] for x in reservations}), 1)
        self.assertEqual([x['state'] for x in settlements], ['FAILED'])
        self.assertEqual(settlements[0]['http_status'], 503)

    def test_direct_sdk_completion_does_not_hide_retry_attempts(self):
        import tempfile
        calls = []
        def provider(**kwargs):
            calls.append(kwargs['payload'])
            raise LLMCtlError('PROVIDER_ERROR', 'fixture upstream failure', {'status_code': 503})
        openai_adapter._http_json_post = provider
        with tempfile.TemporaryDirectory() as root:
            os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
            os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
            with self.assertRaises(Exception):
                agent.run_docs('Explain the safe retry policy', 'oss-20b', 'known-5xx-job', 'known-5xx-workload')
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        # The OpenMinion runtime LLM API surfaces a known 5xx once. BERTH does
        # not silently loop the whole agent turn; if an explicit retry is ever
        # added, it must be a new call through the guarded adapter.
        self.assertEqual(len(calls), 1)
        self.assertEqual(len(reservations), 1)
        self.assertEqual(len({x['id'] for x in reservations}), 1)
        self.assertEqual([x['state'] for x in settlements], ['FAILED'])
        self.assertEqual([x['http_status'] for x in settlements], [503])

    def test_unadvertised_native_function_502_is_not_retried(self):
        error = LLMCtlError(
            'PROVIDER_ERROR',
            'openai request failed with HTTP 502: Model returned a function that was not advertised in this request.',
            {'status_code': 502, 'request_id': 'gw-fixture-502'},
        )
        call, kwargs = self.guarded(original=lambda **_kw: (_ for _ in ()).throw(error))
        with self.assertRaises(LLMCtlError):
            call(**kwargs)
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual(len(reservations), 1)
        self.assertEqual(len(settlements), 1)
        self.assertEqual(settlements[0]['http_status'], 502)
        self.assertIsNone(settlements[0]['actual_tokens'])
        self.assertTrue(agent._RUN_CONTEXT.get()['provider_halted'])

    def test_quota_and_auth_failures_are_not_retried(self):
        for status, code in ((429, 'BERTH_QUOTA_LIMITED'), (401, 'BERTH_PROVIDER_REJECTED')):
            with self.subTest(status=status):
                FakeClient.events = []
                error = LLMCtlError('RATE_LIMITED' if status == 429 else 'AUTH_ERROR', 'fixture', {'status_code': status})
                call, kwargs = self.guarded(original=lambda **kw: (_ for _ in ()).throw(error))
                with self.assertRaises(LLMCtlError) as caught: call(**kwargs)
                self.assertEqual(caught.exception.code, code)
                self.assertEqual(len([x for x in FakeClient.events if x[0].endswith('/internal/reserve')]), 1)

    def test_unsupported_model_and_endpoint_fail_closed_before_reservation(self):
        with self.assertRaisesRegex(RuntimeError, 'outside the authorized grant'):
            call, kwargs = self.guarded(model='gemma4')
            call(**kwargs)
        with self.assertRaisesRegex(RuntimeError, 'endpoint policy'):
            call, kwargs = self.guarded(url='https://attacker.example/v1/chat/completions')
            call(**kwargs)
        self.assertEqual(FakeClient.events, [])

    def test_paid_openai_fallback_stays_disabled_when_an_openai_key_is_present(self):
        """The SDK's OpenAI adapter name is only a Cortensor wire adapter."""
        import tempfile
        import yaml

        provider_urls = []
        def paid_fallback_must_not_run(**kwargs):
            provider_urls.append(kwargs['url'])
            raise LLMCtlError('PROVIDER_ERROR', 'fixture provider failure', {'status_code': 503})

        os.environ['OPENAI_API_KEY'] = 'fixture-paid-key-must-not-be-used'
        call, kwargs = self.guarded(original=paid_fallback_must_not_run)
        with self.assertRaises(LLMCtlError):
            call(**kwargs)

        self.assertEqual(provider_urls, ['https://api.cortensor.app/v1/chat/completions'])
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual(len(reservations), 1)
        self.assertEqual([body['state'] for body in settlements], ['FAILED'])
        self.assertEqual(settlements[0]['http_status'], 503)

        with tempfile.TemporaryDirectory() as root:
            home = Path(root) / 'home'
            agent._install_llmctl_policy(home, 'oss-20b')
            config = yaml.safe_load((home / 'llmctl.yaml').read_text())
        self.assertEqual(config['providers']['openai']['api_key_env'], 'CORTENSOR_API_KEY')
        self.assertNotIn('fallbacks', config['llmctl'])
        self.assertNotIn('OPENAI_API_KEY', json.dumps(config))
        self.assertFalse(any('fixture-paid-key-must-not-be-used' in json.dumps(body) for _, body in FakeClient.events))

    def test_cancellation_and_transport_timeout_are_unknown_and_remain_reserved(self):
        call, kwargs = self.guarded(original=lambda **kw: (_ for _ in ()).throw(KeyboardInterrupt()))
        with self.assertRaises(KeyboardInterrupt): call(**kwargs)
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual([s['state'] for s in settlements], ['UNKNOWN'])
        self.assertIsNone(settlements[0]['actual_tokens'])

    def test_settlement_timeout_never_repeats_provider_call(self):
        wire_calls = []
        def provider(**kwargs):
            wire_calls.append(1)
            return {'usage': {'total_tokens': 19}}
        class LostSettlementClient(FakeClient):
            def post(self, url, **kwargs):
                super().post(url, **kwargs)
                if url.endswith('/internal/settle') and len([x for x in self.events if x[0].endswith('/internal/settle')]) == 1:
                    return SimpleNamespace(status_code=500)
                return SimpleNamespace(status_code=200)
        call, kwargs = self.guarded(original=provider)
        with patch.object(agent.httpx, 'Client', LostSettlementClient):
            with self.assertRaises(LLMCtlError) as caught:
                call(**kwargs)
        self.assertEqual(caught.exception.code, 'BERTH_UNKNOWN_OUTCOME')
        self.assertEqual(len(wire_calls), 1)
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual([s['state'] for s in settlements], ['SUCCEEDED', 'UNKNOWN'])

    def test_missing_provider_usage_is_unknown_and_aborts_the_agent_turn(self):
        call, kwargs = self.guarded(original=lambda **kw: {'choices': []})
        with self.assertRaises(LLMCtlError) as caught:
            call(**kwargs)
        self.assertEqual(caught.exception.code, 'BERTH_UNKNOWN_OUTCOME')
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual(len(reservations), 1)
        self.assertEqual([x['state'] for x in settlements], ['UNKNOWN'])
        self.assertIsNone(settlements[0]['actual_tokens'])

    def test_openminion_sdk_typed_tool_turn_reserves_every_adapter_request(self):
        import tempfile
        import openminion.modules.llm.providers.openai.adapter as sdk_adapter
        answers = []
        wire_urls = []
        transport_timeouts = []
        def provider(**kwargs):
            answers.append(kwargs['payload'])
            wire_urls.append(kwargs['url'])
            transport_timeouts.append(kwargs.get('timeout_seconds'))
            message = {'role': 'assistant', 'content': sdk_decision_answer('{"answer":"A BERTH plan is conditional on measured or declared inputs and does not reserve provider capacity.","citations":["berth:planning:v1"],"caveats":[]}')}
            return {'model': 'oss-20b', 'choices': [{'message': message}], 'usage': {'total_tokens': 73}}
        sdk_adapter._http_json_post = provider
        with tempfile.TemporaryDirectory() as root:
            os.environ['CORTENSOR_API_KEY'] = 'fixture-only'
            os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
            os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
            with patch.object(agent.httpx, 'Client', FakeClient):
                result = agent.run_docs('What is BERTH capacity planning?', 'oss-20b', 'sdk-fixture-job', 'sdk-fixture-workload')
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual(len(answers), 1, "The bounded runtime LLM API should make one completion per workload.")
        self.assertEqual(len(answers), len(reservations))
        self.assertEqual(len(answers), len(settlements))
        self.assertTrue(all(url == 'https://api.cortensor.app/v1/chat/completions' for url in wire_urls))
        self.assertEqual(transport_timeouts, [240] * len(answers))
        payload_bytes = [len(json.dumps(payload, ensure_ascii=False, separators=(',', ':')).encode()) for payload in answers]
        self.assertTrue(all(payload['max_tokens'] == 768 for payload in answers))
        self.assertLessEqual(max(payload_bytes) + 768, 16000)
        self.assertEqual(
            [body['reserve_tokens'] for body in reservations],
            [size + 768 for size in payload_bytes],
            "The increased output allowance must be included in every atomic token reservation.",
        )
        self.assertEqual(result['sdk_version'], '0.1.27')
        self.assertEqual(result['actual_model'], 'oss-20b')
        self.assertEqual(result['actual_model_source'], 'PROVIDER_RESPONSE')
        self.assertEqual(result['output']['citations'], ['berth:planning:v1'])
        self.assertEqual(result['tool_invocations']['lookup_berth_reference'], 1)
        self.assertEqual(result['tool_execution']['name'], 'lookup_berth_reference')
        self.assertTrue(result['tool_execution']['verified'])
        self.assertEqual(result['tool_execution']['source_id'], 'berth:planning:v1')
        self.assertIn('openminion_registered_tool_invocation', {item['check'] for item in result['quality_checks']})
        self.assertTrue(all('tools' not in payload for payload in answers))
        self.assertFalse(any('Tool-calling contract' in json.dumps(payload['messages']) for payload in answers))
        self.assertEqual(result['llm_sdk_interface'], 'APIRuntime.llm.client.complete')
        self.assertEqual(result['tool_execution']['execution_mode'], 'OPENMINION_SDK_EXECUTE_TOOL_RUN')
        self.assertTrue(all(x['state'] == 'SUCCEEDED' for x in settlements))
        self.assertLessEqual(max(x['reserve_tokens'] for x in reservations), 16000)
        self.assertLessEqual(sum(x['actual_tokens'] for x in settlements), 32000)

    def test_read_only_tool_policy_denial_stops_before_provider_inference(self):
        import tempfile
        import openminion.api.operations as operations
        import openminion.modules.llm.providers.openai.adapter as sdk_adapter
        provider_calls = []
        def provider(**_kwargs):
            provider_calls.append(True)
            raise AssertionError('provider inference must not start when the read-only tool is denied')
        def deny_tool(**_kwargs):
            return 403, {'ok': False, 'tool': {'ok': False, 'error': 'policy denied'}}, 'isolated-session'
        with tempfile.TemporaryDirectory() as root:
            os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
            os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
            sdk_adapter._http_json_post = provider
            with patch.object(operations, 'execute_tool_run', side_effect=deny_tool):
                with self.assertRaises(agent.WorkloadExecutionFailure) as raised:
                    agent.run_docs('What does BERTH capacity planning do?', 'oss-20b', 'no-tool-job', 'no-tool-workload')
        self.assertEqual(provider_calls, [])
        self.assertEqual(raised.exception.code, 'OPENMINION_TOOL_EXECUTION_FAILED')
        self.assertEqual(raised.exception.stage, 'reference_tool')

    def test_docs_pack_accepts_the_reviewed_source_selected_for_the_question(self):
        import tempfile

        question = 'Use the reviewed BERTH reference to give one concise recommendation about safe provider response and reservation handling. Cite the source and explicitly state any uncertainty. Include this exact required phrase: reservation.'
        wire_calls = []

        def provider(**kwargs):
            wire_calls.append(kwargs['payload'])
            message = {'role': 'assistant', 'content': json.dumps({'answer': 'A timeout leaves provider acceptance unknown, so BERTH retains the reservation and does not blindly retry.', 'citations': ['berth:execution:v1'], 'caveats': [], 'unknowns': ['Whether the provider accepted the original request.']})}
            response = {'choices': [{'message': message}], 'usage': {'total_tokens': 84}}
            if len(wire_calls) == 1:
                response['model'] = 'oss-20b'
            return response

        openai_adapter._http_json_post = provider
        with tempfile.TemporaryDirectory() as root:
            os.environ['CORTENSOR_API_KEY'] = 'fixture-only'
            os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
            os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
            result = agent.run_docs(
                question, 'oss-20b', 'docs-execution-fixture', 'docs-workload-fixture',
                acceptance_criteria=[
                    'citation:berth:execution:v1', 'field:answer:present',
                    'text:contains:reservation', 'uncertainty:explicit',
                ],
            )
        self.assertEqual(result['output']['citations'], ['berth:execution:v1'])
        self.assertEqual(result['tool_execution']['source_id'], 'berth:execution:v1')
        self.assertEqual([item['outcome'] for item in result['acceptance_criteria_checks']], ['PASS'] * 4)
        self.assertEqual(result['actual_model'], 'oss-20b')
        self.assertEqual(result['actual_model_source'], 'PROVIDER_RESPONSE')
        self.assertEqual(len(wire_calls), 1)
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual(len(wire_calls), len(reservations))
        self.assertEqual(len(wire_calls), len(settlements))

    def test_malformed_model_output_preserves_accounting_without_logging_output(self):
        import tempfile

        wire_calls = []
        def provider(**kwargs):
            wire_calls.append(kwargs['payload'])
            return {
                'model': 'oss-20b',
                'choices': [{'message': {'role': 'assistant', 'content': 'private model text is not JSON'}}],
                'usage': {'total_tokens': 55},
            }

        openai_adapter._http_json_post = provider
        with tempfile.TemporaryDirectory() as root:
            os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
            os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
            with self.assertRaises(agent.WorkloadExecutionFailure) as raised:
                agent.run_docs('Explain a bounded capacity decision.', 'oss-20b', 'malformed-output-job', 'workload-fixture')

        failure = raised.exception
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual(failure.code, 'MODEL_OUTPUT_JSON_INVALID')
        self.assertEqual(failure.stage, 'typed_output_validation')
        self.assertTrue(failure.provider_usage_settled)
        self.assertTrue(failure.provider_outcome_settled)
        self.assertEqual(len(wire_calls), 1)
        self.assertEqual(len(settlements), 1)
        self.assertEqual(settlements[0]['state'], 'SUCCEEDED')
        self.assertEqual(settlements[0]['actual_tokens'], 55)
        self.assertEqual(failure.diagnostics['output_bytes'], len('private model text is not JSON'))
        self.assertNotIn('private model text', json.dumps(failure.diagnostics))

    def test_sdk_value_error_after_http_200_is_classified_without_response_leak(self):
        import tempfile

        wire_calls = []
        def provider(**kwargs):
            wire_calls.append(kwargs['payload'])
            return {
                'model': 'oss-20b',
                'choices': [{'message': {'role': 'assistant', 'content': '{"answer":"not retained"}'}, 'finish_reason': 'stop'}],
                'usage': {'prompt_tokens': 44, 'completion_tokens': 11, 'total_tokens': 55},
            }

        openai_adapter._http_json_post = provider
        with tempfile.TemporaryDirectory() as root:
            os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
            os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
            with patch.object(openai_adapter, '_resolve_openai_response_content', side_effect=ValueError('PRIVATE_RESPONSE_TEXT must not escape')):
                with self.assertRaises(agent.WorkloadExecutionFailure) as raised:
                    agent.run_docs('Explain the conservative reservation rule.', 'oss-20b', 'sdk-value-error', 'workload-fixture')

        failure = raised.exception
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        self.assertEqual(failure.code, 'SDK_RESPONSE_NORMALIZATION_FAILED')
        self.assertEqual(failure.stage, 'sdk_completion')
        self.assertTrue(failure.provider_usage_settled)
        self.assertTrue(failure.provider_outcome_settled)
        self.assertEqual(len(wire_calls), 1)
        self.assertEqual(len(reservations), 1)
        self.assertEqual(len(settlements), 1)
        self.assertEqual(settlements[0]['state'], 'SUCCEEDED')
        self.assertEqual(settlements[0]['actual_tokens'], 55)
        self.assertEqual(failure.diagnostics['sdk_exception_type'], 'ValueError')
        self.assertGreater(failure.diagnostics['sdk_error_message_bytes'], 0)
        self.assertEqual(failure.diagnostics['provider_response_shapes'][0]['content_bytes'], len('{"answer":"not retained"}'))
        self.assertNotIn('PRIVATE_RESPONSE_TEXT', json.dumps(failure.diagnostics))
        self.assertNotIn('not retained', json.dumps(failure.diagnostics))

    def test_actual_sdk_empty_and_reasoning_only_http_200_are_classified(self):
        import tempfile

        cases = [
            ('MODEL_RESPONSE_EMPTY_FINAL_CONTENT', {'role': 'assistant', 'content': ''}),
            ('MODEL_RESPONSE_REASONING_ONLY', {'role': 'assistant', 'content': '', 'reasoning_content': 'PRIVATE_REASONING_SENTINEL'}),
        ]
        for index, (expected_code, message) in enumerate(cases):
            with self.subTest(code=expected_code), tempfile.TemporaryDirectory() as root:
                FakeClient.events = []
                wire_calls = []
                def provider(**kwargs):
                    wire_calls.append(kwargs['payload'])
                    return {
                        'model': 'oss-20b',
                        'choices': [{'message': message, 'finish_reason': 'stop'}],
                        'usage': {'prompt_tokens': 32, 'completion_tokens': 4, 'total_tokens': 36},
                    }
                openai_adapter._http_json_post = provider
                os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
                os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
                with self.assertRaises(agent.WorkloadExecutionFailure) as raised:
                    agent.run_docs('Explain when an empty response remains unknown.', 'oss-20b', f'empty-{index}', 'workload-fixture')

                failure = raised.exception
                settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
                self.assertEqual(failure.code, expected_code)
                self.assertTrue(failure.provider_usage_settled)
                self.assertEqual(len(wire_calls), 1)
                self.assertEqual(len(settlements), 1)
                self.assertEqual(settlements[0]['state'], 'SUCCEEDED')
                self.assertEqual(settlements[0]['actual_tokens'], 36)
                self.assertEqual(len(failure.diagnostics['provider_response_shapes']), 1)
                self.assertNotIn('PRIVATE_REASONING_SENTINEL', json.dumps(failure.diagnostics))

    def test_failed_user_acceptance_predicate_rejects_a_settled_sdk_completion(self):
        import tempfile

        def provider(**_kwargs):
            return {
                'model': 'oss-20b',
                'choices': [{'message': {'role': 'assistant', 'content': json.dumps({
                    'answer': 'A BERTH plan is conditional on declared limits and never reserves provider capacity.',
                    'citations': ['berth:planning:v1'], 'caveats': [], 'unknowns': ['Live provider capacity remains unknown.'],
                })}}],
                'usage': {'total_tokens': 83},
            }

        openai_adapter._http_json_post = provider
        with tempfile.TemporaryDirectory() as root:
            os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
            os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
            with self.assertRaises(agent.WorkloadExecutionFailure) as raised:
                agent.run_workload(
                    'docs-assistance', 'Explain a BERTH capacity plan.', 'oss-20b',
                    'predicate-failure-job', 'workload-fixture',
                    acceptance_criteria=['text:contains:never-present-marker'],
                )

        failure = raised.exception
        self.assertEqual(failure.code, 'ACCEPTANCE_CRITERIA_FAILED')
        self.assertEqual(failure.stage, 'acceptance_predicates')
        self.assertTrue(failure.provider_usage_settled)
        self.assertEqual(failure.quality_checks[-1]['outcome'], 'FAIL')
        self.assertEqual(failure.diagnostics['failed_predicate_count'], 1)

    def test_release_and_incident_packs_use_typed_sdk_outputs(self):
        import tempfile
        from berth_runner.agent import run_workload
        import openminion.modules.llm.providers.openai.adapter as sdk_adapter
        cases = [
            ('release-brief', 'Review release compatibility for OpenMinion 0.1.27', '{"compatibility_verdict":"CONDITIONAL","summary":"The release is conditionally compatible with the documented text route.","compatibility_impacts":["The OpenAI-compatible text adapter remains the configured route."],"blockers":[],"unknowns":["Provider tool handling must be verified for this release."],"citations":["berth:release:v1"]}', 'berth:release:v1'),
            ('incident-intake', 'Intake this reported Cortensor API timeout', '{"title":"Cortensor API timeout","summary":"A builder reported a timeout while requesting a Cortensor API response.","severity":"UNKNOWN","affected_services":["Cortensor API"],"reported_impact":"Impact was not quantified in the report.","timeline":[],"missing_facts":["Start time","Affected workload","Whether the provider accepted the request"],"recommended_investigation":["Check the request identifier and provider response status."],"citations":["berth:incident:v1"]}', 'berth:incident:v1'),
        ]
        for index, (adapter_id, question, content, expected_source) in enumerate(cases):
            with self.subTest(adapter=adapter_id), tempfile.TemporaryDirectory() as root:
                FakeClient.events = []
                wire_calls = []
                def provider(**kwargs):
                    wire_calls.append(kwargs['url'])
                    message = {'role': 'assistant', 'content': content}
                    return {'choices': [{'message': message}], 'usage': {'total_tokens': 81}}
                sdk_adapter._http_json_post = provider
                os.environ['CORTENSOR_API_KEY'] = 'fixture-only'
                os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
                os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
                result = agent.run_workload(adapter_id, question, 'oss-20b', f'job-{index}', f'workload-{index}')
                reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
                self.assertEqual(len(wire_calls), 1)
                self.assertEqual(len(wire_calls), len(reservations))
                self.assertEqual(result['adapter_id'], adapter_id)
                self.assertEqual(result['output']['citations'], [expected_source])
                self.assertEqual(result['quality_checks'][0]['outcome'], 'PASS')

    def test_concurrent_calls_get_unique_reservations(self):
        guarded_call, kwargs = self.guarded()
        def run(i):
            agent._RUN_CONTEXT.set({'job_id': f'job-{i}', 'workload_id': 'workload-fixture', 'session_id': f'session-{i}'})
            return guarded_call(**kwargs)
        with ThreadPoolExecutor(max_workers=8) as pool:
            results = list(pool.map(run, range(8)))
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        self.assertEqual(len(results), 8)
        self.assertEqual(len(reservations), 8)
        self.assertEqual(len({r['id'] for r in reservations}), 8)
        self.assertEqual({r['job_id'] for r in reservations}, {f'job-{i}' for i in range(8)})


if __name__ == '__main__':
    unittest.main()
