"""File uploads: validated, then stored on Cloudflare R2 (when every R2_* var is set) or local disk.

Local files are served by main.py at /uploads/<key>.
"""

import asyncio
import io
import logging
import uuid
from dataclasses import dataclass
from typing import Literal, Optional

from PIL import Image, UnidentifiedImageError

from app.core.config import settings
from app.core.errors import AppError, bad_request

logger = logging.getLogger(__name__)

UploadKind = Literal["artwork", "avatar", "document", "claim", "support", "review", "packing", "story", "content"]

IMAGE_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
PDF_TYPE = {"application/pdf": "pdf"}
# Which content types each kind accepts. Documents (verification) may also be PDFs.
ALLOWED: dict[str, dict[str, str]] = {
    "document": {**IMAGE_TYPES, **PDF_TYPE},
    "support": {**IMAGE_TYPES, **PDF_TYPE},
}
_PIL_FORMATS = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}


@dataclass
class StoredFile:
    key: str
    url: str
    contentType: str
    size: int
    width: Optional[int] = None
    height: Optional[int] = None


def _inspect_image(data: bytes) -> tuple[str, int, int]:
    """Return (content type, width, height) from the bytes themselves, not the client's claim."""
    try:
        with Image.open(io.BytesIO(data)) as img:
            fmt = img.format
            width, height = img.size
            img.verify()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise bad_request("The file is not a readable image.", code="invalid_image")
    if fmt not in _PIL_FORMATS:
        raise AppError(415, "unsupported_media_type", "Use a JPEG, PNG or WebP image.")
    return _PIL_FORMATS[fmt], width, height


def validate_upload(data: bytes, declared_type: Optional[str], kind: str) -> tuple[str, str, Optional[int], Optional[int]]:
    """Check size and type. Returns (content type, extension, width, height)."""
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    if not data:
        raise bad_request("The file is empty.", code="empty_file")
    if len(data) > max_bytes:
        raise AppError(413, "payload_too_large", f"Files must be {settings.MAX_UPLOAD_MB} MB or smaller.")

    allowed = ALLOWED.get(kind, IMAGE_TYPES)
    if declared_type == "application/pdf" or data[:5] == b"%PDF-":
        if "application/pdf" not in allowed:
            raise AppError(415, "unsupported_media_type", "Use a JPEG, PNG or WebP image.")
        if data[:5] != b"%PDF-":
            raise bad_request("The file is not a valid PDF.", code="invalid_pdf")
        return "application/pdf", "pdf", None, None

    content_type, width, height = _inspect_image(data)
    if kind == "artwork" and max(width, height) < settings.MIN_ARTWORK_LONG_SIDE_PX:
        raise bad_request(
            f"Artwork photos need at least {settings.MIN_ARTWORK_LONG_SIDE_PX} px on the long side "
            f"(this one is {max(width, height)} px).",
            code="image_too_small",
        )
    return content_type, IMAGE_TYPES[content_type], width, height


class StorageBackend:
    def __init__(self) -> None:
        self._client = None
        if settings.r2_enabled:
            import boto3
            from botocore.config import Config

            self._client = boto3.client(
                "s3",
                aws_access_key_id=settings.R2_ACCESS_KEY_ID,
                aws_secret_access_key=settings.R2_SECRET_ACCESS_KEY,
                endpoint_url=settings.r2_endpoint,
                region_name="auto",
                config=Config(signature_version="s3v4"),
            )
            logger.info("Uploads go to Cloudflare R2 bucket %s.", settings.R2_BUCKET_NAME)
        else:
            logger.info("Uploads are stored locally in %s and served at /uploads.", settings.upload_dir)

    @property
    def uses_r2(self) -> bool:
        return self._client is not None

    async def put(self, key: str, data: bytes, content_type: str, base_url: str) -> str:
        if self._client:
            await asyncio.to_thread(
                self._client.put_object,
                Bucket=settings.R2_BUCKET_NAME,
                Key=key,
                Body=data,
                ContentType=content_type,
                CacheControl="public, max-age=31536000, immutable",
            )
            return f"{settings.R2_PUBLIC_URL.rstrip('/')}/{key}"

        path = settings.upload_dir / key
        await asyncio.to_thread(path.parent.mkdir, parents=True, exist_ok=True)
        await asyncio.to_thread(path.write_bytes, data)
        # Relative to the API origin: the client resolves it against the base URL
        # it already uses, so uploads work on any host/IP (not a baked-in one).
        return f"/uploads/{key}"


storage = StorageBackend()


async def store_upload(data: bytes, declared_type: Optional[str], kind: str, owner_id: str, base_url: str) -> StoredFile:
    content_type, ext, width, height = validate_upload(data, declared_type, kind)
    # Server-generated key only: nothing from the client's filename reaches the path.
    key = f"{kind}/{owner_id}/{uuid.uuid4().hex}.{ext}"
    try:
        url = await storage.put(key, data, content_type, base_url)
    except Exception:
        logger.exception("Storage write failed for %s", key)
        raise AppError(502, "storage_failed", "The file could not be saved. Please try again.")
    return StoredFile(key=key, url=url, contentType=content_type, size=len(data), width=width, height=height)
