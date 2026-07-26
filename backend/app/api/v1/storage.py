import uuid
from fastapi import APIRouter, UploadFile, File, HTTPException, status
from app.core.storage import r2_storage

router = APIRouter()


@router.post("/upload")
async def upload_image_file(
    file: UploadFile = File(...)
):
    """
    Upload an image or attachment file directly to Cloudflare R2 storage.
    Returns the public URL of the uploaded resource.
    """
    # Verify file type is an image or valid attachment
    content_type = file.content_type
    if not content_type or not (
        content_type.startswith("image/")
        or content_type in ["application/pdf", "image/png", "image/jpeg"]
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file format. Please upload an image or PDF."
        )

    # Read bytes
    try:
        file_bytes = await file.read()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to read upload file: {e}"
        )

    # Generate a unique secure name
    ext = file.filename.split(".")[-1] if "." in file.filename else "jpg"
    unique_filename = f"{uuid.uuid4().hex}.{ext}"

    # Upload to Cloudflare R2 S3-Compatible bucket
    try:
        public_url = await r2_storage.upload_file(
            file_bytes=file_bytes,
            file_name=unique_filename,
            content_type=content_type
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Storage upload failed: {e}"
        )

    return {
        "filename": unique_filename,
        "url": public_url
    }
