from sqlalchemy import Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class TransactionLedger(Base):
    __tablename__ = "transaction_ledger"

    ledger_id = Column(Integer, primary_key=True, index=True)
    proposal_id = Column(Integer, ForeignKey("proposals.proposal_id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=True)
    donor_name = Column(String, nullable=True)
    donor_contact = Column(String, nullable=True)
    payment_method = Column(String, nullable=True)  # QRIS / VA / TRANSFER
    transaction_type = Column(String, nullable=False)  # DONATION / EXPENSE
    amount = Column(Integer, nullable=False)
    donor_message = Column(String, nullable=True)
    receipt_photo_url = Column(String, nullable=True)
    receipt_hash = Column(String, nullable=True)
    previous_hash = Column(String, nullable=False)
    current_hash = Column(String, nullable=False)
    # Diisi service dengan waktu yang persis ikut di-hash (server_default hanya cadangan)
    timestamp = Column(DateTime, server_default=func.now())
    # None = blok lama (hash tidak dapat dihitung ulang); 2/3 = lihat hash_chain.block_payload
    hash_version = Column(Integer, nullable=True)

    proposal = relationship("Proposal", back_populates="ledger_entries")
    user = relationship("User", back_populates="ledger_entries")
