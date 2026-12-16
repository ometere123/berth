"""Deterministic, bounded acceptance predicates for BERTH workload outputs.

Natural-language intent guides the agent. Acceptance criteria must use this
small, explicit predicate vocabulary (or a documented legacy template) so a
model cannot declare its own work acceptable. Unsupported criteria fail
closed before inference at the control plane and remain UNSUPPORTED if a
runner is called directly.
"""
from __future__ import annotations

from typing import Any


SOURCE_IDS = {
    "berth:planning:v1",
    "berth:evidence:v1",
    "berth:execution:v1",
    "berth:privacy:v1",
    "berth:release:v1",
    "berth:incident:v1",
    "berth:scope:v1",
}

SCALAR_FIELDS = {
    "docs-assistance": {"answer"},
    "release-brief": {"compatibility_verdict", "summary"},
    "incident-intake": {"title", "summary", "reported_impact", "severity"},
}
ARRAY_FIELDS = {
    "docs-assistance": {"citations", "caveats", "unknowns"},
    "release-brief": {"compatibility_impacts", "blockers", "unknowns", "citations"},
    "incident-intake": {
        "affected_services", "timeline", "missing_facts",
        "recommended_investigation", "citations",
    },
}
TYPED_FIELDS = {
    "docs-assistance": {"answer", "citations", "caveats", "unknowns"},
    "release-brief": {
        "compatibility_verdict", "summary", "compatibility_impacts",
        "blockers", "unknowns", "citations",
    },
    "incident-intake": {
        "title", "summary", "severity", "affected_services", "reported_impact",
        "timeline", "missing_facts", "recommended_investigation", "citations",
    },
}

LEGACY_RULES = {
    "docs-assistance": {
        "use only reviewed berth references": "citation:valid",
        "cite a valid source id": "citation:valid",
        "cite a valid reference source id": "citation:valid",
        "cite a source id returned by the reference tool": "citation:valid",
        "return the typed workload schema": "schema:typed",
        "state unsupported information as unknown": "uncertainty:explicit",
        "state unknown information explicitly": "uncertainty:explicit",
    },
    "release-brief": {
        "return a structured compatibility verdict":
            "field:compatibility_verdict:one_of:SUPPORTED|CONDITIONAL|INCOMPATIBLE|UNKNOWN",
        "cite the reviewed release reference": "citation:berth:release:v1",
        "list unsupported claims as unknown": "array:unknowns:present",
    },
    "incident-intake": {
        "return structured incident fields": "schema:typed",
        "keep missing facts explicit": "array:missing_facts:nonempty",
        "recommend investigation without executing remediation": "incident:safe-investigation",
    },
}


def _normalized_rule(adapter_id: str, criterion: str) -> str | None:
    if not isinstance(criterion, str):
        return None
    raw = criterion.strip()
    legacy = LEGACY_RULES.get(adapter_id, {}).get(raw.casefold())
    if legacy:
        return legacy
    if raw in {"citation:valid", "uncertainty:explicit", "schema:typed"}:
        return raw
    if raw == "no-side-effects" and adapter_id == "incident-intake":
        return raw
    if raw.startswith("citation:"):
        return raw if raw[9:] in SOURCE_IDS else None
    parts = raw.split(":", 3)
    if len(parts) == 3 and parts[0] == "field":
        _, name, operation = parts
        if name not in SCALAR_FIELDS.get(adapter_id, set()):
            return None
        if operation == "present":
            return raw
    if len(parts) == 4 and parts[0] == "field":
        _, name, operation, value = parts
        if name not in SCALAR_FIELDS.get(adapter_id, set()) or not value.strip():
            return None
        if operation == "equals":
            return raw
        if operation == "one_of":
            values = value.split("|")
            if len(values) >= 2 and all(v.strip() for v in values):
                return raw
    if len(parts) == 3 and parts[0] == "array":
        _, name, operation = parts
        if name in ARRAY_FIELDS.get(adapter_id, set()) and operation in {"present", "nonempty"}:
            return raw
    if len(parts) == 4 and parts[0] == "array":
        _, name, operation, value = parts
        if name in ARRAY_FIELDS.get(adapter_id, set()) and operation == "contains" and value.strip():
            return raw
    if raw.startswith("text:"):
        text_parts = raw.split(":", 2)
        if len(text_parts) == 3 and text_parts[1] in {"contains", "excludes"} and text_parts[2].strip():
            return raw
    if raw == "incident:safe-investigation" and adapter_id == "incident-intake":
        return raw
    return None


def validate_acceptance_criteria(adapter_id: str, criteria: list[str]) -> list[str]:
    """Return normalized rules or raise before any provider inference is sent."""
    if adapter_id not in LEGACY_RULES or not isinstance(criteria, list) or not 1 <= len(criteria) <= 10:
        raise ValueError("invalid acceptance criteria")
    normalized = [_normalized_rule(adapter_id, item) for item in criteria]
    if any(rule is None for rule in normalized):
        raise ValueError("unsupported acceptance criterion; use a supported deterministic predicate")
    return [str(rule) for rule in normalized]


def _all_text(output: dict[str, Any]) -> str:
    return " ".join(
        str(output.get(key, ""))
        for key in (
            "answer", "summary", "title", "reported_impact", "compatibility_verdict",
            "compatibility_impacts", "blockers", "unknowns", "caveats",
            "affected_services", "timeline", "missing_facts", "recommended_investigation",
        )
    ).casefold()


def evaluate_acceptance_criteria(
    adapter_id: str,
    criteria: list[str],
    output: dict[str, Any],
    *,
    registered_tools: tuple[str, ...],
) -> list[dict[str, str]]:
    """Evaluate every user criterion independently against typed output."""
    try:
        rules = validate_acceptance_criteria(adapter_id, criteria)
    except ValueError:
        return [
            {"check_id": f"user-criterion-{i + 1}", "criterion": str(c), "outcome": "UNSUPPORTED", "reason": "unsupported_predicate"}
            for i, c in enumerate(criteria)
        ]

    citations = output.get("citations")
    all_citations_valid = (
        isinstance(citations, list)
        and bool(citations)
        and all(isinstance(item, str) and item in SOURCE_IDS for item in citations)
    )
    text = _all_text(output)
    results: list[dict[str, str]] = []
    for index, (criterion, rule) in enumerate(zip(criteria, rules), start=1):
        parts = rule.split(":", 3)
        passed = False
        if rule == "citation:valid":
            passed = all_citations_valid
        elif rule.startswith("citation:"):
            source = rule[len("citation:"):]
            passed = all_citations_valid and source in citations
        elif rule == "uncertainty:explicit":
            fields = ("missing_facts",) if adapter_id == "incident-intake" else ("unknowns", "caveats")
            passed = any(isinstance(output.get(k), list) and bool(output[k]) for k in fields)
        elif rule == "schema:typed":
            passed = TYPED_FIELDS[adapter_id] <= output.keys()
        elif rule == "no-side-effects":
            forbidden = {"actions", "commands", "remediations", "execution", "side_effects"}
            passed = set(registered_tools) == {"lookup_berth_reference"} and not (forbidden & output.keys())
        elif rule == "incident:safe-investigation":
            items = output.get("recommended_investigation")
            forbidden = {"actions", "commands", "remediations", "execution", "side_effects"}
            passed = (
                adapter_id == "incident-intake"
                and isinstance(items, list)
                and bool(items)
                and set(registered_tools) == {"lookup_berth_reference"}
                and not (forbidden & output.keys())
            )
        elif parts[0] == "field":
            _, name, op, value = parts if len(parts) == 4 else (*parts, "")
            actual = output.get(name)
            if op == "present":
                passed = isinstance(actual, str) and bool(actual.strip())
            elif op == "equals":
                passed = isinstance(actual, str) and actual.casefold() == value.casefold()
            elif op == "one_of":
                passed = isinstance(actual, str) and actual.casefold() in {v.strip().casefold() for v in value.split("|")}
        elif parts[0] == "array":
            _, name, op, value = parts if len(parts) == 4 else (*parts, "")
            actual = output.get(name)
            if op == "present":
                passed = isinstance(actual, list)
            elif op == "nonempty":
                passed = isinstance(actual, list) and bool(actual)
            elif op == "contains":
                passed = isinstance(actual, list) and any(value.casefold() in str(item).casefold() for item in actual)
        elif parts[0] == "text":
            _, op, value = rule.split(":", 2)
            passed = value.casefold() in text if op == "contains" else value.casefold() not in text
        results.append({
            "check_id": f"user-criterion-{index}",
            "criterion": criterion,
            "outcome": "PASS" if passed else "FAIL",
            "reason": "predicate_satisfied" if passed else "predicate_not_satisfied",
        })
    return results
