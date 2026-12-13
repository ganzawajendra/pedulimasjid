from datetime import date
from typing import Callable, List, Optional

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_takmir
from app.ml import PhotoClassifier, get_classifier
from app.modules.auth.models import User
from app.modules.campaign.photo_storage import MAX_BYTES, PhotoStorage, RawPhoto
from app.modules.campaign.repository import CampaignRepository
from app.modules.campaign.schemas import ProposalResponse
from app.modules.campaign.service import CampaignService, NewCampaign
from app.modules.mosque.repository import MosqueRepository
from app.modules.mosque.service import MosqueService
from app.modules.transaction.router import get_transaction_service
from app.modules.transaction.service import PUBLIC_STATUSES, TransactionService

router = APIRouter(prefix="/campaigns", tags=["Campaign"])


def get_photo_storage() -> PhotoStorage:
    return PhotoStorage()


def get_classifier_provider() -> Callable[[], PhotoClassifier]:
    """Mengembalikan fungsi pemberi classifier (bisa dipalsukan di pengujian)."""
    return get_classifier


def get_campaign_service(
    db: Session = Depends(get_db),
    storage: PhotoStorage = Depends(get_photo_storage),
    classifier_provider: Callable[[], PhotoClassifier] = Depends(get_classifier_provider),
) -> CampaignService:
    return CampaignService(
        CampaignRepository(db),
        MosqueService(MosqueRepository(db)),
        classifier_provider=classifier_provider,
        storage=storage,
    )


def _read(upload: Optional[UploadFile]) -> Optional[RawPhoto]:
    """Baca bytes sekali (maks. MAX_BYTES + 1 untuk deteksi file kebesaran).
    Input file kosong dari browser (tanpa nama dan isi) dianggap tidak ada."""
    if upload is None:
        return None
    data = upload.file.read(MAX_BYTES + 1)
    if not upload.filename and not data:
        return None
    return RawPhoto(filename=upload.filename or "foto", data=data)


def _out(items, ledger: TransactionService) -> List[ProposalResponse]:
    """Serialisasi kampanye + status integritas rantai mutasi kas (red flag)."""
    items = list(items)
    integrity = ledger.integrity_of(p.proposal_id for p in items if p.status in PUBLIC_STATUSES)
    out = []
    for p in items:
        res = ProposalResponse.model_validate(p)
        res.ledger_integrity = integrity.get(p.proposal_id)
        out.append(res)
    return out


def _one(item, ledger: TransactionService) -> ProposalResponse:
    return _out([item], ledger)[0]


@router.get("", response_model=List[ProposalResponse])
def list_active_campaigns(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    include_ended: bool = Query(False, description="Sertakan kampanye yang penggalangannya sudah selesai"),
    service: CampaignService = Depends(get_campaign_service),
    ledger: TransactionService = Depends(get_transaction_service),
):
    """Daftar kampanye aktif (publik). Dengan include_ended, kampanye selesai ikut tampil agar buku kasnya bisa diaudit."""
    return _out(service.list_public_active(skip, limit, include_ended), ledger)


@router.get("/mine", response_model=List[ProposalResponse])
def list_my_active_campaigns(
    current_user: User = Depends(require_takmir),
    service: CampaignService = Depends(get_campaign_service),
    ledger: TransactionService = Depends(get_transaction_service),
):
    """Kampanye aktif milik takmir yang login."""
    return _out(service.list_mine(current_user, only_active=True), ledger)


@router.get("/mine/all", response_model=List[ProposalResponse])
def list_all_my_campaigns(
    current_user: User = Depends(require_takmir),
    service: CampaignService = Depends(get_campaign_service),
    ledger: TransactionService = Depends(get_transaction_service),
):
    """Semua kampanye milik takmir yang login (semua status)."""
    return _out(service.list_mine(current_user, only_active=False), ledger)


@router.get("/mine/{campaign_id}", response_model=ProposalResponse)
def get_my_campaign(
    campaign_id: int,
    current_user: User = Depends(require_takmir),
    service: CampaignService = Depends(get_campaign_service),
    ledger: TransactionService = Depends(get_transaction_service),
):
    """Detail satu kampanye milik takmir (semua status, termasuk hasil ML)."""
    return _one(service.get_mine(campaign_id, current_user), ledger)


@router.get("/{campaign_id}", response_model=ProposalResponse)
def get_public_campaign(
    campaign_id: int,
    service: CampaignService = Depends(get_campaign_service),
    ledger: TransactionService = Depends(get_transaction_service),
):
    """Detail kampanye publik (hanya status active / funded), termasuk red flag integritas kas."""
    return _one(service.get_public(campaign_id), ledger)


@router.post("", response_model=ProposalResponse, status_code=201)
def create_campaign(
    title: str = Form(..., min_length=1, max_length=200),
    description: str = Form(..., min_length=10, max_length=5000),
    target_amount: int = Form(..., gt=0),
    end_date: date = Form(...),
    mosque_id: int = Form(...),
    context_photo: Optional[UploadFile] = File(None, description="1 foto lebar bangunan masjid dari luar"),
    damage_photos: Optional[List[UploadFile]] = File(None, description="3-5 foto close-up kerusakan"),
    current_user: User = Depends(require_takmir),
    service: CampaignService = Depends(get_campaign_service),
):
    """Takmir mengajukan kampanye. Status (active / rejected) ditetapkan otomatis
    oleh Model A (foto konteks) lalu Model B (foto kerusakan). Kampanye yang
    ditolak tetap dibuat (201) dengan `rejected_by` dan `rejection_reason`."""
    damage = [p for p in (_read(u) for u in (damage_photos or [])) if p is not None]
    data = NewCampaign(
        mosque_id=mosque_id,
        title=title.strip(),
        description=description,
        target_amount=target_amount,
        end_date=end_date,
        context_photo=_read(context_photo),
        damage_photos=damage,
    )
    return ProposalResponse.model_validate(service.create(current_user, data))


@router.patch("/{campaign_id}/end", response_model=ProposalResponse)
def end_campaign(
    campaign_id: int,
    current_user: User = Depends(require_takmir),
    service: CampaignService = Depends(get_campaign_service),
    ledger: TransactionService = Depends(get_transaction_service),
):
    """Takmir mengakhiri kampanye aktif secara manual."""
    return _one(service.end(campaign_id, current_user), ledger)
