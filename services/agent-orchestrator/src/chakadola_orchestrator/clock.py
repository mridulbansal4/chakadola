"""Injectable UTC clock so statutory timers (T+18h, 24h/48h, 3h) can be fast-forwarded in tests/demo."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta


class Clock:
    def __init__(self, fixed: datetime | None = None) -> None:
        self._fixed = fixed
        self._offset = timedelta(0)

    def now(self) -> datetime:
        base = self._fixed if self._fixed is not None else datetime.now(UTC)
        return base + self._offset

    def advance(self, hours: float = 0.0, minutes: float = 0.0) -> datetime:
        self._offset += timedelta(hours=hours, minutes=minutes)
        return self.now()

    def reset(self) -> tuple[datetime, timedelta]:
        cleared = self._offset
        self._offset = timedelta(0)
        return self.now(), cleared

    @property
    def offset_hours(self) -> float:
        return self._offset.total_seconds() / 3600.0


def iso(dt: datetime) -> str:
    return dt.astimezone(UTC).isoformat().replace("+00:00", "Z")
