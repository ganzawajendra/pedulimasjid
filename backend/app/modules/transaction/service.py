from typing import List

from app.core.clock import today_wib
from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.modules.auth.models import User
from app.modules.campaign.models import ProposalStatus
from app.modules.transaction.hash_chain import GENESIS_HASH, HASH_VERSION, block_payload, sha256_hex, utc_now
from app.modules.transaction.models import TransactionLedger
from app.modules.transaction.repository import LedgerRepository
from app.modules.transaction.schemas import BlockVerification, DonationCreate, LedgerVerificationResponse

NO_RECEIPT = "NO_RECEIPT"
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
        self._ensure_public(proposal_id)
        return self.ledger.list_for_proposal(proposal_id)

    def verify_public_campaign(self, proposal_id: int) -> LedgerVerificationResponse:
        """Hitung ulang hash tiap blok kampanye dan periksa tautannya di rantai global.

        Tiap blok diperiksa terhadap blok global sebelum (ledger_id - 1) dan sesudahnya
        (ledger_id + 1). Tautan ke blok sesudahnya yang membuat penggantian hash ketahuan:
        bila nominal diubah lalu current_hash dihitung ulang, previous_hash blok berikutnya
        tidak lagi cocok.
        """
        self._ensure_public(proposal_id)
        entries = self.ledger.list_for_proposal(proposal_id)
        neighbors = self.ledger.get_by_ids(
            [e.ledger_id - 1 for e in entries if e.ledger_id > 1] + [e.ledger_id + 1 for e in entries]
        )
        blocks = [self._verify_block(e, neighbors) for e in entries]

        broken = [b for b in blocks if b.status not in ("VALID", "LEGACY")]
        verified = sum(b.status == "VALID" for b in blocks)
        legacy = sum(b.status == "LEGACY" for b in blocks)
        if not blocks:
            message = "Belum ada blok transaksi pada kampanye ini."
        elif broken:
            message = f"Ditemukan {len(broken)} blok yang tidak cocok, mulai blok #{broken[0].ledger_id}."
        elif legacy:
            message = (
                (f"{verified} blok cocok setelah dihitung ulang. " if verified else "Tautan rantai utuh. ")
                + f"{legacy} blok lama hanya dapat diperiksa tautannya karena waktu yang di-hash tidak tersimpan."
            )
        else:
            message = f"Seluruh {verified} blok cocok setelah dihitung ulang dan rantainya utuh."
        return LedgerVerificationResponse(
            campaign_id=proposal_id,
            is_valid=not broken,
            total_blocks=len(blocks),
            verified_blocks=verified,
            legacy_blocks=legacy,
            checked_at=utc_now(),
            message=message,
            blocks=blocks,
        )

    @staticmethod
    def _verify_block(e: TransactionLedger, neighbors: dict) -> BlockVerification:
        prev = neighbors.get(e.ledger_id - 1)
        nxt = neighbors.get(e.ledger_id + 1)
        expected_prev = GENESIS_HASH if e.ledger_id == 1 else (prev.current_hash if prev else None)
        common = dict(
            ledger_id=e.ledger_id,
            hash_version=e.hash_version,
            stored_hash=e.current_hash,
            expected_previous_hash=expected_prev,
            next_block_previous_hash=nxt.previous_hash if nxt else None,
        )

        payload = recomputed = None
        if e.hash_version == HASH_VERSION:
            payload = block_payload(
                index=e.ledger_id,
                timestamp=e.timestamp,
                proposal_id=e.proposal_id,
                transaction_type=e.transaction_type,
                amount=e.amount,
                receipt_hash=e.receipt_hash or NO_RECEIPT,
                previous_hash=e.previous_hash,
            )
            recomputed = sha256_hex(payload)
        common.update(payload=payload, recomputed_hash=recomputed)

        if expected_prev is None:
            return BlockVerification(
                **common, status="PREV_LINK_BROKEN",
                reason=f"Blok #{e.ledger_id - 1} sebelumnya tidak ditemukan (kemungkinan dihapus).",
            )
        if e.previous_hash != expected_prev:
            return BlockVerification(
                **common, status="PREV_LINK_BROKEN",
                reason=f"previous_hash tidak sama dengan current_hash blok #{e.ledger_id - 1}.",
            )
        if recomputed is not None and recomputed != e.current_hash:
            return BlockVerification(
                **common, status="HASH_MISMATCH",
                reason="Hash yang dihitung ulang dari isi blok berbeda dengan hash tersimpan. Isi blok telah berubah.",
            )
        if nxt is not None and nxt.previous_hash != e.current_hash:
            return BlockVerification(
                **common, status="NEXT_LINK_BROKEN",
                reason=f"previous_hash blok #{nxt.ledger_id} tidak menunjuk ke hash blok ini. Hash blok ini telah diganti.",
            )
        if recomputed is None:
            return BlockVerification(
                **common, status="LEGACY",
                reason="Blok lama: tautan rantai cocok, tetapi hash tidak dapat dihitung ulang.",
            )
        return BlockVerification(**common, status="VALID", reason="Hash dihitung ulang cocok dan tautan rantai utuh.")

    def _ensure_public(self, proposal_id: int) -> None:
        if not self.ledger.proposal_exists_with_status(proposal_id, PUBLIC_STATUSES):
            raise NotFoundError("Kampanye tidak ditemukan.", code="CAMPAIGN_NOT_FOUND")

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
        now = utc_now()

        entry = TransactionLedger(
            # ledger_id diisi eksplisit = indeks yang di-hash. Dua donasi yang membaca blok
            # terakhir yang sama akan bentrok di primary key, bukan membuat rantai bercabang.
            ledger_id=next_index,
            proposal_id=data.proposal_id,
            user_id=None,
            donor_name=ANONYMOUS_NAME if data.is_anonymous else data.donor_name,
            donor_contact=data.donor_contact,
            payment_method=data.payment_method,
            transaction_type="DONATION",
            amount=data.amount,
            donor_message=data.donor_message,
            receipt_hash=NO_RECEIPT,
            previous_hash=prev_hash,
            timestamp=now,
            hash_version=HASH_VERSION,
            current_hash=sha256_hex(
                block_payload(
                    index=next_index,
                    timestamp=now,
                    proposal_id=data.proposal_id,
                    transaction_type="DONATION",
                    amount=data.amount,
                    receipt_hash=NO_RECEIPT,
                    previous_hash=prev_hash,
                )
            ),
        )
        proposal.collected_amount = (proposal.collected_amount or 0) + data.amount
        if proposal.collected_amount >= proposal.target_amount:
            proposal.status = ProposalStatus.FUNDED
        return self.ledger.add_and_commit(entry)
