import logging
import secrets
from pathlib import Path
from typing import Literal, Optional

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger(__name__)

BACKEND_DIR = Path(__file__).resolve().parents[2]

# Values that must never be accepted as a signing key outside dev.
_WEAK_SECRETS = {
    "",
    "changeme",
    "secret",
    "supersecretjwtkeyforlocaldevelopment",
    "generate_a_random_32_byte_hex_string",
}


class Settings(BaseSettings):
    """Process configuration read from environment variables and backend/.env.

    Business rules that admins can change (commission, GST, hold days...) are NOT here.
    They live in the `settings` collection: see app/services/settings.py.
    """

    ENV: Literal["dev", "staging", "prod"] = "dev"
    LOG_LEVEL: str = "INFO"
    PROJECT_NAME: str = "KalaSetu API"
    API_V1_STR: str = "/api/v1"

    MONGODB_URL: str = "mongodb://localhost:27017"
    MONGODB_DB_NAME: str = "kalasetu"

    JWT_SECRET_KEY: str = ""
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:8081,http://localhost:19006,http://localhost:8082"
    PUBLIC_BASE_URL: str = ""

    ADMIN_BOOTSTRAP_NAME: str = "Super Admin"
    ADMIN_BOOTSTRAP_EMAIL: str = ""
    ADMIN_BOOTSTRAP_PASSWORD: str = ""

    OTP_MODE: Literal["test", "combirds"] = "test"
    OTP_EXPIRE_SECONDS: int = 300
    OTP_RESEND_SECONDS: int = 30
    OTP_MAX_ATTEMPTS: int = 5
    OTP_MAX_SENDS_PER_HOUR: int = 5
    COMBIRDS_BASE_URL: str = "https://smsapi.edumarcsms.com/api/v1/sendsms"
    COMBIRDS_API_KEY: str = ""
    COMBIRDS_SENDER_ID: str = ""
    COMBIRDS_TEMPLATE_ID: str = ""
    COMBIRDS_MESSAGE_TEMPLATE: str = "Your KalaSetu verification code is {code}. It is valid for 5 minutes."

    RAZORPAY_MODE: Literal["mock", "live"] = "mock"
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""

    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_MB: int = 10
    MIN_ARTWORK_LONG_SIDE_PX: int = 1200

    R2_ACCOUNT_ID: Optional[str] = None
    R2_BUCKET_NAME: Optional[str] = None
    R2_ACCESS_KEY_ID: Optional[str] = None
    R2_SECRET_ACCESS_KEY: Optional[str] = None
    R2_ENDPOINT: Optional[str] = None
    R2_PUBLIC_URL: Optional[str] = None

    JOBS_INTERVAL_SECONDS: int = 300  # 0 turns the in-process loop off (serverless hosts)
    CRON_SECRET: str = ""  # enables GET /api/v1/cron/jobs (Vercel Cron)

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @model_validator(mode="after")
    def _check_secrets(self) -> "Settings":
        if self.JWT_SECRET_KEY.strip() in _WEAK_SECRETS or len(self.JWT_SECRET_KEY) < 32:
            if self.ENV != "dev":
                raise ValueError(
                    "JWT_SECRET_KEY is missing or too weak. Set a random value of at least 32 characters."
                )
            self.JWT_SECRET_KEY = secrets.token_urlsafe(48)
            logger.warning(
                "JWT_SECRET_KEY is not set; generated a temporary key because ENV=dev. "
                "Every token becomes invalid when the server restarts."
            )
        if self.ENV != "dev" and self.OTP_MODE == "test":
            logger.warning("OTP_MODE=test outside dev: any phone can sign in with 123456.")
        if self.RAZORPAY_MODE == "live" and not (self.RAZORPAY_KEY_ID and self.RAZORPAY_KEY_SECRET):
            raise ValueError("RAZORPAY_MODE=live needs RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.")
        return self

    @property
    def is_dev(self) -> bool:
        return self.ENV == "dev"

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def upload_dir(self) -> Path:
        path = Path(self.UPLOAD_DIR)
        return path if path.is_absolute() else BACKEND_DIR / path

    @property
    def r2_endpoint(self) -> Optional[str]:
        if self.R2_ENDPOINT:
            return self.R2_ENDPOINT
        if self.R2_ACCOUNT_ID:
            return f"https://{self.R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
        return None

    @property
    def r2_enabled(self) -> bool:
        return all(
            [
                self.R2_BUCKET_NAME,
                self.R2_ACCESS_KEY_ID,
                self.R2_SECRET_ACCESS_KEY,
                self.r2_endpoint,
                self.R2_PUBLIC_URL,
            ]
        )


settings = Settings()
