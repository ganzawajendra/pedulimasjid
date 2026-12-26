from dataclasses import dataclass
from typing import Dict, Iterable, List, Optional, Sequence

from app.core.clock import today_wib
from app.core.exceptions import BadRequestError, ConflictError, NotFoundError, UnprocessableError
from app.modules.auth.models import User
from app.modules.campaign.models import ProposalStatus
from app.modules.campaign.photo_storage import PhotoStorage, RawPhoto, validate_image
from app.modules.transaction.hash_chain import (
    GENESIS_HASH,
    HASH_VERSION,
    RECOMPUTABLE_VERSIONS,
    block_payload,
    hash_file_bytes,
    sha256_hex,
    utc_now,
)
from app.modules.transaction.models import TransactionLedger
from app.modules.transaction.repository import LedgerRepository
from app.modules.transaction.schemas import (
    BlockVerification,
    DonationCreate,
    LedgerIntegrity,
    LedgerVerificationResponse,
)

NO_RECEIPT = "NO_RECEIPT"
MIN_DONATION = 10_000
MIN_WITHDRAWAL = 10_000
RECEIPT_SUBDIR = "receipts"
ANONYMOUS_NAME = "Hamba Allah"
# Sama dengan kampanye yang tampil di endpoint publik kampanye
PUBLIC_STATUSES = (ProposalStatus.ACTIVE, ProposalStatus.FUNDED)
# Status blok yang tidak menandakan manipulasi
OK_STATUSES = ("VALID", "LEGACY")


@dataclass(frozen=True)
class NewWithdrawal:
    description: str
    amount: int
    receipt: Optional[RawPhoto]


class TransactionService:
    def __init__(self, ledger: LedgerRepository, receipts: Optional[PhotoStorage] = None):
        self.ledger = ledger
        self.receipts = receipts or PhotoStorage(subdir=RECEIPT_SUBDIR)

    def list_for_takmir(self, takmir: User) -> List[TransactionLedger]:
        return self.ledger.list_for_takmir(takmir.user_id)

    def list_public_for_campaign(self, proposal_id: int) -> List[TransactionLedger]:
        """Mutasi kas (donasi masuk & pengeluaran) kampanye yang tampil publik."""
        self._ensure_public(proposal_id)
        return self.ledger.list_for_proposal(proposal_id)

    def verify_public_campaign(self, proposal_id: int) -> LedgerVerificationResponse:
        """Hitung ulang hash tiap blok kampanye dan periksa tautan rantai kampanye itu."""
        self._ensure_public(proposal_id)
        blocks = verify_chain(self.ledger.list_for_proposal(proposal_id), self.receipts)

        broken = [b for b in blocks if b.status not in OK_STATUSES]
        verified = sum(b.status == "VALID" for b in blocks)
        legacy = sum(b.status == "LEGACY" for b in blocks)
        if not blocks:
            message = "Belum ada blok transaksi pada kampanye ini."
        elif broken:
            message = (
                f"Ditemukan {len(broken)} blok yang tidak cocok, mulai blok #{broken[0].ledger_id}. "
                "Data mutasi kas kampanye ini telah diubah di luar aplikasi."
            )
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

    def integrity_of(self, proposal_ids: Iterable[int]) -> Dict[int, LedgerIntegrity]:
        """Ringkasan integritas rantai beberapa kampanye sekaligus (untuk red flag)."""
        ids = list(set(proposal_ids))
        by_campaign: Dict[int, List[TransactionLedger]] = {pid: [] for pid in ids}
        for e in self.ledger.list_for_proposals(ids):
            by_campaign[e.proposal_id].append(e)
        now = utc_now()
        out = {}
        for pid, entries in by_campaign.items():
            broken = [b for b in verify_chain(entries, self.receipts) if b.status not in OK_STATUSES]
            out[pid] = LedgerIntegrity(
                is_valid=not broken,
                total_blocks=len(entries),
                broken_blocks=len(broken),
                first_broken_block=broken[0].ledger_id if broken else None,
                checked_at=now,
            )
        return out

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

        entry = TransactionLedger(
            proposal_id=data.proposal_id,
            user_id=None,
            donor_name=ANONYMOUS_NAME if data.is_anonymous else data.donor_name,
            donor_contact=data.donor_contact,
            payment_method=data.payment_method,
            transaction_type="DONATION",
            amount=data.amount,
            donor_message=data.donor_message,
            receipt_hash=NO_RECEIPT,
        )
        self._seal(entry)
        proposal.collected_amount = (proposal.collected_amount or 0) + data.amount
        if proposal.collected_amount >= proposal.target_amount:
            proposal.status = ProposalStatus.FUNDED
        return self.ledger.add_and_commit(entry)

    def withdraw(self, takmir: User, proposal_id: int, data: NewWithdrawal) -> TransactionLedger:
        """Pencairan kas oleh takmir: foto nota di-hash (r_N) lalu blok EXPENSE masuk rantai."""
        proposal = self.ledger.get_owned_proposal(proposal_id, takmir.user_id)
        if not proposal:
            raise NotFoundError("Kampanye tidak ditemukan.", code="CAMPAIGN_NOT_FOUND")
        if proposal.status not in PUBLIC_STATUSES:
            raise ConflictError("Kampanye ini belum/tidak lolos verifikasi.", code="CAMPAIGN_NOT_ELIGIBLE")
        if data.amount < MIN_WITHDRAWAL:
            raise BadRequestError("Minimal pencairan Rp 10.000.", code="WITHDRAWAL_BELOW_MINIMUM")
        balance = self.ledger.balance(proposal_id)
        if data.amount > balance:
            raise BadRequestError(
                f"Nominal pencairan melebihi saldo kas kampanye (Rp {balance:,}).".replace(",", "."),
                code="INSUFFICIENT_BALANCE",
            )
        if data.receipt is None:
            raise UnprocessableError("Foto nota belanja wajib diunggah.", code="RECEIPT_REQUIRED")
        ext = validate_image(data.receipt)

        url = self.receipts.save(data.receipt.data, ext)
        entry = TransactionLedger(
            proposal_id=proposal_id,
            user_id=takmir.user_id,
            transaction_type="EXPENSE",
            amount=data.amount,
            donor_message=data.description,
            receipt_photo_url=url,
            receipt_hash=hash_file_bytes(data.receipt.data),
        )
        self._seal(entry)
        try:
            return self.ledger.add_and_commit(entry)
        except Exception:
            self.receipts.delete([url])
            raise

    def _seal(self, entry: TransactionLedger) -> None:
        """Isi indeks, waktu, previous_hash, dan current_hash (rumus H_N) untuk blok baru."""
        # ledger_id (i_N) tetap nomor urut global dan diisi eksplisit = indeks yang di-hash.
        # Dua transaksi yang membaca blok terakhir yang sama bentrok di primary key, dan yang
        # kalah ditolak (LEDGER_CONFLICT). Nomor ini dibaca SEBELUM blok terakhir kampanye:
        # blok yang tersimpan di antara kedua pembacaan pasti memakai nomor yang sama.
        last = self.ledger.last()
        entry.ledger_id = (last.ledger_id + 1) if last else 1
        # Rantai per kampanye: H_N-1 = hash blok terakhir pada kampanye yang sama.
        prev = self.ledger.last_for_proposal(entry.proposal_id)
        entry.previous_hash = prev.current_hash if prev else GENESIS_HASH
        entry.timestamp = utc_now()
        entry.hash_version = HASH_VERSION
        entry.current_hash = sha256_hex(
            block_payload(
                index=entry.ledger_id,
                timestamp=entry.timestamp,
                proposal_id=entry.proposal_id,
                transaction_type=entry.transaction_type,
                amount=entry.amount,
                donor_name=entry.donor_name,
                payment_method=entry.payment_method,
                message=entry.donor_message,
                receipt_hash=entry.receipt_hash or NO_RECEIPT,
                previous_hash=entry.previous_hash,
            )
        )


# --------------------------------------------------------------------- verifikasi
def verify_chain(entries: Sequence[TransactionLedger], receipts: PhotoStorage) -> List[BlockVerification]:
    """Verifikasi rantai SATU kampanye. entries = semua blok kampanye itu, urut ledger_id.

    Tiap blok diperiksa terhadap blok sebelum dan sesudahnya DI KAMPANYE YANG SAMA:
    - previous_hash harus sama dengan current_hash blok sebelumnya (blok pertama: genesis);
    - hash dihitung ulang dari isi blok harus sama dengan current_hash;
    - previous_hash blok sesudahnya harus menunjuk ke blok ini (menangkap hash yang dihitung ulang);
    - SHA-256 file nota harus sama dengan receipt_hash.
    """
    return [
        _verify_block(e, entries[i - 1] if i > 0 else None, entries[i + 1] if i + 1 < len(entries) else None, receipts)
        for i, e in enumerate(entries)
    ]


def _verify_block(
    e: TransactionLedger,
    prev: Optional[TransactionLedger],
    nxt: Optional[TransactionLedger],
    receipts: PhotoStorage,
) -> BlockVerification:
    expected_prev = prev.current_hash if prev else GENESIS_HASH
    common = dict(
        ledger_id=e.ledger_id,
        hash_version=e.hash_version,
        stored_hash=e.current_hash,
        previous_block_id=prev.ledger_id if prev else None,
        expected_previous_hash=expected_prev,
        next_block_id=nxt.ledger_id if nxt else None,
        next_block_previous_hash=nxt.previous_hash if nxt else None,
    )

    payload = recomputed = None
    if e.hash_version in RECOMPUTABLE_VERSIONS:
        payload = block_payload(
            version=e.hash_version,
            index=e.ledger_id,
            timestamp=e.timestamp,
            proposal_id=e.proposal_id,
            transaction_type=e.transaction_type,
            amount=e.amount,
            donor_name=e.donor_name,
            payment_method=e.payment_method,
            message=e.donor_message,
            receipt_hash=e.receipt_hash or NO_RECEIPT,
            previous_hash=e.previous_hash,
        )
        recomputed = sha256_hex(payload)
    common.update(payload=payload, recomputed_hash=recomputed)

    if e.previous_hash != expected_prev:
        where = f"blok #{prev.ledger_id}" if prev else "nilai awal rantai (genesis)"
        return BlockVerification(
            **common, status="PREV_LINK_BROKEN",
            reason=f"previous_hash tidak sama dengan hash {where}. Ada blok sebelumnya yang dihapus atau diubah.",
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
    if e.receipt_photo_url:
        file_bytes = receipts.read(e.receipt_photo_url)
        if file_bytes is None:
            return BlockVerification(
                **common, status="RECEIPT_MISSING",
                reason="File foto nota tidak ditemukan di server.",
            )
        if hash_file_bytes(file_bytes) != e.receipt_hash:
            return BlockVerification(
                **common, status="RECEIPT_MISMATCH",
                reason="Hash file foto nota berbeda dengan receipt_hash blok. File nota telah diganti.",
            )
    if recomputed is None:
        return BlockVerification(
            **common, status="LEGACY",
            reason="Blok lama: tautan rantai cocok, tetapi hash tidak dapat dihitung ulang.",
        )
    return BlockVerification(**common, status="VALID", reason="Hash dihitung ulang cocok dan tautan rantai utuh.")
