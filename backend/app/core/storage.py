import asyncio
import logging
from pathlib import Path
from typing import Optional
import boto3
from botocore.config import Config
from botocore.exceptions import ClientError
from app.core.config import settings

logger = logging.getLogger(__name__)

# Local fallback directory (backend/uploads), served at /uploads when R2 is not configured
LOCAL_UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads"


class CloudflareR2Storage:
    def __init__(self):
        self.bucket_name = settings.R2_BUCKET_NAME
        self.public_url = settings.R2_PUBLIC_URL
        self.client = None

        self.endpoint = settings.R2_ENDPOINT
        if not self.endpoint and settings.R2_ACCOUNT_ID:
            self.endpoint = f"https://{settings.R2_ACCOUNT_ID}.r2.cloudflarestorage.com"

        has_credentials = all([
            settings.R2_ACCESS_KEY_ID,
            settings.R2_SECRET_ACCESS_KEY,
            self.endpoint
        ])
        
        is_placeholder = False
        if has_credentials:
            is_placeholder = (
                "your_cloudflare" in settings.R2_ACCESS_KEY_ID
                or "your_cloudflare" in settings.R2_SECRET_ACCESS_KEY
                or "your-cloudflare" in str(self.endpoint)
            )

        if has_credentials and not is_placeholder:
            logger.info("Initializing Cloudflare R2 Client...")
            # R2 requires signature_version='s3v4'
            self.client = boto3.client(
                "s3",
                aws_access_key_id=settings.R2_ACCESS_KEY_ID,
                aws_secret_access_key=settings.R2_SECRET_ACCESS_KEY,
                endpoint_url=self.endpoint,
                region_name="auto",
                config=Config(signature_version="s3v4")
            )
            logger.info("Cloudflare R2 Client initialized successfully.")
        else:
            logger.warning(
                "Cloudflare R2 credentials missing or placeholder values detected. "
                f"Uploads will be saved locally to {LOCAL_UPLOAD_DIR} and served at /uploads."
            )

    @property
    def is_configured(self) -> bool:
        return bool(self.client and self.bucket_name)

    async def upload_file(
        self,
        file_bytes: bytes,
        file_name: str,
        content_type: str,
        base_url: str
    ) -> str:
        """
        Asynchronously uploads a file to Cloudflare R2, or to the local
        uploads directory when R2 is not configured (development fallback).
        Returns the public URL of the uploaded object.
        base_url is the API's own URL as seen by the client (used for local files).
        """
        if not self.is_configured:
            return await self._save_locally(file_bytes, file_name, base_url)


        # Execute blocking boto3 upload inside a thread pool
        def _upload():
            try:
                self.client.put_object(
                    Bucket=self.bucket_name,
                    Key=file_name,
                    Body=file_bytes,
                    ContentType=content_type
                )
                
                # Construct public url
                base_url = (
                    self.public_url.rstrip("/")
                    if self.public_url
                    else f"{self.endpoint}/{self.bucket_name}"
                )
                return f"{base_url}/{file_name}"
            except ClientError as e:
                logger.error(f"Failed to upload file to Cloudflare R2: {e}")
                raise e

        return await asyncio.to_thread(_upload)

    async def _save_locally(self, file_bytes: bytes, file_name: str, base_url: str) -> str:
        def _write():
            LOCAL_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
            (LOCAL_UPLOAD_DIR / file_name).write_bytes(file_bytes)

        await asyncio.to_thread(_write)
        return f"{base_url.rstrip('/')}/uploads/{file_name}"


r2_storage = CloudflareR2Storage()
