import argparse
import json
import sys
from pathlib import Path
from .core import illustrative_scenario, manifest_errors


def main():
    parser = argparse.ArgumentParser(description="BERTH offline fixture utilities")
    parser.add_argument("command", choices=["scenario", "validate-manifest"])
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    try:
        obj = json.loads(args.path.read_text(encoding="utf-8"))
        if args.command == "scenario":
            result = illustrative_scenario(obj)
        else:
            errors = manifest_errors(obj)
            result = {"semantic_errors": errors, "note": "Partial semantic checks only; JSON Schema validation is also required."}
            if errors:
                print(json.dumps(result, indent=2))
                return 1
        print(json.dumps(result, indent=2))
        return 0
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f"Invalid input: {exc}", file=sys.stderr)
        return 2

if __name__ == "__main__":
    sys.exit(main())
