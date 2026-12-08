"""Validasi isi file foto dan penyimpanannya ke disk."""
import os
import uuid
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from typing import Iterable

from PIL import Image

from app.core.config import settings
from app.core.exceptions import PayloadTooLargeError, UnprocessableError, UnsupportedMediaTypeError

MAX_BYTES = 10 * 1024 * 1024      # 10 MB per foto
MAX_PIXELS = 50_000_000           # 50 MP
ALLOWED_FORMATS = {"JPEG": ".jpg", "PNG": ".png"}

PUBLIC_PREFIX = "/uploads"        # URL publik, dipetakan ke settings.upload_dir
SUBDIR = "campaign_photos"


@dataclass(frozen=True)
class RawPhoto:
    """Foto yang sudah dibaca dari request (bytes dibaca sekali saja)."""
    filename: str
    data: bytes


def validate_image(photo: RawPhoto) -> str:
    """Periksa isi sebenarnya file (bukan ekstensinya). Kembalikan ekstensi aman."""
    nama = photo.filename or "foto"
    if len(photo.data) > MAX_BYTES:
        raise PayloadTooLargeError(f"'{nama}': ukuran melebihi 10 MB.", code="PHOTO_TOO_LARGE")
    try:
        with Image.open(BytesIO(photo.data)) as im:
            fmt = im.format
            w, h = im.size
            if fmt not in ALLOWED_FORMATS:
                raise UnsupportedMediaTypeError(
                    f"'{nama}': hanya JPG atau PNG yang didukung (foto HEIC dari iPhone belum didukung).",
                    code="PHOTO_UNSUPPORTED_TYPE",
                )
            if w * h > MAX_PIXELS:
                raise UnprocessableError(f"'{nama}': resolusi terlalu besar.", code="PHOTO_RESOLUTION_TOO_LARGE")
            im.load()  # decode penuh supaya file terpotong/rusak ketahuan di sini
    except (UnsupportedMediaTypeError, UnprocessableError):
        raise
    except Exception:
        raise UnprocessableError(f"'{nama}': file bukan gambar yang valid.", code="PHOTO_INVALID")
    return ALLOWED_FORMATS[fmt]


class PhotoStorage:
    def __init__(self, root: Path | None = None):
        self.root = Path(root or settings.upload_dir)
        (self.root / SUBDIR).mkdir(parents=True, exist_ok=True)

    def save(self, data: bytes, ext: str) -> str:
        """Simpan dengan nama acak, kembalikan URL publik."""
        name = f"{uuid.uuid4().hex}{ext}"
        (self.root / SUBDIR / name).write_bytes(data)
        return f"{PUBLIC_PREFIX}/{SUBDIR}/{name}"

    def delete(self, urls: Iterable[str]) -> None:
        for url in urls:
            rel = url.removeprefix(PUBLIC_PREFIX + "/")
            try:
                os.remove(self.root / rel)
            except OSError:
                pass
