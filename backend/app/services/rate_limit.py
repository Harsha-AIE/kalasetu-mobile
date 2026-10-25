"""Tiny in-process rate limiter for public write endpoints (owner: BE-ADMIN).

Sliding window per (bucket, key). Good enough for one API process; behind several workers each
keeps its own window, which still caps abuse per worker.
"""

import time
from collections import deque

from app.core.errors import rate_limited

_hits: dict[tuple[str, str], deque] = {}


def check(bucket: str, key: str, limit: int, window_seconds: int, message: str = "Too many requests. Please wait a few minutes and try again.") -> None:
    now = time.monotonic()
    q = _hits.setdefault((bucket, key or "unknown"), deque())
    while q and q[0] <= now - window_seconds:
        q.popleft()
    if len(q) >= limit:
        raise rate_limited(message)
    q.append(now)
    if len(_hits) > 50_000:  # keep memory bounded
        for k in [k for k, v in _hits.items() if not v or v[-1] <= now - 3600]:
            _hits.pop(k, None)
