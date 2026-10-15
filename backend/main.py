import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import db_manager
from app.core.storage import r2_storage, LOCAL_UPLOAD_DIR
from app.api.v1.api import api_router

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Handles startup and shutdown events for the application database connections.
    """
    # Startup actions
    await db_manager.connect_to_db()
    yield
    # Shutdown actions
    await db_manager.close_db_connection()


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Backend API Ecosystem for the KalaSetu Traditional Art Platform.",
    version="1.0.0",
    lifespan=lifespan
)

# CORS Configuration
# Allow local React Native Metro bundler/simulators and other client interfaces
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restrict in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API Router
app.include_router(api_router, prefix=settings.API_V1_STR)

# Serve locally stored uploads when Cloudflare R2 is not configured (development fallback)
if not r2_storage.is_configured:
    LOCAL_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=LOCAL_UPLOAD_DIR), name="uploads")


# Health Check
@app.get("/health", tags=["System Health"])
async def health_check():
    return {
        "status": "healthy",
        "project": settings.PROJECT_NAME,
        "database": "connected" if db_manager.db is not None else "disconnected"
    }


# Global Exception Handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception(f"Unhandled exception encountered: {exc}")
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "detail": f"Server Error: {str(exc)}",
            "error_message": str(exc)
        }
    )


if __name__ == "__main__":
    import uvicorn
    # Allow running directly via python main.py
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
