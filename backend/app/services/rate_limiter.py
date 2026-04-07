"""Simple in-memory token-bucket rate limiter.

Per-key bucket with refill. Suitable for single-process deployments. For
multi-worker production, replace with Redis-backed implementation. Thread-safe
for asyncio (single event loop).
"""
import time
from dataclasses import dataclass


@dataclass
class _Bucket:
    tokens: float
    updated_at: float


class RateLimiter:
    def __init__(self, capacity: int, refill_per_second: float) -> None:
        self.capacity = capacity
        self.refill = refill_per_second
        self._buckets: dict[str, _Bucket] = {}

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        bucket = self._buckets.get(key)
        if bucket is None:
            bucket = _Bucket(tokens=self.capacity - 1, updated_at=now)
            self._buckets[key] = bucket
            return True
        # Refill
        elapsed = now - bucket.updated_at
        bucket.tokens = min(self.capacity, bucket.tokens + elapsed * self.refill)
        bucket.updated_at = now
        if bucket.tokens >= 1:
            bucket.tokens -= 1
            return True
        return False


# Webhook: 30 req/s per channel_id, burst 60
webhook_limiter = RateLimiter(capacity=60, refill_per_second=30)
