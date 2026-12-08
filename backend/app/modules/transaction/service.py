from datetime import datetime, timezone
from typing import List

from app.core.clock import today_wib
from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.modules.auth.models import User
from app.modules.campaign.models import ProposalStatus
from app.modules.transaction.hash_chain import GENESIS_HASH, donation_hash
from app.modules.transaction.models import TransactionLedger
from app.modules.transaction.repository import LedgerRepository
from app.modules.transaction.schemas import DonationCreate

MIN_DONATION = 10_000
ANONYMOUS_NAME = "Hamba Allah"
# Sama dengan kampanye yang tampil di endpoint publik kampanye
PUBLIC_STATUSES = (ProposalStatus.ACTIVE, ProposalStatus.FUNDED)


class TransactionService:
    def __init__(self, ledger: LedgerRepository):
        self.ledger = ledger

    def list_for_takmir(self, takmir: User) -> List[TransactionLedger]:
        return self.ledger.list_for_takmir(takmir.user_id)

    def list_public_for_campaign(self, proposal_id: int) -> List[TransactionLedger]:
        """Mutasi kas (donasi masuk & pengeluaran) kampanye yang tampil publik."""
        if not self.ledger.proposal_exists_with_status(proposal_id, PUBLIC_STATUSES):
            raise NotFoundError("Kampanye tidak ditemukan.", code="CAMPAIGN_NOT_FOUND")
        return self.ledger.list_for_proposal(proposal_id)

    def donate(self, data: DonationCreate) -> TransactionLedger:
        proposal = self.ledger.get_proposal_for_update(data.proposal_id)
        if not proposal or proposal.status not in (ProposalStatus.ACTIVE, ProposalStatus.FUNDED):
            raise NotFoundError("Kampanye tidak ditemukan.", code="CAMPAIGN_NOT_FOUND")
        if proposal.status != ProposalStatus.ACTIVE or proposal.end_date < today_wib():
            raise ConflictError("Kampanye sudah tidak aktif.", code="CAMPAIGN_NOT_ACTIVE")
        if data.amount < MIN_DONATION:
            raise BadRequestError("Minimal donasi Rp 10.000.", code="DONATION_BELOW_MINIMUM")

        last = self.ledger.last()
        prev_hash = last.current_hash if last else GENESIS_HASH
        next_index = (last.ledger_id + 1) if last else 1
        now_iso = datetime.now(timezone.utc).isoformat()

        entry = TransactionLedger(
            proposal_id=data.proposal_id,
            user_id=None,
            donor_name=ANONYMOUS_NAME if data.is_anonymous else data.donor_name,
            donor_contact=data.donor_contact,
            payment_method=data.payment_method,
            transaction_type="DONATION",
            amount=data.amount,
            donor_message=data.donor_message,
            receipt_hash="NO_RECEIPT",
            previous_hash=prev_hash,
            current_hash=donation_hash(next_index, now_iso, data.amount, prev_hash),
        )
        proposal.collected_amount = (proposal.collected_amount or 0) + data.amount
        if proposal.collected_amount >= proposal.target_amount:
            proposal.status = ProposalStatus.FUNDED
        return self.ledger.add_and_commit(entry)
