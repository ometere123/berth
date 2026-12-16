"""Conservative validation helpers for the handover's offline fixture format."""
from datetime import datetime

MAX_SAFE = 9007199254740991


def _timestamp(value):
    if not isinstance(value, str):
        raise ValueError("timestamp must be a string")
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError("invalid timestamp") from exc
    if parsed.utcoffset() is None:
        raise ValueError("timestamp requires an offset")
    return parsed


def metric_errors(metric):
    errors = []
    value, source, reason = metric.get("value"), metric.get("source"), metric.get("missing_reason")
    if value is not None and (type(value) is not int or not 0 <= value <= MAX_SAFE):
        errors.append("metric value must be a nonnegative safe integer or null")
    if source == "UNKNOWN" and (value is not None or not reason):
        errors.append("unknown metric requires null value and missing reason")
    if value is None and not reason:
        errors.append("missing value requires a reason")
    if source == "OBSERVED" and value is not None and not metric.get("evidence_refs"):
        errors.append("observed value requires evidence")
    return errors


def manifest_errors(manifest):
    errors = []
    recurrence = manifest.get("recurrence", {})
    kind, interval, cron = recurrence.get("kind"), recurrence.get("interval_ms"), recurrence.get("cron")
    if kind == "ONCE" and (interval is not None or cron is not None):
        errors.append("ONCE cannot specify interval or cron")
    elif kind == "INTERVAL" and (type(interval) is not int or interval <= 0 or cron is not None):
        errors.append("INTERVAL requires a positive interval and no cron")
    elif kind == "CRON" and (not isinstance(cron, str) or not cron.strip() or interval is not None):
        errors.append("CRON requires a cron expression and no interval")
    elif kind not in ("ONCE", "INTERVAL", "CRON"):
        errors.append("unknown recurrence kind")
    try:
        start = _timestamp(recurrence.get("start_at"))
        if recurrence.get("end_at") is not None and _timestamp(recurrence["end_at"]) <= start:
            errors.append("end must follow start")
    except ValueError as exc:
        errors.append(str(exc))
    from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
    try:
        ZoneInfo(recurrence.get("timezone", ""))
    except (ZoneInfoNotFoundError, ValueError, TypeError):
        errors.append("invalid IANA timezone")
    for metric in manifest.get("max_resources", []):
        errors.extend(metric_errors(metric))
    return errors


def illustrative_scenario(scenario):
    """One-dimensional example only; no scheduling or capacity claim."""
    if scenario.get("mode") != "SIMULATION":
        raise ValueError("only explicitly simulated scenarios are accepted")
    cap = scenario["assumptions"]["day_request_cap"]
    jobs = scenario["workloads"]
    def natural(x):
        return type(x) is int and 0 <= x <= MAX_SAFE
    if not natural(cap) or not isinstance(jobs, list) or len(jobs) > 10000:
        raise ValueError("invalid scenario")
    total = 0
    for job in jobs:
        count, per_run = job["planned_runs"], job["request_envelope_per_run"]
        if not natural(count) or not natural(per_run):
            raise ValueError("invalid workload values")
        total += count * per_run
        if total > MAX_SAFE:
            raise ValueError("scenario exceeds safe integer range")
    return {"mode": "SIMULATION", "requested_requests": total,
            "excess_requests": max(0, total - cap),
            "scope": "Illustrative calendar-day request count only; not real usage or capacity."}
