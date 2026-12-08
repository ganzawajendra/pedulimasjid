from sqlalchemy import Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class Mosque(Base):
    __tablename__ = "mosques"

    mosque_id = Column(Integer, primary_key=True, index=True)
    takmir_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    mosque_name = Column(String, nullable=False)
    address = Column(String, nullable=False)
    city = Column(String, nullable=False)
    bank_account_number = Column(String, nullable=False)
    created_at = Column(DateTime, server_default=func.now())

    takmir = relationship("User", back_populates="mosques")
    proposals = relationship("Proposal", back_populates="mosque")
