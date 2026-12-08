from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_takmir
from app.modules.auth.models import User
from app.modules.mosque.repository import MosqueRepository
from app.modules.mosque.schemas import MosqueCreate, MosqueResponse
from app.modules.mosque.service import MosqueService

router = APIRouter(prefix="/mosques", tags=["Mosque"])


def get_mosque_service(db: Session = Depends(get_db)) -> MosqueService:
    return MosqueService(MosqueRepository(db))


@router.post("", response_model=MosqueResponse, status_code=201)
def register_mosque(
    data: MosqueCreate,
    current_user: User = Depends(require_takmir),
    service: MosqueService = Depends(get_mosque_service),
):
    """Takmir mendaftarkan masjidnya."""
    return MosqueResponse.model_validate(service.register(current_user, data))


@router.get("/me", response_model=List[MosqueResponse])
def get_my_mosques(current_user: User = Depends(require_takmir), service: MosqueService = Depends(get_mosque_service)):
    """Daftar masjid milik takmir yang login."""
    return [MosqueResponse.model_validate(m) for m in service.list_mine(current_user)]
