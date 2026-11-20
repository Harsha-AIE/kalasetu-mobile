import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.v1.api import api_router
from app.core.config import settings
from app.core.database import db_manager, ensure_indexes
from app.core.errors import register_error_handlers
from app.services.admins import ensure_bootstrap_admin
from app.services.jobs import jobs_loop
from app.services.settings import ensure_settings
from app.services.storage import storage

logging.basicConfig(
    level=settings.LOG_LEVEL.upper(),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("kalasetu")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await db_manager.connect()
    db = db_manager.db
    await ensure_indexes(db)
    await ensure_settings(db)
    await ensure_bootstrap_admin(db)
    jobs_task = asyncio.create_task(jobs_loop(db))
    logger.info("KalaSetu API ready (ENV=%s, OTP_MODE=%s, RAZORPAY_MODE=%s).", settings.ENV, settings.OTP_MODE, settings.RAZORPAY_MODE)
    yield
    jobs_task.cancel()
    with suppress(asyncio.CancelledError):
        await jobs_task
    await db_manager.close()


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="API for the KalaSetu consumer app, artist app, website and admin panel.",
    version="2.0.0",
    lifespan=lifespan,
)

register_error_handlers(app)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    # In dev, also allow Expo web / Next dev servers on localhost or the LAN, on any port.
    allow_origin_regex=r"^http://(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)(:\d+)?$" if settings.is_dev else None,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(api_router, prefix=settings.API_V1_STR)

# if not storage.uses_r2:
#     # Read-only on serverless hosts (Vercel): the bundled uploads/seed folder is served as is.
#     with suppress(OSError):
#         settings.upload_dir.mkdir(parents=True, exist_ok=True)
#     if settings.upload_dir.is_dir():
#         app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")
#     else:
#         logger.warning("Upload folder %s is missing; /uploads is not served.", settings.upload_dir)
# Serve local seed images even when Cloudflare R2 is enabled.
seed_dir = settings.upload_dir / "seed"

with suppress(OSError):
    seed_dir.mkdir(parents=True, exist_ok=True)

if seed_dir.is_dir():
    app.mount(
        "/uploads/seed",
        StaticFiles(directory=str(seed_dir)),
        name="seed_images",
    )
else:
    logger.warning(
        "Seed images directory %s is missing.",
        seed_dir
    )

@app.get("/health", tags=["System"])
async def health():
    db_ok = False
    if db_manager.client is not None:
        with suppress(Exception):
            await db_manager.client.admin.command("ping")
            db_ok = True
    return {"status": "ok" if db_ok else "degraded", "env": settings.ENV, "database": "connected" if db_ok else "disconnected"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=settings.is_dev)
