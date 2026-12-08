"""Kompatibilitas: `uvicorn main:app` tetap jalan. Aplikasi ada di app/main.py."""
from app.main import app  # noqa: F401
