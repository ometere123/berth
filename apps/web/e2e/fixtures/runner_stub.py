"""Local-only BERTH runner fixture; deliberately has no model/provider client."""

from __future__ import annotations

import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "apps" / "runner"))

from berth.planner import Job, Problem, Window, plan
from berth.simulation import simulate
from berth_runner.acceptance import evaluate_acceptance_criteria


TOKEN = os.environ["BERTH_RUNNER_TOKEN"]
EVENTS = Path(os.environ["BERTH_FIXTURE_RUNNER_EVENT_FILE"])


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_args):
        return

    def send_json(self, body, status=200):
        encoded = json.dumps(body, separators=(",", ":")).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

    def do_GET(self):
        if self.path == "/healthz":
            return self.send_json({"ok": True, "service": "berth-fixture-runner", "mode": "FIXTURE"})
        return self.send_json({"detail": "not found"}, 404)

    def do_POST(self):
        if self.headers.get("Authorization") != f"Bearer {TOKEN}":
            return self.send_json({"detail": "unauthorized"}, 401)
        size = int(self.headers.get("Content-Length", "0"))
        body = json.loads(self.rfile.read(size) or b"{}")
        # The event log intentionally excludes questions, prompts and outputs.
        with EVENTS.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps({"path": self.path, "job_id": body.get("job_id")}) + "\n")
        if self.path == "/internal/execute":
            output = {
                "answer": "Fixture result; no provider request or inference occurred.",
                "citations": ["berth:planning:v1"],
                "caveats": ["Synthetic integration evidence only."],
                "unknowns": [],
            }
            criteria_checks = evaluate_acceptance_criteria(
                body.get("adapter_id", "docs-assistance"),
                body.get("acceptance_criteria", []),
                output,
                registered_tools=("lookup_berth_reference",),
            )
            return self.send_json({
                "mode": "FIXTURE",
                "provider": "TEST_FIXTURE",
                "configured_model": body.get("model", "FIXTURE"),
                "actual_model": None,
                "sdk_version": "0.1.27",
                "output": output,
                "quality_checks": [
                    {"check": "typed_output", "outcome": "PASS"},
                    {"check": "bundled_source_citation", "outcome": "PASS"},
                    {"check": "citation_is_in_reviewed_corpus", "outcome": "PASS"},
                    *[{"check": item["check_id"], "criterion": item["criterion"], "outcome": item["outcome"]} for item in criteria_checks],
                ],
                "acceptance_criteria_checks": criteria_checks,
            })
        if self.path == "/internal/plan":
            problem = Problem(
                body["horizon"],
                body["concurrency"],
                tuple(Job(**item) for item in body["jobs"]),
                tuple(Window(**item) for item in body["windows"]),
            )
            return self.send_json(plan(problem))
        if self.path == "/internal/simulate":
            body["outage"] = [tuple(item) for item in body.get("outage", [])]
            return self.send_json(simulate(**body))
        return self.send_json({"detail": "not found"}, 404)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8877), Handler).serve_forever()
