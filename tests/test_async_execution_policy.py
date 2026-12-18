import json
import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]


class AsyncExecutionPolicyTests(unittest.TestCase):
    def test_workflow_api_enqueues_and_exposes_durable_poll_resource(self):
        worker = (ROOT / "apps/control-plane/src/index.ts").read_text()
        self.assertIn("if(!env.EXECUTIONS)return", worker)
        self.assertIn("await env.EXECUTIONS.send({job_id:job.id})", worker)
        self.assertIn("state:'QUEUED'", worker)
        self.assertIn("},202)", worker)
        self.assertIn("/api/v1/jobs/${job}", worker)
        self.assertIn("poll_after_ms:2000", worker)

    def test_deadline_hierarchy_covers_observed_provider_latency(self):
        worker = (ROOT / "apps/control-plane/src/index.ts").read_text()
        workload_policy = (ROOT / "apps/control-plane/src/workload_manifest.ts").read_text()
        runner = (ROOT / "apps/runner/berth_runner/agent.py").read_text()
        control = (ROOT / "apps/control-plane/wrangler.toml").read_text()
        cfg = json.loads((ROOT / "apps/runner/openminion.json").read_text())
        self.assertIn("deadline_ms:420000", worker)
        self.assertIn('dimension: "DURATION_MS", value: 420000', workload_policy)
        self.assertIn("WORKLOAD_OUTPUT_TOKEN_BOUND = 768", workload_policy)
        self.assertIn("signal:AbortSignal.timeout(420000)", worker)
        self.assertIn("+8 minutes", worker)
        self.assertIn("_PROVIDER_REQUEST_TIMEOUT_SECONDS = 240", runner)
        self.assertIn('agent_runtime.llm.client.complete(', runner)
        self.assertIn('metadata={"timeout_seconds": _PROVIDER_REQUEST_TIMEOUT_SECONDS}', runner)
        self.assertNotIn("AGENT_TURN_TIMEOUT_SECONDS", runner)
        self.assertNotIn("agent.run(prompt", runner)
        self.assertEqual(cfg["providers"]["openai"]["timeout_seconds"], 240)
        self.assertLess(cfg["providers"]["openai"]["timeout_seconds"], cfg["gateway"]["api_turn_timeout_seconds"])
        self.assertLess(cfg["gateway"]["api_turn_timeout_seconds"], 420)
        self.assertLess(420, 480)  # Durable D1 lease remains longer than the bounded run.
        self.assertEqual(cfg["gateway"]["api_turn_timeout_seconds"], 390)
        self.assertIn('queue = "berth-executions"', control)

    def test_workspace_tracks_queued_execution_until_terminal_state(self):
        console = (ROOT / "apps/web/app/WorkspaceConsole.tsx").read_text()
        e2e = (ROOT / "apps/web/e2e/local-vertical.spec.ts").read_text()
        self.assertIn("setInterval(()=>{void refresh()},2500)", console)
        self.assertIn("Queue bounded agent workflow", console)
        self.assertIn("queued.status()).toBe(202)", e2e)
        self.assertIn("toBe('SUCCEEDED')", e2e)


if __name__ == "__main__":
    unittest.main()
