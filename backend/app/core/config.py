import os
from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # MongoDB Configs
    MONGODB_URL: str = "mongodb://localhost:27017"
    MONGODB_DB_NAME: str = "kalasetu"

    # JWT Security Configs
    JWT_SECRET_KEY: str = "supersecretjwtkeyforlocaldevelopment"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 11520

    # Cloudflare R2 Configs (S3 compatible)
    R2_BUCKET_NAME: Optional[str] = None
    R2_ACCESS_KEY_ID: Optional[str] = None
    R2_SECRET_ACCESS_KEY: Optional[str] = None
    R2_ACCOUNT_ID: Optional[str] = None
    R2_ENDPOINT: Optional[str] = None
    R2_PUBLIC_URL: Optional[str] = None

    # App Settings
    API_V1_STR: str = "/api/v1"
    PROJECT_NAME: str = "KalaSetu API Portal"

    # Pydantic Settings Configuration
    model_config = SettingsConfigDict(
        env_file=os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), ".env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()
