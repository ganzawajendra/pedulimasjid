from typing import List

from app.core.exceptions import NotFoundError
from app.modules.auth.models import User
from app.modules.mosque.models import Mosque
from app.modules.mosque.repository import MosqueRepository
from app.modules.mosque.schemas import MosqueCreate


class MosqueService:
    def __init__(self, mosques: MosqueRepository):
        self.mosques = mosques

    def register(self, takmir: User, data: MosqueCreate) -> Mosque:
        # takmir_id diambil dari token, bukan dari klien
        return self.mosques.add(Mosque(**data.model_dump(), takmir_id=takmir.user_id))

    def list_mine(self, takmir: User) -> List[Mosque]:
        return self.mosques.list_by_takmir(takmir.user_id)

    def get_owned_or_404(self, mosque_id: int, takmir: User) -> Mosque:
        mosque = self.mosques.get_owned(mosque_id, takmir.user_id)
        if not mosque:
            raise NotFoundError("Masjid tidak ditemukan.", code="MOSQUE_NOT_FOUND")
        return mosque
