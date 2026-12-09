"""Per-device token-bucket rate limiter for SEC-03 ingestion protection."""

from __future__ import annotations

import threading
import time
from dataclasses import dataclass

from app.core.config import settings


@dataclass
class _Bucket:
    tokens: float
    last_refill: float


class DeviceRateLimiter:
    """Thread-safe token bucket limiting telemetry ingestion rate per device."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._buckets: dict[str, _Bucket] = {}

    def allow(self, device_id: str, now: float | None = None) -> tuple[bool, float]:
        """Consume one token for `device_id`.

        Returns:
            Tuple `(allowed, retry_after_seconds)`.
        """
        if not settings.telemetry_rate_limit_enabled:
            return True, 0.0

        rate = settings.telemetry_rate_limit_per_second
        burst = float(settings.telemetry_rate_burst)
        current = time.monotonic() if now is None else now

        with self._lock:
            bucket = self._buckets.get(device_id)
            if bucket is None:
                bucket = _Bucket(tokens=burst, last_refill=current)
                self._buckets[device_id] = bucket
            else:
                elapsed = max(0.0, current - bucket.last_refill)
                bucket.tokens = min(burst, bucket.tokens + elapsed * rate)
                bucket.last_refill = current

            if bucket.tokens >= 1.0:
                bucket.tokens -= 1.0
                return True, 0.0

            retry_after = max(0.1, (1.0 - bucket.tokens) / rate)
            return False, retry_after

    def reset(self) -> None:
        """Clear all rate-limit buckets (used by automated test fixtures)."""
        with self._lock:
            self._buckets.clear()


device_rate_limiter = DeviceRateLimiter()
