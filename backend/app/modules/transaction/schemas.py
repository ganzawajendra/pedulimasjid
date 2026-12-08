from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class LedgerResponse(BaseModel):
    ledger_id: int
    proposal_id: int
    user_id: Optional[int] = None
    donor_name: Optional[str] = None
    donor_contact: Optional[str] = None
    payment_method: Optional[str] = None
    transaction_type: str
    amount: int
    donor_message: Optional[str] = None
    receipt_photo_url: Optional[str] = None
    receipt_hash: Optional[str] = None
    previous_hash: str
    current_hash: str
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)


class PublicLedgerResponse(BaseModel):
    """Mutasi kas untuk publik: tanpa kontak donatur dan user_id (data pribadi)."""
    ledger_id: int
    proposal_id: int
    transaction_type: str  # DONATION / EXPENSE
    amount: int
    donor_name: Optional[str] = None
    donor_message: Optional[str] = None
    payment_method: Optional[str] = None
    receipt_photo_url: Optional[str] = None
    receipt_hash: Optional[str] = None
    previous_hash: str
    current_hash: str
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)


class DonationCreate(BaseModel):
    proposal_id: int
    amount: int  # rupiah, minimal Rp 10.000 (dicek di service -> 400)
    donor_name: str = Field(min_length=1)
    is_anonymous: bool = False
    donor_contact: Optional[str] = None
    donor_message: Optional[str] = None
    payment_method: str = Field(min_length=1)
