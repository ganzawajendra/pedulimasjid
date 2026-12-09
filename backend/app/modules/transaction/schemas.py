from datetime import datetime
from typing import List, Literal, Optional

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
    hash_version: Optional[int] = None  # None = blok lama, hash tidak dapat dihitung ulang

    model_config = ConfigDict(from_attributes=True)


BlockStatus = Literal[
    "VALID",
    "LEGACY",
    "HASH_MISMATCH",
    "PREV_LINK_BROKEN",
    "NEXT_LINK_BROKEN",
    "RECEIPT_MISMATCH",
    "RECEIPT_MISSING",
]


class BlockVerification(BaseModel):
    ledger_id: int
    status: BlockStatus
    reason: str
    hash_version: Optional[int] = None
    payload: Optional[str] = None  # teks persis yang di-hash (hanya blok versi baru)
    stored_hash: str
    recomputed_hash: Optional[str] = None
    previous_block_id: Optional[int] = None  # blok sebelumnya di kampanye yang sama
    expected_previous_hash: Optional[str] = None  # current_hash blok sebelumnya (atau genesis)
    next_block_id: Optional[int] = None  # blok sesudahnya di kampanye yang sama
    next_block_previous_hash: Optional[str] = None  # previous_hash blok sesudahnya


class LedgerVerificationResponse(BaseModel):
    campaign_id: int
    is_valid: bool  # False bila ada blok HASH_MISMATCH / *_LINK_BROKEN
    total_blocks: int
    verified_blocks: int  # hash dihitung ulang dan cocok
    legacy_blocks: int  # hanya tautan yang diperiksa
    checked_at: datetime
    message: str
    blocks: List[BlockVerification]


class LedgerIntegrity(BaseModel):
    """Ringkasan integritas rantai satu kampanye. is_valid False = red flag."""
    is_valid: bool
    total_blocks: int
    broken_blocks: int
    first_broken_block: Optional[int] = None
    checked_at: datetime


class DonationCreate(BaseModel):
    proposal_id: int
    amount: int  # rupiah, minimal Rp 10.000 (dicek di service -> 400)
    donor_name: str = Field(min_length=1)
    is_anonymous: bool = False
    donor_contact: Optional[str] = None
    donor_message: Optional[str] = None
    payment_method: str = Field(min_length=1)
