"""Exception aplikasi dengan status code dan kode error yang konsisten.

Semua error dikirim ke klien dengan bentuk:
    {"error": {"code": "KODE_ERROR", "message": "Pesan untuk pengguna"}}
"""
from typing import Any, Dict, Optional


class AppError(Exception):
    status_code: int = 500
    code: str = "INTERNAL_ERROR"
    message: str = "Terjadi kesalahan pada server."

    def __init__(
        self,
        message: Optional[str] = None,
        *,
        code: Optional[str] = None,
        headers: Optional[Dict[str, str]] = None,
        extra: Optional[Dict[str, Any]] = None,
    ):
        self.message = message or self.message
        self.code = code or self.code
        self.headers = headers
        self.extra = extra
        super().__init__(self.message)


class BadRequestError(AppError):
    """400: aturan bisnis dilanggar."""
    status_code = 400
    code = "BAD_REQUEST"
    message = "Permintaan tidak dapat diproses."


class UnauthorizedError(AppError):
    """401: belum login / token tidak valid / kredensial salah."""
    status_code = 401
    code = "UNAUTHORIZED"
    message = "Silakan login terlebih dahulu."

    def __init__(self, message: Optional[str] = None, *, code: Optional[str] = None):
        super().__init__(message, code=code, headers={"WWW-Authenticate": "Bearer"})


class ForbiddenError(AppError):
    """403: peran tidak sesuai."""
    status_code = 403
    code = "FORBIDDEN"
    message = "Anda tidak memiliki akses."


class NotFoundError(AppError):
    """404: data tidak ditemukan (termasuk milik pengguna lain)."""
    status_code = 404
    code = "NOT_FOUND"
    message = "Data tidak ditemukan."


class ConflictError(AppError):
    """409: bentrok dengan keadaan data saat ini."""
    status_code = 409
    code = "CONFLICT"
    message = "Data bentrok dengan keadaan saat ini."


class PayloadTooLargeError(AppError):
    """413: file terlalu besar."""
    status_code = 413
    code = "PAYLOAD_TOO_LARGE"
    message = "Ukuran file terlalu besar."


class UnsupportedMediaTypeError(AppError):
    """415: tipe file tidak didukung."""
    status_code = 415
    code = "UNSUPPORTED_MEDIA_TYPE"
    message = "Tipe file tidak didukung."


class UnprocessableError(AppError):
    """422: input tidak lengkap / tidak valid."""
    status_code = 422
    code = "VALIDATION_ERROR"
    message = "Data yang dikirim tidak valid."


class InternalError(AppError):
    """500: kesalahan internal (mis. inferensi model gagal)."""
    status_code = 500
    code = "INTERNAL_ERROR"
