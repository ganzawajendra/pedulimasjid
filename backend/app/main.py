"""Titik masuk aplikasi: hanya merakit konfigurasi, router, dan handler."""
import logging
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import Base, add_missing_columns, engine
from app.core.error_handlers import register_error_handlers
from app.ml import get_classifier

# Import model semua modul supaya terdaftar di Base.metadata sebelum create_all
from app.modules.auth import models as _auth_models  # noqa: F401
from app.modules.campaign import models as _campaign_models  # noqa: F401
from app.modules.mosque import models as _mosque_models  # noqa: F401
from app.modules.transaction import models as _transaction_models  # noqa: F401
from app.modules.auth.router import router as auth_router
from app.modules.campaign.router import router as campaign_router
from app.modules.mosque.router import router as mosque_router
from app.modules.transaction.router import router as transaction_router

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    add_missing_columns({"transaction_ledger": {"hash_version": "INTEGER"}})
    if settings.ml_preload:
        get_classifier().warmup()  # muat Model A + B sekali saat startup
    yield


def create_app() -> FastAPI:
    app = FastAPI(
        title="PeduliMasjid API",
        description="Backend API PeduliMasjid: keputusan kampanye otomatis (Model A + Model B) dan hash chain transaksi.",
        version="2.0.0",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_error_handlers(app)

    api = APIRouter(prefix="/api/v1")
    for r in (auth_router, mosque_router, campaign_router, transaction_router):
        api.include_router(r)
    app.include_router(api)

    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")
    return app


app = create_app()
