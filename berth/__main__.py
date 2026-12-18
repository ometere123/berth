import argparse
import json
import sys
from pathlib import Path
from .core import illustrative_scenario, manifest_errors
from .counterfactual import minimum_cap_increase
from .planner import Job, Problem, Window
from .plan_evidence import verify_plan_evidence
from .receipts import verify_receipt_document


def main():
    parser = argparse.ArgumentParser(description="BERTH offline verification utilities")
    parser.add_argument("command", choices=["scenario", "validate-manifest", "verify-receipt", "verify-plan", "minimum-cap-increase"])
    parser.add_argument("path", type=Path)
    parser.add_argument("--trust-store", type=Path, help="out-of-band trusted Ed25519 keys in BERTH trust-store JSON format")
    args = parser.parse_args()
    try:
        obj = json.loads(args.path.read_text(encoding="utf-8"))
        if args.command == "scenario":
            result = illustrative_scenario(obj)
        elif args.command == "validate-manifest":
            errors = manifest_errors(obj)
            result = {"semantic_errors": errors, "note": "Partial semantic checks only; JSON Schema validation is also required."}
            if errors:
                print(json.dumps(result, indent=2))
                return 1
        elif args.command == "verify-plan":
            result = verify_plan_evidence(obj)
        elif args.command == "minimum-cap-increase":
            spec = obj["problem"]
            problem = Problem(
                spec["horizon"], spec["concurrency"],
                tuple(Job(**item) for item in spec["jobs"]),
                tuple(Window(**item) for item in spec["windows"]),
            )
            if not isinstance(obj["required_jobs"], list):
                raise ValueError("required_jobs must be a list")
            result = minimum_cap_increase(problem, obj["dimension"], tuple(obj["required_jobs"]), obj["maximum_increase"])
        else:
            envelope = obj.get("envelope") if isinstance(obj, dict) and "envelope" in obj else obj
            trust = json.loads(args.trust_store.read_text(encoding="utf-8")) if args.trust_store else None
            result = verify_receipt_document(envelope, trust)
        print(json.dumps(result, indent=2))
        return 0 if args.command != "verify-receipt" or result.get("authenticity") else 1
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f"Invalid input: {exc}", file=sys.stderr)
        return 2

if __name__ == "__main__":
    sys.exit(main())
