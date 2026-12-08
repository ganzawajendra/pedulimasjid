import enum

from sqlalchemy import Column, DateTime, Integer, String
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class UserRole(str, enum.Enum):
    TAKMIR = "takmir"
    DONATUR = "donatur"


class User(Base):
    __tablename__ = "users"

    user_id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False)
    phone_number = Column(String, nullable=True)
    created_at = Column(DateTime, server_default=func.now())

    mosques = relationship("Mosque", back_populates="takmir")
    ledger_entries = relationship("TransactionLedger", back_populates="user")
