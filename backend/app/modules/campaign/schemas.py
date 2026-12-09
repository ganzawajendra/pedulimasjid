from datetime import date, datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict

from app.modules.transaction.schemas import LedgerIntegrity

from app.modules.mosque.schemas import MosqueResponse

ProposalStatusType = Literal["pending", "active", "rejected", "funded"]


class ProposalPhotoResponse(BaseModel):
    photo_id: int
    kind: Literal["context", "damage"]
    url: str
    p_rusak: Optional[float] = None

    model_config = ConfigDict(from_attributes=True)


class ProposalResponse(BaseModel):
    proposal_id: int
    mosque_id: int
    title: str
    description: str
    target_amount: int
    collected_amount: int
    end_date: date
    status: ProposalStatusType
    created_at: datetime
    mosque: Optional[MosqueResponse] = None

    # Hasil ML
    p_masjid: Optional[float] = None
    p_rusak_mean: Optional[float] = None
    rejected_by: Optional[Literal["model_a", "model_b"]] = None
    rejection_reason: Optional[str] = None
    photos: List[ProposalPhotoResponse] = []

    # Integritas rantai mutasi kas (hanya kampanye active / funded). is_valid False = red flag.
    ledger_integrity: Optional[LedgerIntegrity] = None

    model_config = ConfigDict(from_attributes=True)
