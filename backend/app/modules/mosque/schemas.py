from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

from app.modules.auth.schemas import UserSimpleResponse


class MosqueBase(BaseModel):
    mosque_name: str = Field(min_length=1)
    address: str = Field(min_length=1)
    city: str = Field(min_length=1)
    bank_account_number: str = Field(min_length=1)


class MosqueCreate(MosqueBase):
    pass


class MosqueResponse(MosqueBase):
    mosque_id: int
    takmir_id: int
    takmir: Optional[UserSimpleResponse] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
