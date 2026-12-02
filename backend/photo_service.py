# Validasi dan penyimpanan foto kerusakan (3-5 foto per pengajuan).
import os
import uuid
from io import BytesIO
from typing import List

from fastapi import HTTPException, UploadFile
from PIL import Image

UPLOAD_DIR = "uploads/campaign_photos"
MIN_PHOTOS = 3
MAX_PHOTOS = 5
MAX_BYTES = 10 * 1024 * 1024      # 10 MB per foto
MAX_PIXELS = 50_000_000           # 50 MP
ALLOWED_FORMATS = {"JPEG": ".jpg", "PNG": ".png"}

os.makedirs(UPLOAD_DIR, exist_ok=True)


def _validasi(data: bytes, nama: str) -> str:
    """Cek isi sebenarnya file (bukan ekstensi). Mengembalikan ekstensi aman."""
    try:
        with Image.open(BytesIO(data)) as im:
            fmt = im.format
            w, h = im.size
            if fmt not in ALLOWED_FORMATS:
                raise HTTPException(
                    status_code=400,
                    detail=f"'{nama}': hanya JPG atau PNG yang didukung "
                           f"(foto HEIC dari iPhone belum didukung).",
                )
            if w * h > MAX_PIXELS:
                raise HTTPException(
                    status_code=400, detail=f"'{nama}': resolusi terlalu besar."
                )
            im.verify()
        return ALLOWED_FORMATS[fmt]
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=400, detail=f"'{nama}': file bukan gambar yang valid."
        )


def simpan_foto(files: List[UploadFile]) -> List[str]:
    """Validasi semua foto, simpan dengan nama acak, kembalikan daftar path."""
    if not (MIN_PHOTOS <= len(files) <= MAX_PHOTOS):
        raise HTTPException(
            status_code=400,
            detail=f"Unggah {MIN_PHOTOS} sampai {MAX_PHOTOS} foto close-up.",
        )

    # validasi semua dulu, baru tulis ke disk
    isi = []
    for f in files:
        data = f.file.read(MAX_BYTES + 1)
        nama = f.filename or "foto"
        if len(data) > MAX_BYTES:
            raise HTTPException(
                status_code=400, detail=f"'{nama}': ukuran melebihi 10 MB."
            )
        isi.append((data, _validasi(data, nama)))

    paths: List[str] = []
    for data, ext in isi:
        path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}{ext}")
        with open(path, "wb") as out:
            out.write(data)
        paths.append(path)
    return paths


def hapus_foto(paths: List[str]) -> None:
    for p in paths:
        try:
            os.remove(p)
        except OSError:
            pass