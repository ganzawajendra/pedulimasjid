"""Mengubah semua error menjadi satu format JSON yang seragam."""
import logging
from typing import Any, Dict, Optional

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.exceptions import AppError

logger = logging.getLogger("pedulimasjid")

# Untuk HTTPException bawaan framework (route tidak ada, method salah, dsb.)
_HTTP_DEFAULTS = {
    400: ("BAD_REQUEST", "Permintaan tidak dapat diproses."),
    401: ("UNAUTHORIZED", "Silakan login terlebih dahulu."),
    403: ("FORBIDDEN", "Anda tidak memiliki akses."),
    404: ("NOT_FOUND", "Data atau endpoint tidak ditemukan."),
    405: ("METHOD_NOT_ALLOWED", "Metode HTTP tidak didukung untuk endpoint ini."),
    409: ("CONFLICT", "Data bentrok dengan keadaan saat ini."),
    413: ("PAYLOAD_TOO_LARGE", "Ukuran data terlalu besar."),
    415: ("UNSUPPORTED_MEDIA_TYPE", "Tipe data tidak didukung."),
    422: ("VALIDATION_ERROR", "Data yang dikirim tidak valid."),
}


def error_body(code: str, message: str, extra: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    err: Dict[str, Any] = {"code": code, "message": message}
    if extra:
        err.update(extra)
    return {"error": err}


def _field_name(loc) -> str:
    # loc contoh: ("body", "end_date") atau ("query", "skip")
    parts = [str(p) for p in loc if p not in ("body", "query", "path", "header", "cookie")]
    return ".".join(parts) or "request"


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError):
        return JSONResponse(
            status_code=exc.status_code,
            content=error_body(exc.code, exc.message, exc.extra),
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_: Request, exc: RequestValidationError):
        fields = [
            {"field": _field_name(e.get("loc", ())), "message": e.get("msg", "")}
            for e in exc.errors()
        ]
        return JSONResponse(
            status_code=422,
            content=error_body("VALIDATION_ERROR", "Data yang dikirim tidak valid.", {"fields": fields}),
        )

    @app.exception_handler(StarletteHTTPException)
    async def _http_error(_: Request, exc: StarletteHTTPException):
        code, default_msg = _HTTP_DEFAULTS.get(exc.status_code, ("HTTP_ERROR", "Terjadi kesalahan."))
        # Pesan bawaan framework (bahasa Inggris) diganti pesan standar.
        message = default_msg
        return JSONResponse(
            status_code=exc.status_code,
            content=error_body(code, message),
            headers=getattr(exc, "headers", None),
        )

    @app.exception_handler(Exception)
    async def _unhandled(_: Request, exc: Exception):
        logger.exception("Error tidak tertangani", exc_info=exc)
        return JSONResponse(
            status_code=500,
            content=error_body("INTERNAL_ERROR", "Terjadi kesalahan pada server."),
        )
