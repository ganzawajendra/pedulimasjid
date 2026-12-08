from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_takmir
from app.modules.auth.models import User
from app.modules.transaction.repository import LedgerRepository
from app.modules.transaction.schemas import DonationCreate, LedgerResponse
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


@router.post("/transaction/donate", response_model=LedgerResponse, status_code=201)
def create_donation(data: DonationCreate, service: TransactionService = Depends(get_transaction_service)):
    """Donasi publik (tanpa login)."""
    return LedgerResponse.model_validate(service.donate(data))
