import asyncio
import logging
from typing import Optional
import boto3
from botocore.config import Config
from botocore.exceptions import ClientError
from app.core.config import settings

logger = logging.getLogger(__name__)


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
                "File upload will run in mock fallback mode."
            )

    async def upload_file(
        self,
        file_bytes: bytes,
        file_name: str,
        content_type: str
    ) -> str:
        """
        Asynchronously uploads a file to Cloudflare R2.
        Returns the public URL of the uploaded object.
        """
        if not self.client or not self.bucket_name:
            raise RuntimeError("Cloudflare R2 storage client is not properly configured. Check .env settings.")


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


r2_storage = CloudflareR2Storage()
