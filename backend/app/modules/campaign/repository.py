from datetime import date
from typing import List, Optional, Sequence

from sqlalchemy.orm import Session, joinedload, selectinload

from app.modules.campaign.models import Proposal, ProposalStatus
from app.modules.mosque.models import Mosque


def _with_relations(query):
    return query.options(
        joinedload(Proposal.mosque).joinedload(Mosque.takmir),
        selectinload(Proposal.photos),
    )


class CampaignRepository:
    def __init__(self, db: Session):
        self.db = db

    def add(self, proposal: Proposal) -> Proposal:
        self.db.add(proposal)
        self.db.commit()
        return self.get(proposal.proposal_id)

    def save(self, proposal: Proposal) -> Proposal:
        self.db.commit()
        return self.get(proposal.proposal_id)

    def get(self, proposal_id: int) -> Optional[Proposal]:
        return _with_relations(self.db.query(Proposal)).filter(Proposal.proposal_id == proposal_id).first()

    def get_with_status(self, proposal_id: int, statuses: Sequence[ProposalStatus]) -> Optional[Proposal]:
        return (
            _with_relations(self.db.query(Proposal))
            .filter(Proposal.proposal_id == proposal_id, Proposal.status.in_(statuses))
            .first()
        )

    def get_owned(self, proposal_id: int, takmir_id: int) -> Optional[Proposal]:
        return (
            _with_relations(self.db.query(Proposal))
            .join(Mosque, Proposal.mosque_id == Mosque.mosque_id)
            .filter(Proposal.proposal_id == proposal_id, Mosque.takmir_id == takmir_id)
            .first()
        )

    def list_active(self, today: date, skip: int, limit: int, include_ended: bool = False) -> List[Proposal]:
        """Kampanye aktif; include_ended ikut menyertakan yang sudah selesai (funded)."""
        q = _with_relations(self.db.query(Proposal))
        if include_ended:
            q = q.filter(Proposal.status.in_((ProposalStatus.ACTIVE, ProposalStatus.FUNDED)))
        else:
            q = q.filter(Proposal.status == ProposalStatus.ACTIVE, Proposal.end_date >= today)
        return (
            q
            .order_by(Proposal.created_at.desc(), Proposal.proposal_id.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def list_by_takmir(self, takmir_id: int, status: Optional[ProposalStatus] = None) -> List[Proposal]:
        q = (
            _with_relations(self.db.query(Proposal))
            .join(Mosque, Proposal.mosque_id == Mosque.mosque_id)
            .filter(Mosque.takmir_id == takmir_id)
        )
        if status is not None:
            q = q.filter(Proposal.status == status)
        return q.order_by(Proposal.created_at.desc(), Proposal.proposal_id.desc()).all()

    def has_active_for_mosque(self, mosque_id: int) -> bool:
        return (
            self.db.query(Proposal.proposal_id)
            .filter(Proposal.mosque_id == mosque_id, Proposal.status == ProposalStatus.ACTIVE)
            .first()
            is not None
        )

    def close_expired(self, today: date) -> int:
        """Kampanye aktif yang sudah melewati end_date ditandai selesai (funded)."""
        n = (
            self.db.query(Proposal)
            .filter(Proposal.status == ProposalStatus.ACTIVE, Proposal.end_date < today)
            .update({Proposal.status: ProposalStatus.FUNDED}, synchronize_session=False)
        )
        if n:
            self.db.commit()
        return n
