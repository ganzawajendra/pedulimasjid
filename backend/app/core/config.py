"""Konfigurasi aplikasi, dibaca sekali dari environment / file .env."""
import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parents[2]  # folder backend/


def _wajib(nama: str) -> str:
    nilai = os.getenv(nama)
    if not nilai:
        raise RuntimeError(f"{nama} belum diatur di file .env")
    return nilai


def _bool(nama: str, default: bool) -> bool:
    nilai = os.getenv(nama)
    if nilai is None:
        return default
    return nilai.strip().lower() in {"1", "true", "yes", "ya"}


@dataclass(frozen=True)
class Settings:
    database_url: str = field(default_factory=lambda: _wajib("DATABASE_URL"))
    secret_key: str = field(default_factory=lambda: _wajib("SECRET_KEY"))
    algorithm: str = field(default_factory=lambda: os.getenv("ALGORITHM") or "HS256")
    access_token_expire_minutes: int = field(
        default_factory=lambda: int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES") or 60)
    )
    upload_dir: Path = field(
        default_factory=lambda: Path(os.getenv("UPLOAD_DIR") or BASE_DIR / "uploads")
    )
    cors_origins: tuple = field(
        default_factory=lambda: tuple(
            o.strip()
            for o in (os.getenv("CORS_ORIGINS") or "http://localhost:3000,http://127.0.0.1:3000").split(",")
            if o.strip()
        )
    )
    # Muat + warmup model ML saat startup. Dimatikan di pengujian (model dipalsukan).
    ml_preload: bool = field(default_factory=lambda: _bool("ML_PRELOAD", True))


settings = Settings()
