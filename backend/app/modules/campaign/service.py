"""Use case kampanye, termasuk keputusan status otomatis oleh Model A dan Model B.

Urutan keputusan (wajib):
  1. Validasi kelengkapan foto -> 422 bila tidak lengkap.
  2. Model A pada foto konteks. Bukan masjid -> DITOLAK, Model B tidak dijalankan.
  3. Model B pada foto close-up. Rata-rata P(Rusak) >= ambang -> AKTIF, selain itu DITOLAK.
"""
import logging
from dataclasses import dataclass
from datetime import date
from typing import List, Optional

from app.core.clock import today_wib
from app.core.exceptions import ConflictError, BadRequestError, InternalError, NotFoundError, UnprocessableError
from app.ml import PhotoClassifier
from app.modules.auth.models import User
from app.modules.campaign.models import PhotoKind, Proposal, ProposalPhoto, ProposalStatus, RejectedBy
from app.modules.campaign.photo_storage import PhotoStorage, RawPhoto, validate_image
from app.modules.campaign.repository import CampaignRepository
from app.modules.mosque.service import MosqueService

logger = logging.getLogger("pedulimasjid")

MIN_DAMAGE_PHOTOS = 3
MAX_DAMAGE_PHOTOS = 5
PUBLIC_STATUSES = (ProposalStatus.ACTIVE, ProposalStatus.FUNDED)


@dataclass(frozen=True)
class NewCampaign:
    mosque_id: int
    title: str
    description: str
    target_amount: int
    end_date: date
    context_photo: Optional[RawPhoto]
    damage_photos: List[RawPhoto]


class CampaignService:
    def __init__(
        self,
        campaigns: CampaignRepository,
        mosques: MosqueService,
        classifier_provider,
        storage: PhotoStorage,
    ):
        self.campaigns = campaigns
        self.mosques = mosques
        # Fungsi yang mengembalikan PhotoClassifier; dipanggil hanya saat dibutuhkan
        # supaya request yang gagal validasi tidak perlu memuat model.
        self._classifier_provider = classifier_provider
        self.storage = storage

    # ------------------------------------------------------------------ queries
    def list_public_active(self, skip: int, limit: int, include_ended: bool = False) -> List[Proposal]:
        today = today_wib()
        self.campaigns.close_expired(today)
        return self.campaigns.list_active(today, skip, limit, include_ended)

    def get_public(self, proposal_id: int) -> Proposal:
        self.campaigns.close_expired(today_wib())
        proposal = self.campaigns.get_with_status(proposal_id, PUBLIC_STATUSES)
        if not proposal:
            raise NotFoundError("Kampanye tidak ditemukan.", code="CAMPAIGN_NOT_FOUND")
        return proposal

    def list_mine(self, takmir: User, only_active: bool) -> List[Proposal]:
        self.campaigns.close_expired(today_wib())
        status = ProposalStatus.ACTIVE if only_active else None
        return self.campaigns.list_by_takmir(takmir.user_id, status)

    def get_mine(self, proposal_id: int, takmir: User) -> Proposal:
        self.campaigns.close_expired(today_wib())
        proposal = self.campaigns.get_owned(proposal_id, takmir.user_id)
        if not proposal:
            raise NotFoundError("Kampanye tidak ditemukan.", code="CAMPAIGN_NOT_FOUND")
        return proposal

    # ----------------------------------------------------------------- commands
    def end(self, proposal_id: int, takmir: User) -> Proposal:
        """Takmir mengakhiri kampanye aktif secara manual."""
        proposal = self.get_mine(proposal_id, takmir)
        if proposal.status != ProposalStatus.ACTIVE:
            raise BadRequestError("Kampanye tidak sedang aktif.", code="CAMPAIGN_NOT_ACTIVE")
        proposal.status = ProposalStatus.FUNDED
        return self.campaigns.save(proposal)

    def create(self, takmir: User, data: NewCampaign) -> Proposal:
        """Takmir mengajukan kampanye; status ditetapkan otomatis oleh model."""
        if data.end_date < today_wib():
            raise UnprocessableError(
                "Tanggal berakhir tidak boleh sebelum hari ini.", code="END_DATE_INVALID"
            )
        self.mosques.get_owned_or_404(data.mosque_id, takmir)
        # Satu masjid hanya boleh memiliki satu kampanye aktif (dicek sebelum model dijalankan)
        self.campaigns.close_expired(today_wib())
        if self.campaigns.has_active_for_mosque(data.mosque_id):
            raise ConflictError(
                "Masjid ini masih memiliki kampanye aktif. Akhiri kampanye tersebut sebelum mengajukan yang baru.",
                code="ACTIVE_CAMPAIGN_EXISTS",
            )

        # 1. kelengkapan foto
        if data.context_photo is None:
            raise UnprocessableError(
                "Foto konteks (bangunan masjid dari luar) wajib diunggah.", code="CONTEXT_PHOTO_REQUIRED"
            )
        if not (MIN_DAMAGE_PHOTOS <= len(data.damage_photos) <= MAX_DAMAGE_PHOTOS):
            raise UnprocessableError(
                f"Unggah {MIN_DAMAGE_PHOTOS} sampai {MAX_DAMAGE_PHOTOS} foto close-up kerusakan.",
                code="DAMAGE_PHOTO_COUNT_INVALID",
            )
        # validasi isi semua file dulu, baru tulis ke disk
        context_ext = validate_image(data.context_photo)
        damage_exts = [validate_image(p) for p in data.damage_photos]

        context_url = self.storage.save(data.context_photo.data, context_ext)
        damage_urls = [self.storage.save(p.data, ext) for p, ext in zip(data.damage_photos, damage_exts)]
        all_urls = [context_url, *damage_urls]

        proposal = Proposal(
            mosque_id=data.mosque_id,
            title=data.title,
            description=data.description,
            target_amount=data.target_amount,
            collected_amount=0,
            end_date=data.end_date,
        )
        try:
            p_rusak_per_photo = self._decide(proposal, data)
        except Exception:
            logger.exception("Inferensi model gagal")
            self.storage.delete(all_urls)
            raise InternalError("Foto tidak dapat dianalisis model. Coba lagi.", code="ML_INFERENCE_FAILED")

        proposal.photos.append(ProposalPhoto(kind=PhotoKind.CONTEXT, url=context_url, p_rusak=None))
        for url, p in zip(damage_urls, p_rusak_per_photo):
            proposal.photos.append(ProposalPhoto(kind=PhotoKind.DAMAGE, url=url, p_rusak=p))

        try:
            return self.campaigns.add(proposal)
        except Exception:
            self.storage.delete(all_urls)
            raise

    def _decide(self, proposal: Proposal, data: NewCampaign) -> List[Optional[float]]:
        """Isi status + hasil ML pada proposal. Kembalikan P(Rusak) per foto close-up."""
        classifier: PhotoClassifier = self._classifier_provider()

        # 2. Model A
        a = classifier.check_mosque(data.context_photo.data)
        proposal.p_masjid = a.p_mosque
        proposal.threshold_a = a.threshold
        proposal.model_a_version = a.model_version
        if not a.is_mosque:
            proposal.status = ProposalStatus.REJECTED
            proposal.rejected_by = RejectedBy.MODEL_A
            proposal.rejection_reason = a.reason
            return [None] * len(data.damage_photos)

        # 3. Model B
        b = classifier.assess_damage([p.data for p in data.damage_photos])
        proposal.p_rusak_mean = b.p_damage_mean
        proposal.threshold_b = b.threshold
        proposal.model_b_version = b.model_version
        if b.is_damaged:
            proposal.status = ProposalStatus.ACTIVE
        else:
            proposal.status = ProposalStatus.REJECTED
            proposal.rejected_by = RejectedBy.MODEL_B
            proposal.rejection_reason = b.reason
        return list(b.p_damage_per_photo)
