"""Compile declared quota policies into the planner's integer start windows.

Timestamps are explicit instants. Never derive a provider cap or past usage
from a dashboard snapshot. The caller must supply complete, accounted usage
(including applicable holds) before the planning epoch.
"""
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
import re
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from .planner import Window


@dataclass(frozen=True)
class QuotaPolicy:
    dimension: str
    cap: int
    basis: str
    timezone: str | None = None
    rolling_seconds: int | None = None


@dataclass(frozen=True)
class PriorUsage:
    dimension: str
    timestamp: str
    amount: int


def _instant(value: str) -> datetime:
    if not isinstance(value, str) or not re.fullmatch(
        r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,6})?(?:Z|[+-][0-9]{2}:[0-9]{2})",
        value,
    ) or value.endswith("-00:00"):
        raise ValueError("timestamps require a known UTC offset")
    return datetime.fromisoformat(value).astimezone(UTC)


def _calendar_boundary(day: date, zone: ZoneInfo) -> datetime:
    naive = datetime.combine(day, time())
    candidates = set()
    for fold in (0, 1):
        candidate = naive.replace(tzinfo=zone, fold=fold).astimezone(UTC)
        if candidate.astimezone(zone).replace(tzinfo=None) == naive:
            candidates.add(candidate)
    if len(candidates) != 1:
        raise ValueError("calendar reset is ambiguous or missing in the declared timezone")
    return candidates.pop()


def _first_date(day: date, basis: str) -> date:
    if basis == "CALENDAR_WEEK":
        return day - timedelta(days=day.weekday())
    if basis == "CALENDAR_MONTH":
        return day.replace(day=1)
    return day


def _next_date(day: date, basis: str) -> date:
    if basis == "CALENDAR_MONTH":
        return (day.replace(day=28) + timedelta(days=4)).replace(day=1)
    return day + timedelta(days=7 if basis == "CALENDAR_WEEK" else 1)


def compile_windows(
    *, epoch: str, slot_seconds: int, horizon: int,
    policies: tuple[QuotaPolicy, ...], prior_usage: tuple[PriorUsage, ...],
) -> tuple[Window, ...]:
    """Produce bounded model windows without consulting external services.

    Calendar quotas reset on local midnight (weeks start Monday); rolling
    intervals use (instant - duration, instant] and are checked at every
    possible start. Adjacent calendar windows use [start, end). Job
    envelopes are charged at the discrete start instant, as in the planner.
    """
    if type(horizon) is not int or not 1 <= horizon <= 512:
        raise ValueError("invalid quota planning horizon")
    if type(slot_seconds) is not int or not 1 <= slot_seconds <= 86_400:
        raise ValueError("invalid quota slot length")
    if not 1 <= len(policies) <= 100 or len(prior_usage) > 4000:
        raise ValueError("quota input exceeds bounded size")
    try:
        origin = _instant(epoch)
        if not 1900 <= origin.year <= 9000:
            raise ValueError("planning epoch outside supported range")
        step = timedelta(seconds=slot_seconds)
        slots = [origin + step * index for index in range(horizon)]
        history: dict[str, list[tuple[datetime, int]]] = {}
        for row in prior_usage:
            when = _instant(row.timestamp)
            if (not row.dimension or type(row.amount) is not int
                    or not 0 <= row.amount <= 10_000_000 or when >= origin):
                raise ValueError("prior usage must be bounded and precede the planning epoch")
            history.setdefault(row.dimension, []).append((when, row.amount))
        compiled: list[Window] = []
        for policy in policies:
            if (not policy.dimension or type(policy.cap) is not int
                    or not 0 <= policy.cap <= 10_000_000):
                raise ValueError("invalid declared quota cap")
            events = history.get(policy.dimension, ())
            if policy.basis == "ROLLING":
                span = policy.rolling_seconds
                if policy.timezone is not None or type(span) is not int or not 1 <= span <= 366 * 86_400:
                    raise ValueError("rolling quota requires an elapsed duration, not a timezone")
                if len(compiled) + horizon > 1000:
                    raise ValueError("too many compiled quota windows")
                duration = timedelta(seconds=span)
                for index, instant in enumerate(slots):
                    lower = instant - duration
                    first = max(0, index - (span - 1) // slot_seconds)
                    used = sum(amount for when, amount in events if lower < when <= instant)
                    compiled.append(Window(policy.dimension, first, index + 1, policy.cap, used))
            elif policy.basis in ("CALENDAR_DAY", "CALENDAR_WEEK", "CALENDAR_MONTH"):
                if not policy.timezone or policy.rolling_seconds is not None:
                    raise ValueError("calendar quota requires an IANA timezone, not a rolling duration")
                zone = ZoneInfo(policy.timezone)
                days = [_first_date(slot.astimezone(zone).date(), policy.basis) for slot in slots]
                lo = 0
                while lo < horizon:
                    day = days[lo]
                    hi = lo + 1
                    while hi < horizon and days[hi] == day:
                        hi += 1
                    start = _calendar_boundary(day, zone)
                    end = _calendar_boundary(_next_date(day, policy.basis), zone)
                    if not start <= slots[lo] <= slots[hi - 1] < end:
                        raise ValueError("inconsistent calendar quota boundary")
                    if len(compiled) >= 1000:
                        raise ValueError("too many compiled quota windows")
                    used = sum(amount for when, amount in events if start <= when < end)
                    compiled.append(Window(policy.dimension, lo, hi, policy.cap, used))
                    lo = hi
            else:
                raise ValueError("unknown quota window basis")
        return tuple(compiled)
    except (ZoneInfoNotFoundError, OverflowError) as exc:
        raise ValueError("invalid quota timezone or timestamp range") from exc
