from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_takmir
from app.modules.auth.models import User
from app.modules.transaction.repository import LedgerRepository
from app.modules.transaction.schemas import (
    DonationCreate,
    LedgerResponse,
    LedgerVerificationResponse,
    PublicLedgerResponse,
)
from app.modules.transaction.service import TransactionService

router = APIRouter(tags=["Transaction"])


def get_transaction_service(db: Session = Depends(get_db)) -> TransactionService:
    return TransactionService(LedgerRepository(db))


@router.get("/transactions/ledger", response_model=List[LedgerResponse])
def get_my_transaction_ledger(
    current_user: User = Depends(require_takmir),
    service: TransactionService = Depends(get_transaction_service),
):
    """Transaksi pada kampanye milik takmir yang login."""
    return [LedgerResponse.model_validate(e) for e in service.list_for_takmir(current_user)]


@router.get("/campaigns/{campaign_id}/ledger", response_model=List[PublicLedgerResponse])
def get_campaign_ledger(campaign_id: int, service: TransactionService = Depends(get_transaction_service)):
    """Mutasi kas publik satu kampanye (aktif/selesai), urut dari blok terlama. 404 bila kampanye tidak publik."""
    return [PublicLedgerResponse.model_validate(e) for e in service.list_public_for_campaign(campaign_id)]


@router.get("/campaigns/{campaign_id}/ledger/verify", response_model=LedgerVerificationResponse)
def verify_campaign_ledger(campaign_id: int, service: TransactionService = Depends(get_transaction_service)):
    """Hitung ulang hash blok kampanye dan periksa tautan rantainya. 404 bila kampanye tidak publik."""
    return service.verify_public_campaign(campaign_id)


@router.post("/transaction/donate", response_model=LedgerResponse, status_code=201)
def create_donation(data: DonationCreate, service: TransactionService = Depends(get_transaction_service)):
    """Donasi publik (tanpa login)."""
    return LedgerResponse.model_validate(service.donate(data))
