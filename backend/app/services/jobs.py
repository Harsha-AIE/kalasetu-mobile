"""Periodic background jobs, run in-process every JOBS_INTERVAL_SECONDS.

Jobs must be idempotent: with several API workers they may run concurrently.
"""

import asyncio
import logging
from typing import Awaitable, Callable

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.config import settings
from app.core.errors import AppError
from app.services import ledger, orders

logger = logging.getLogger(__name__)

Job = Callable[[AsyncIOMotorDatabase], Awaitable[int]]

JOBS: dict[str, Job] = {
    "complete_due_orders": orders.complete_due_orders,
    "release_due_entries": ledger.release_due_entries,
}


async def run_jobs_once(db: AsyncIOMotorDatabase) -> dict[str, int]:
    results: dict[str, int] = {}
    for name, job in JOBS.items():
        try:
            results[name] = await job(db)
        except AppError as exc:
            if exc.code != "not_implemented":
                logger.warning("Job %s failed: %s", name, exc.message)
        except Exception:
            logger.exception("Job %s crashed", name)
    return results


async def jobs_loop(db: AsyncIOMotorDatabase) -> None:
    interval = settings.JOBS_INTERVAL_SECONDS
    if interval <= 0:
        return
    while True:
        await asyncio.sleep(interval)
        await run_jobs_once(db)
