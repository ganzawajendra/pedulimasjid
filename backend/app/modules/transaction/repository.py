from typing import List, Optional

from sqlalchemy.orm import Session

from app.modules.campaign.models import Proposal
from app.modules.mosque.models import Mosque
from app.modules.transaction.models import TransactionLedger


class LedgerRepository:
    def __init__(self, db: Session):
        self.db = db

    def last(self) -> Optional[TransactionLedger]:
        return self.db.query(TransactionLedger).order_by(TransactionLedger.ledger_id.desc()).first()

    def list_for_takmir(self, takmir_id: int) -> List[TransactionLedger]:
        return (
            self.db.query(TransactionLedger)
            .join(Proposal, TransactionLedger.proposal_id == Proposal.proposal_id)
            .join(Mosque, Proposal.mosque_id == Mosque.mosque_id)
            .filter(Mosque.takmir_id == takmir_id)
            .order_by(TransactionLedger.ledger_id)
            .all()
        )

    def get_proposal_for_update(self, proposal_id: int) -> Optional[Proposal]:
        return self.db.get(Proposal, proposal_id)

    def add_and_commit(self, entry: TransactionLedger) -> TransactionLedger:
        self.db.add(entry)
        self.db.commit()
        self.db.refresh(entry)
        return entry
