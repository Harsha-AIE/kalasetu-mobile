"""POST /storage/upload: authenticated uploads (any signed-in consumer, artist or admin)."""

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile

from app.api.deps import Principal, get_current_principal
from app.core.config import settings
from app.schemas.common import APIModel
from app.services.storage import UploadKind, store_upload

router = APIRouter()


class UploadResult(APIModel):
    url: str
    key: str
    filename: str  # kept for older clients; same as the last part of key
    contentType: str
    size: int
    width: int | None = None
    height: int | None = None


@router.post("/upload", response_model=UploadResult)
async def upload_file(
    request: Request,
    file: UploadFile = File(...),
    kind: UploadKind = Form("artwork"),
    principal: Principal = Depends(get_current_principal),
):
    """Multipart field `file`, optional field `kind`.

    Images (JPEG/PNG/WebP) for every kind; PDF also for `document` and `support`.
    `artwork` photos must be at least MIN_ARTWORK_LONG_SIDE_PX on the long side.
    """
    # Read one byte past the limit so oversize files are rejected without buffering everything.
    data = await file.read(settings.MAX_UPLOAD_MB * 1024 * 1024 + 1)
    stored = await store_upload(data, file.content_type, kind, principal.id, str(request.base_url))
    return UploadResult(**stored.__dict__, filename=stored.key.rsplit("/", 1)[-1])
