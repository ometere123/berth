import json
import os
import sys
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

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


class TransportGuardTests(unittest.TestCase):
    def test_openminion_timeouts_fit_bounded_hosted_execution_chain(self):
        from pathlib import Path

        config = json.loads((Path(__file__).parents[1] / 'openminion.json').read_text())
        connection = config['agents']['berth_docs']['model_connections']['cortensor-portal']
        self.assertEqual(connection['provider_config_overrides']['timeout_seconds'], 45)
        self.assertEqual(config['providers']['openai']['timeout_seconds'], 45)
        self.assertEqual(config['gateway']['api_turn_timeout_seconds'], 110)
        self.assertEqual(config['runtime']['chat_turn_timeout_seconds'], 110.0)
        self.assertEqual(config['runtime']['provider_retry_max_attempts'], 2)

    def setUp(self):
        self.openai_original = openai_adapter._http_json_post
        self.cortensor_original = cortensor_adapter._http_json_post
        self.saved_env = dict(os.environ)
        os.environ.update(BERTH_CONTROL_URL='https://berth-control.example', BERTH_RUNNER_TOKEN='fixture-token')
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
        return call, {'url': url, 'payload': {'model': model, 'max_tokens': 96, 'messages': [{'role': 'user', 'content': 'small fixture'}]}, 'headers': {}}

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

    def test_internal_retry_is_a_new_authorized_attempt(self):
        calls = []
        def transient(**kwargs):
            calls.append(1)
            if len(calls) == 1: raise TimeoutError('fixture timeout')
            return {'usage': {'total_tokens': 39}}
        call, kwargs = self.guarded(original=transient)
        with self.assertRaises(TimeoutError): call(**kwargs)
        result = call(**kwargs)
        self.assertEqual(result['usage']['total_tokens'], 39)
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual(len(reservations), 2)
        self.assertEqual(len({r['id'] for r in reservations}), 2)
        self.assertEqual([s['state'] for s in settlements], ['UNKNOWN', 'SUCCEEDED'])

    def test_unsupported_model_and_endpoint_fail_closed_before_reservation(self):
        with self.assertRaisesRegex(RuntimeError, 'outside the authorized grant'):
            call, kwargs = self.guarded(model='gemma4')
            call(**kwargs)
        with self.assertRaisesRegex(RuntimeError, 'endpoint policy'):
            call, kwargs = self.guarded(url='https://attacker.example/v1/chat/completions')
            call(**kwargs)
        self.assertEqual(FakeClient.events, [])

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
            result = call(**kwargs)
        self.assertEqual(result['usage']['total_tokens'], 19)
        self.assertEqual(len(wire_calls), 1)
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual([s['state'] for s in settlements], ['SUCCEEDED', 'UNKNOWN'])

    def test_openminion_sdk_typed_tool_turn_reserves_every_adapter_request(self):
        import tempfile
        import openminion.modules.llm.providers.openai.adapter as sdk_adapter
        answers = []
        wire_urls = []
        def provider(**kwargs):
            answers.append(kwargs['payload'])
            wire_urls.append(kwargs['url'])
            payload = kwargs['payload']
            message = {'role': 'assistant', 'content': None, 'tool_calls': [{'id': f'fixture-{len(answers)}', 'type': 'function', 'function': {'name': 'lookup_berth_reference', 'arguments': '{"question":"capacity planning evidence"}'}}]} if len(answers) == 1 else {'role': 'assistant', 'content': '{"answer":"A BERTH plan is conditional on measured or declared inputs and does not reserve provider capacity.","citations":["berth:planning:v1"],"caveats":[]}'}
            return {'choices': [{'message': message}], 'usage': {'total_tokens': 73}}
        sdk_adapter._http_json_post = provider
        with tempfile.TemporaryDirectory() as root:
            os.environ['CORTENSOR_API_KEY'] = 'fixture-only'
            os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
            os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
            with patch.object(agent.httpx, 'Client', FakeClient):
                result = agent.run_docs('What is BERTH capacity planning?', 'oss-20b', 'sdk-fixture-job', 'sdk-fixture-workload')
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertGreaterEqual(len(answers), 2)
        self.assertEqual(len(answers), len(reservations))
        self.assertEqual(len(answers), len(settlements))
        self.assertTrue(all(url == 'https://api.cortensor.app/v1/chat/completions' for url in wire_urls))
        self.assertEqual(result['sdk_version'], '0.1.27')
        self.assertEqual(result['output']['citations'], ['berth:planning:v1'])
        self.assertTrue(all(x['state'] == 'SUCCEEDED' for x in settlements))
        self.assertLessEqual(sum(x['reserve_tokens'] for x in reservations), 32000)

    def test_docs_pack_accepts_the_reviewed_source_selected_for_the_question(self):
        import tempfile

        question = 'What happens when a request times out after the provider may have accepted it?'
        wire_calls = []

        def provider(**kwargs):
            wire_calls.append(kwargs['payload'])
            if len(wire_calls) == 1:
                message = {'role': 'assistant', 'content': None, 'tool_calls': [{'id': 'exec-source', 'type': 'function', 'function': {'name': 'lookup_berth_reference', 'arguments': json.dumps({'question': question})}}]}
            else:
                message = {'role': 'assistant', 'content': json.dumps({'answer': 'A timeout leaves provider acceptance unknown, so BERTH retains the reservation and does not blindly retry.', 'citations': ['berth:execution:v1'], 'caveats': [], 'unknowns': ['Whether the provider accepted the original request.']})}
            return {'choices': [{'message': message}], 'usage': {'total_tokens': 84}}

        openai_adapter._http_json_post = provider
        with tempfile.TemporaryDirectory() as root:
            os.environ['CORTENSOR_API_KEY'] = 'fixture-only'
            os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
            os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
            result = agent.run_docs(question, 'oss-20b', 'docs-execution-fixture', 'docs-workload-fixture')
        self.assertEqual(result['output']['citations'], ['berth:execution:v1'])
        self.assertGreaterEqual(len(wire_calls), 2)
        reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
        settlements = [body for url, body in FakeClient.events if url.endswith('/internal/settle')]
        self.assertEqual(len(wire_calls), len(reservations))
        self.assertEqual(len(wire_calls), len(settlements))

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
                    message = {'role': 'assistant', 'content': None, 'tool_calls': [{'id': f'call-{index}', 'type': 'function', 'function': {'name': 'lookup_berth_reference', 'arguments': json.dumps({'question': question})}}]} if len(wire_calls) == 1 else {'role': 'assistant', 'content': content}
                    return {'choices': [{'message': message}], 'usage': {'total_tokens': 81}}
                sdk_adapter._http_json_post = provider
                os.environ['CORTENSOR_API_KEY'] = 'fixture-only'
                os.environ['BERTH_OPENMINION_HOME'] = root + '/home'
                os.environ['BERTH_OPENMINION_DATA'] = root + '/data'
                result = agent.run_workload(adapter_id, question, 'oss-20b', f'job-{index}', f'workload-{index}')
                reservations = [body for url, body in FakeClient.events if url.endswith('/internal/reserve')]
                self.assertGreaterEqual(len(wire_calls), 2)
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
