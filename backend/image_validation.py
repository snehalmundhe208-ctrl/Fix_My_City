import io
import os
from typing import Optional, Tuple

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_IMAGE_MIME_TO_FORMAT = {
    "image/jpeg": "JPEG",
    "image/jpg": "JPEG",
    "image/png": "PNG",
    "image/webp": "WEBP",
}
FORMAT_TO_EXTENSION = {
    "JPEG": ".jpg",
    "PNG": ".png",
    "WEBP": ".webp",
}
FORMAT_TO_MIME = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
}


def _get_max_upload_bytes() -> int:
    raw_mb = (os.getenv("MAX_UPLOAD_MB") or "5").strip()
    try:
        mb = float(raw_mb)
    except ValueError:
        mb = 5.0
    if mb <= 0:
        mb = 5.0
    return int(mb * 1024 * 1024)


def _detect_image_magic_format(data: bytes) -> Optional[str]:
    if data.startswith(b"\xff\xd8\xff"):
        return "JPEG"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "PNG"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "WEBP"
    return None


async def validate_and_sanitize_image_bytes(upload_file: UploadFile) -> Tuple[bytes, str, str]:
    """Validate JPG/PNG/WEBP upload size, MIME, magic header, decode image, and strip EXIF in memory."""
    ext = os.path.splitext(upload_file.filename or "")[1].lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file extension. Only JPG, PNG, and WEBP images are allowed.",
        )

    declared_mime = (upload_file.content_type or "").split(";")[0].strip().lower()
    expected_format = ALLOWED_IMAGE_MIME_TO_FORMAT.get(declared_mime)
    if not expected_format:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file content-type. Only JPG, PNG, and WEBP images are allowed.",
        )

    max_bytes = _get_max_upload_bytes()
    chunks = []
    total_bytes = 0
    while True:
        chunk = await upload_file.read(1024 * 1024)
        if not chunk:
            break
        total_bytes += len(chunk)
        if total_bytes > max_bytes:
            max_mb_display = max_bytes / (1024 * 1024)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Image file too large. Maximum allowed size is {max_mb_display:g} MB.",
            )
        chunks.append(chunk)

    raw_bytes = b"".join(chunks)
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )

    magic_format = _detect_image_magic_format(raw_bytes)
    if not magic_format or magic_format != expected_format:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image file header. File signature does not match declared JPG/PNG/WEBP content-type.",
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as verify_img:
            verify_img.verify()
            verified_format = verify_img.format
    except (UnidentifiedImageError, Exception) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Corrupted or invalid image file.",
        ) from exc

    if verified_format != magic_format or verified_format not in FORMAT_TO_EXTENSION:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Only valid JPG, PNG, and WEBP images are allowed.",
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            transposed = ImageOps.exif_transpose(img)
            if verified_format == "JPEG" and transposed.mode in ("RGBA", "LA", "P"):
                transposed = transposed.convert("RGB")
            elif transposed.mode == "P":
                transposed = transposed.convert("RGBA")

            clean_img = Image.new(transposed.mode, transposed.size)
            clean_img.putdata(list(transposed.getdata()))

            out_buffer = io.BytesIO()
            if verified_format == "JPEG":
                clean_img.save(out_buffer, format="JPEG", quality=90)
            elif verified_format == "PNG":
                clean_img.save(out_buffer, format="PNG")
            else:
                clean_img.save(out_buffer, format="WEBP", quality=90)
            return out_buffer.getvalue(), verified_format, FORMAT_TO_MIME[verified_format]
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to process uploaded image.",
        ) from exc
