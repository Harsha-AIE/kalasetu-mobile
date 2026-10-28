"""Scheduled jobs entry point for hosts without a long-running process (Vercel Cron).

Vercel calls GET /api/v1/cron/jobs with "Authorization: Bearer <CRON_SECRET>". On such hosts set
JOBS_INTERVAL_SECONDS=0 so the in-process loop in main.py stays off. Disabled when CRON_SECRET is empty.
"""

import hmac

from fastapi import APIRouter, Depends, Header
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.config import settings
from app.core.database import get_db
from app.core.errors import not_found, unauthorized
from app.services.jobs import run_jobs_once

router = APIRouter()


@router.get("/jobs", response_model=dict[str, int], summary="Run hold-release and order-completion jobs (cron)")
async def run_jobs(authorization: str = Header(default=""), db: AsyncIOMotorDatabase = Depends(get_db)):
    if not settings.CRON_SECRET:
        raise not_found("Route")
    if not hmac.compare_digest(authorization, f"Bearer {settings.CRON_SECRET}"):
        raise unauthorized("Invalid cron secret.")
    return await run_jobs_once(db)
