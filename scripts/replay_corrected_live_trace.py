#!/usr/bin/env python3
"""Replay the corrected revision-3 live receipt against its saved plan evidence."""
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from berth.benchmark_replay import replay_live_trace

receipt = json.loads((ROOT / "evidence/live/openminion-run-af26ef07-receipt.json").read_text())
trust = json.loads((ROOT / "docs/BERTH_RECEIPT_TRUST.json").read_text())
plan = json.loads((ROOT / "evidence/live/production-capacity-plan-rev3-20261218.json").read_text())
result = replay_live_trace(receipt, trust, plan)
result["trace"]["receipt_id"] = "5703879a-10b4-4bd3-b770-1efb5fc9cced"
result["trace"]["profile_id"] = plan["live_workload"]["profile_id"]
result["trace"]["profile_version"] = plan["live_workload"]["profile_version"]
result["trace"]["profile_sample_count"] = plan["live_workload"]["sample_count"]
result["trace"]["profile_successful_sample_count"] = plan["live_workload"]["successful_sample_count"]
result["limitations"] = [
    "This is deterministic replay of one signed production success, not a new run or a statistically meaningful sample.",
    "The matched profile has two complete runs but only one successful sample; estimates remain provisional.",
    "Provider rolling quota was not readable at replay time; BERTH capacity is an internal grant model, not a Cortensor reservation.",
    "The one bounded schedule was pending when this replay artifact was prepared."
]
path = ROOT / "evidence/live/real-trace-replay-revision3-20261218.json"
path.write_text(json.dumps(result, indent=2) + "\n")
print(f"wrote {path.relative_to(ROOT)}; admission={[(x['strategy'], x['admitted']) for x in result['results']]}")
