from typing import List, Optional

from sqlalchemy.orm import Session, joinedload

from app.modules.mosque.models import Mosque


class MosqueRepository:
    def __init__(self, db: Session):
        self.db = db

    def add(self, mosque: Mosque) -> Mosque:
        self.db.add(mosque)
        self.db.commit()
        self.db.refresh(mosque)
        return mosque

    def list_by_takmir(self, takmir_id: int) -> List[Mosque]:
        return (
            self.db.query(Mosque)
            .options(joinedload(Mosque.takmir))
            .filter(Mosque.takmir_id == takmir_id)
            .order_by(Mosque.mosque_id)
            .all()
        )

    def get_owned(self, mosque_id: int, takmir_id: int) -> Optional[Mosque]:
        return (
            self.db.query(Mosque)
            .filter(Mosque.mosque_id == mosque_id, Mosque.takmir_id == takmir_id)
            .first()
        )
