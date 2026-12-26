from typing import Iterable, List, Optional, Sequence

from sqlalchemy import case, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError
from app.modules.campaign.models import Proposal, ProposalStatus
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

    def list_for_proposal(self, proposal_id: int) -> List[TransactionLedger]:
        return (
            self.db.query(TransactionLedger)
            .filter(TransactionLedger.proposal_id == proposal_id)
            .order_by(TransactionLedger.ledger_id)
            .all()
        )

    def last_for_proposal(self, proposal_id: int) -> Optional[TransactionLedger]:
        return (
            self.db.query(TransactionLedger)
            .filter(TransactionLedger.proposal_id == proposal_id)
            .order_by(TransactionLedger.ledger_id.desc())
            .first()
        )

    def list_for_proposals(self, proposal_ids: Iterable[int]) -> List[TransactionLedger]:
        ids = list(proposal_ids)
        if not ids:
            return []
        return (
            self.db.query(TransactionLedger)
            .filter(TransactionLedger.proposal_id.in_(ids))
            .order_by(TransactionLedger.ledger_id)
            .all()
        )

    def proposal_exists_with_status(self, proposal_id: int, statuses: Sequence[ProposalStatus]) -> bool:
        return (
            self.db.query(Proposal.proposal_id)
            .filter(Proposal.proposal_id == proposal_id, Proposal.status.in_(statuses))
            .first()
            is not None
        )

    def get_owned_proposal(self, proposal_id: int, takmir_id: int) -> Optional[Proposal]:
        return (
            self.db.query(Proposal)
            .join(Mosque, Proposal.mosque_id == Mosque.mosque_id)
            .filter(Proposal.proposal_id == proposal_id, Mosque.takmir_id == takmir_id)
            .first()
        )

    def balance(self, proposal_id: int) -> int:
        """Saldo kas kampanye = total DONATION - total EXPENSE."""
        signed = case((TransactionLedger.transaction_type == "EXPENSE", -TransactionLedger.amount), else_=TransactionLedger.amount)
        total = (
            self.db.query(func.coalesce(func.sum(signed), 0))
            .filter(TransactionLedger.proposal_id == proposal_id)
            .scalar()
        )
        return int(total or 0)

    def get_proposal_for_update(self, proposal_id: int) -> Optional[Proposal]:
        return self.db.get(Proposal, proposal_id)

    def add_and_commit(self, entry: TransactionLedger) -> TransactionLedger:
        self.db.add(entry)
        try:
            self.db.commit()
        except IntegrityError:
            # Transaksi lain sudah memakai ledger_id yang sama: blok ini tidak disimpan,
            # jadi rantai tidak bercabang. Pengguna cukup mengulang permintaannya.
            self.db.rollback()
            raise ConflictError(
                "Ada transaksi lain yang dicatat pada saat yang sama. Silakan coba lagi.",
                code="LEDGER_CONFLICT",
            )
        self.db.refresh(entry)
        return entry
