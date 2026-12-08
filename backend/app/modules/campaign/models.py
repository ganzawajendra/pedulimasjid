import enum

from sqlalchemy import Column, Date, DateTime, Enum, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class ProposalStatus(str, enum.Enum):
    PENDING = "pending"    # belum diputuskan (tidak dipakai di alur otomatis)
    ACTIVE = "active"      # lolos Model A dan Model B
    REJECTED = "rejected"  # ditolak Model A atau Model B
    FUNDED = "funded"      # selesai (target tercapai / berakhir / diakhiri takmir)


class RejectedBy(str, enum.Enum):
    MODEL_A = "model_a"    # foto konteks bukan masjid
    MODEL_B = "model_b"    # kerusakan tidak terdeteksi


class PhotoKind(str, enum.Enum):
    CONTEXT = "context"    # foto lebar bangunan masjid (Model A)
    DAMAGE = "damage"      # foto close-up kerusakan (Model B)


def _enum(e):
    return Enum(e, values_callable=lambda x: [m.value for m in x], native_enum=False, length=16)


class Proposal(Base):
    __tablename__ = "proposals"

    proposal_id = Column(Integer, primary_key=True, index=True)
    mosque_id = Column(Integer, ForeignKey("mosques.mosque_id"), nullable=False)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    target_amount = Column(Integer, nullable=False)
    collected_amount = Column(Integer, default=0, nullable=False)
    end_date = Column(Date, nullable=False)
    status = Column(_enum(ProposalStatus), default=ProposalStatus.PENDING, nullable=False)
    created_at = Column(DateTime, server_default=func.now())

    # --- Hasil ML (jejak audit untuk Takmir dan Bab Hasil) ---
    p_masjid = Column(Float, nullable=True)           # Model A pada foto konteks
    threshold_a = Column(Float, nullable=True)
    model_a_version = Column(String, nullable=True)   # SHA-256 file model_a1.keras
    p_rusak_mean = Column(Float, nullable=True)       # Model B, rata-rata semua foto close-up
    threshold_b = Column(Float, nullable=True)
    model_b_version = Column(String, nullable=True)   # SHA-256 file model_best.keras
    rejected_by = Column(_enum(RejectedBy), nullable=True)
    rejection_reason = Column(String, nullable=True)

    mosque = relationship("Mosque", back_populates="proposals")
    photos = relationship(
        "ProposalPhoto",
        back_populates="proposal",
        cascade="all, delete-orphan",
        order_by="ProposalPhoto.photo_id",
    )
    ledger_entries = relationship("TransactionLedger", back_populates="proposal")


class ProposalPhoto(Base):
    __tablename__ = "proposal_photos"

    photo_id = Column(Integer, primary_key=True, index=True)
    proposal_id = Column(Integer, ForeignKey("proposals.proposal_id"), nullable=False)
    kind = Column(_enum(PhotoKind), nullable=False)
    url = Column(String, nullable=False)
    # P(Rusak) dari Model B; kosong untuk foto konteks dan bila Model B tidak dijalankan
    p_rusak = Column(Float, nullable=True)

    proposal = relationship("Proposal", back_populates="photos")
