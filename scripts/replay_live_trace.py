#!/usr/bin/env python3
"""Replay one signed production trace against the published baseline rules."""
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from berth.benchmark_replay import replay_live_trace

receipt = json.loads((ROOT / "evidence/live/openminion-run-4e3be0b2-receipt.json").read_text())
trust = json.loads((ROOT / "docs/BERTH_RECEIPT_TRUST.json").read_text())
plan = json.loads((ROOT / "evidence/live/production-capacity-plan-20261218.json").read_text())
result = replay_live_trace(receipt, trust, plan)
path = ROOT / "evidence/live/real-trace-replay-20261218.json"
path.write_text(json.dumps(result, indent=2) + "\n")
print(f"wrote {path.relative_to(ROOT)}; all strategies admit={all(x['admitted'] == 1 for x in result['results'])}")
