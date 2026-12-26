"""Pengujian keandalan deteksi manipulasi Cryptographic Hash Chain (subbab 2.3.4).

Setiap skenario dijalankan pada database SQLite dan folder nota SEMENTARA yang baru,
sehingga database pengembangan tidak tersentuh:
  1. bangun rantai dasar lewat service yang sama dengan aplikasi (donasi + pencairan bernota),
  2. manipulasi satu kolom / file / blok LANGSUNG di database atau disk (tanpa lewat aplikasi),
  3. jalankan verifikasi rantai semua kampanye (sama dengan GET /campaigns/{id}/ledger/verify),
  4. catat apakah manipulasi terdeteksi dan status apa yang dilaporkan.

Bagian A: tiap skenario sekali, dengan blok target tetap (tabel skenario).
Bagian B: tiap skenario diulang N kali dengan blok target dan nilai acak (tingkat deteksi).
Bagian C: skenario di luar kemampuan hash chain (batasan), dilaporkan apa adanya.

Pemakaian (dari folder backend/):
    python -m scripts.uji_manipulasi [--trials 30] [--seed 2026] [--out docs/hasil-uji-manipulasi]
"""
import argparse
import csv
import io
import os
import random
import shutil
import sys
import tempfile
import time
from dataclasses import dataclass
from datetime import timedelta
from pathlib import Path
from typing import Callable, Dict, List, Optional

_TMP_ROOT = Path(tempfile.mkdtemp(prefix="uji-manipulasi-"))
# Diatur sebelum app diimpor supaya tidak pernah memakai database .env
os.environ["DATABASE_URL"] = f"sqlite:///{(_TMP_ROOT / 'tidak-dipakai.db').as_posix()}"
os.environ["UPLOAD_DIR"] = str(_TMP_ROOT / "uploads")
os.environ.setdefault("SECRET_KEY", "uji-manipulasi")
os.environ["ML_PRELOAD"] = "0"

from PIL import Image  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import Session, sessionmaker  # noqa: E402

from app.core.clock import today_wib  # noqa: E402
from app.core.database import Base  # noqa: E402
from app.modules.auth.models import User  # noqa: E402,F401
from app.modules.campaign.models import Proposal, ProposalStatus  # noqa: E402
from app.modules.campaign.photo_storage import PhotoStorage, RawPhoto  # noqa: E402
from app.modules.mosque.models import Mosque  # noqa: E402
from app.modules.transaction.hash_chain import block_payload, sha256_hex  # noqa: E402
from app.modules.transaction.models import TransactionLedger  # noqa: E402
from app.modules.transaction.repository import LedgerRepository  # noqa: E402
from app.modules.transaction.schemas import DonationCreate  # noqa: E402
from app.modules.transaction.service import RECEIPT_SUBDIR, NewWithdrawal, TransactionService  # noqa: E402

OK_STATUSES = {"VALID", "LEGACY"}


# ------------------------------------------------------------------ lingkungan uji
@dataclass
class Env:
    root: Path
    session: Session
    service: TransactionService
    receipts: PhotoStorage
    campaigns: List[int]

    def row(self, ledger_id: int) -> Optional[TransactionLedger]:
        return self.session.get(TransactionLedger, ledger_id)

    def rows(self) -> List[TransactionLedger]:
        return self.session.query(TransactionLedger).order_by(TransactionLedger.ledger_id).all()

    def receipt_path(self, row: TransactionLedger) -> Path:
        return self.root / "uploads" / row.receipt_photo_url.removeprefix("/uploads/")


def receipt_image(rng: random.Random) -> bytes:
    buf = io.BytesIO()
    color = tuple(rng.randrange(256) for _ in range(3))
    Image.new("RGB", (64, 48), color).save(buf, format="PNG")
    return buf.getvalue()


def build_chain(rng: random.Random, n_donations: int = 6, n_withdrawals: int = 3) -> Env:
    """Rantai dasar: 2 kampanye, donasi dan pencairan bernota berselang-seling."""
    root = Path(tempfile.mkdtemp(dir=_TMP_ROOT))
    engine = create_engine(f"sqlite:///{(root / 'uji.db').as_posix()}")
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine)()

    takmir = User(full_name="Takmir Uji", email="uji@uji.id", password_hash="-", role="takmir")
    session.add(takmir)
    session.flush()
    mosque = Mosque(takmir_id=takmir.user_id, mosque_name="Masjid Uji", address="Jl. Uji", city="Kota", bank_account_number="1")
    session.add(mosque)
    session.flush()
    campaigns = []
    for i in range(2):
        p = Proposal(
            mosque_id=mosque.mosque_id,
            title=f"Kampanye {i + 1}",
            description="Kampanye untuk pengujian manipulasi.",
            target_amount=1_000_000_000,
            collected_amount=0,
            end_date=today_wib() + timedelta(days=30),
            status=ProposalStatus.ACTIVE,
        )
        session.add(p)
        session.flush()
        campaigns.append(p.proposal_id)
    session.commit()

    receipts = PhotoStorage(root=root / "uploads", subdir=RECEIPT_SUBDIR)
    service = TransactionService(LedgerRepository(session), receipts)
    ops = ["D"] * n_donations + ["E"] * n_withdrawals
    rng.shuffle(ops)
    ops = ["D", "D"] + ops  # pastikan ada saldo sebelum pencairan pertama
    for op in ops:
        pid = rng.choice(campaigns)
        if op == "D":
            service.donate(DonationCreate(
                proposal_id=pid, amount=rng.randrange(50, 500) * 1000, donor_name="Donatur",
                payment_method="QRIS", donor_message="Semoga berkah",
            ))
        else:
            balance = service.ledger.balance(pid)
            if balance < 20_000:
                continue
            amount = rng.randrange(10_000, balance // 2 + 1, 1000)
            service.withdraw(takmir, pid, NewWithdrawal(
                "Belanja material", amount, RawPhoto("nota.png", receipt_image(rng)),
            ))
    return Env(root, session, service, receipts, campaigns)


def verify_all(env: Env) -> Dict[int, Dict[int, str]]:
    """{kampanye: {ledger_id: status}} dari verifikasi rantai tiap kampanye."""
    env.session.expire_all()
    return {
        pid: {b.ledger_id: b.status for b in env.service.verify_public_campaign(pid).blocks}
        for pid in env.campaigns
    }


def rehash(row: TransactionLedger) -> str:
    return sha256_hex(block_payload(
        version=row.hash_version,
        index=row.ledger_id, timestamp=row.timestamp, proposal_id=row.proposal_id,
        transaction_type=row.transaction_type, amount=row.amount,
        donor_name=row.donor_name, payment_method=row.payment_method, message=row.donor_message,
        receipt_hash=row.receipt_hash or "NO_RECEIPT", previous_hash=row.previous_hash,
    ))


# ------------------------------------------------------------------ skenario
@dataclass
class Scenario:
    code: str
    name: str
    target: str  # objek yang dimanipulasi
    pick: str  # "middle" | "middle_expense" | "last"
    apply: Callable[[Env, TransactionLedger, random.Random], None]
    expected: bool  # diharapkan terdeteksi?
    note: str = ""


def _set(**changes):
    def apply(env: Env, row: TransactionLedger, rng: random.Random):
        for k, v in changes.items():
            setattr(row, k, v(row, rng) if callable(v) else v)
        env.session.commit()
    return apply


def _other_campaign(env: Env):
    return lambda row, rng: next(p for p in env.campaigns if p != row.proposal_id)


def _bump_amount(row, rng):
    return row.amount + rng.choice([1, 1000, 100_000, 1_000_000])


def apply_move_campaign(env, row, rng):
    _set(proposal_id=_other_campaign(env))(env, row, rng)


def apply_replace_receipt(env, row, rng):
    env.receipt_path(row).write_bytes(receipt_image(random.Random(rng.random())))


def apply_delete_receipt(env, row, rng):
    env.receipt_path(row).unlink()


def apply_amount_and_rehash(env, row, rng):
    row.amount = _bump_amount(row, rng)
    row.current_hash = rehash(row)
    env.session.commit()


def apply_delete_block(env, row, rng):
    env.session.delete(row)
    env.session.commit()


def apply_rewrite_rest_of_chain(env, row, rng):
    """Ubah nominal lalu hitung ulang hash blok itu DAN semua blok sesudahnya di kampanye itu."""
    row.amount = _bump_amount(row, rng)
    prev = row.previous_hash
    for r in [x for x in env.rows() if x.ledger_id >= row.ledger_id and x.proposal_id == row.proposal_id]:
        r.previous_hash = prev
        r.current_hash = rehash(r)
        prev = r.current_hash
    env.session.commit()


SCENARIOS: List[Scenario] = [
    Scenario("S01", "Ubah nominal transaksi", "kolom amount", "middle", _set(amount=_bump_amount), True),
    Scenario("S02", "Ubah waktu transaksi", "kolom timestamp", "middle",
             _set(timestamp=lambda r, g: r.timestamp - timedelta(days=g.randrange(1, 30))), True),
    Scenario("S03", "Ubah jenis transaksi", "kolom transaction_type", "middle",
             _set(transaction_type=lambda r, g: "EXPENSE" if r.transaction_type == "DONATION" else "DONATION"), True),
    Scenario("S04", "Pindahkan transaksi ke kampanye lain", "kolom proposal_id", "middle", apply_move_campaign, True),
    Scenario("S05", "Ubah hash nota di database", "kolom receipt_hash", "middle_expense",
             _set(receipt_hash=lambda r, g: sha256_hex(str(g.random()))), True),
    Scenario("S06", "Ganti file foto nota", "file nota di server", "middle_expense", apply_replace_receipt, True),
    Scenario("S07", "Hapus file foto nota", "file nota di server", "middle_expense", apply_delete_receipt, True),
    Scenario("S08", "Ubah nominal lalu hitung ulang hash blok", "amount + current_hash", "middle", apply_amount_and_rehash, True),
    Scenario("S09", "Ubah previous_hash", "kolom previous_hash", "middle",
             _set(previous_hash=lambda r, g: sha256_hex(str(g.random()))), True),
    Scenario("S10", "Ubah current_hash", "kolom current_hash", "middle",
             _set(current_hash=lambda r, g: sha256_hex(str(g.random()))), True),
    Scenario("S11", "Hapus blok di tengah rantai", "baris transaksi", "middle", apply_delete_block, True),
    Scenario("S12", "Ubah nama donatur", "kolom donor_name", "middle",
             _set(donor_name=lambda r, g: f"Nama Palsu {g.randint(1, 9999)}"), True),
    Scenario("S13", "Ubah uraian / pesan transaksi", "kolom donor_message", "middle",
             _set(donor_message=lambda r, g: f"Uraian palsu {g.randint(1, 9999)}"), True),
    Scenario("S14", "Ubah metode pembayaran", "kolom payment_method", "middle",
             _set(payment_method=lambda r, g: f"Transfer palsu {g.randint(1, 9999)}"), True),
]

LIMITATIONS: List[Scenario] = [
    Scenario("L01", "Ubah nominal blok terakhir kampanye lalu hitung ulang hash-nya", "amount + current_hash", "last",
             apply_amount_and_rehash, False, "Belum ada blok sesudahnya di kampanye itu yang menyimpan hash lama."),
    Scenario("L02", "Hapus blok terakhir kampanye", "baris transaksi", "last", apply_delete_block, False,
             "Tidak ada blok sesudahnya di kampanye itu yang kehilangan pendahulu."),
    Scenario("L03", "Ubah nominal lalu hitung ulang hash seluruh blok sesudahnya di kampanye itu", "seluruh rantai sesudahnya",
             "middle", apply_rewrite_rest_of_chain, False,
             "Rantai disusun ulang secara konsisten; butuh salinan hash di luar database (anchoring)."),
]


def pick_target(env: Env, how: str, rng: random.Random, fixed: bool) -> TransactionLedger:
    rows = env.rows()
    last_of = {r.proposal_id: r.ledger_id for r in rows}  # blok terakhir tiap kampanye
    first_of = {}
    for r in rows:
        first_of.setdefault(r.proposal_id, r.ledger_id)
    if how == "last":
        return rows[-1]  # blok terakhir di platform = blok terakhir kampanyenya
    # bukan blok pertama dan bukan blok terakhir kampanyenya (punya tetangga di kedua sisi)
    middle = [r for r in rows if first_of[r.proposal_id] != r.ledger_id != last_of[r.proposal_id]]
    if how == "middle_expense":
        middle = [r for r in middle if r.transaction_type == "EXPENSE"]
    return middle[len(middle) // 2] if fixed else rng.choice(middle)


@dataclass
class Result:
    scenario: Scenario
    ledger_id: int
    block_type: str
    detected: bool  # kampanye yang dimanipulasi ter-flag
    false_flags: int  # jumlah kampanye LAIN yang ikut ter-flag (salah tuduh)
    statuses: str
    millis: float


def run_once(sc: Scenario, rng: random.Random, fixed: bool) -> Result:
    while True:  # rantai acak bisa saja tanpa pencairan di tengah; bangun ulang bila perlu
        env = build_chain(rng)
        try:
            target = pick_target(env, sc.pick, rng, fixed)
            break
        except (IndexError, ValueError):
            env.session.close()
    ledger_id, block_type, campaign = target.ledger_id, target.transaction_type, target.proposal_id
    # S04 memindahkan blok ke kampanye lain: kampanye tujuan memang ikut menerima data palsu
    affected = set(env.campaigns) if sc.apply is apply_move_campaign else {campaign}
    before = verify_all(env)
    assert all(s in OK_STATUSES for c in before.values() for s in c.values()), f"rantai dasar tidak valid: {before}"

    sc.apply(env, target, rng)
    t0 = time.perf_counter()
    after = verify_all(env)
    millis = (time.perf_counter() - t0) * 1000
    flagged = {pid: {lid: s for lid, s in blocks.items() if s not in OK_STATUSES} for pid, blocks in after.items()}
    flagged = {pid: b for pid, b in flagged.items() if b}
    env.session.close()
    detail = "; ".join(
        f"K{pid}: " + ", ".join(f"#{lid} {s}" for lid, s in sorted(b.items())) for pid, b in sorted(flagged.items())
    )
    return Result(
        sc, ledger_id, block_type,
        detected=bool(affected & flagged.keys()),
        false_flags=len(flagged.keys() - affected),
        statuses=detail or "semua VALID",
        millis=millis,
    )


# ------------------------------------------------------------------ laporan
def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--trials", type=int, default=30, help="ulangan acak per skenario (bagian B)")
    ap.add_argument("--seed", type=int, default=2026)
    ap.add_argument("--out", default="docs/hasil-uji-manipulasi", help="awalan berkas .md dan .csv")
    args = ap.parse_args(argv)
    rng = random.Random(args.seed)

    fixed = [run_once(sc, rng, fixed=True) for sc in SCENARIOS + LIMITATIONS]
    trials: Dict[str, List[Result]] = {
        sc.code: [run_once(sc, rng, fixed=False) for _ in range(args.trials)] for sc in SCENARIOS + LIMITATIONS
    }

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    with open(out.with_suffix(".csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["kode", "skenario", "objek", "ulangan", "blok", "jenis_blok", "terdeteksi",
                    "kampanye_lain_ikut_terflag", "status", "waktu_verifikasi_ms"])
        for code, results in trials.items():
            for i, r in enumerate(results, 1):
                w.writerow([code, r.scenario.name, r.scenario.target, i, r.ledger_id, r.block_type,
                            int(r.detected), r.false_flags, r.statuses, f"{r.millis:.2f}"])

    lines = [
        "# Hasil Pengujian Keandalan Deteksi Manipulasi Hash Chain",
        "",
        f"Dibuat oleh `python -m scripts.uji_manipulasi --trials {args.trials} --seed {args.seed}`. "
        "Setiap skenario memakai database dan folder nota sementara yang baru berisi 2 kampanye dengan "
        "transaksi berselang-seling; manipulasi dilakukan langsung pada database/berkas, lalu verifikasi "
        "rantai dijalankan untuk setiap kampanye.",
        "",
        "Rumus blok: `H_N = SHA-256(\"v3|i_N|t_N|p_N|k_N|a_N|n_N|m_N|u_N|r_N|H_N-1\")` (n_N = nama donatur, m_N = metode pembayaran, u_N = uraian/pesan; karakter \\\\ dan | di dalamnya di-escape), dengan H_N-1 = hash blok "
        "sebelumnya **pada kampanye yang sama** (rantai per kampanye). Verifikasi menghitung ulang H_N, "
        "mencocokkan previous_hash dengan blok sebelum dan sesudahnya di kampanye itu, serta menghitung ulang "
        "SHA-256 file nota (r_N). Kampanye dengan blok yang tidak cocok diberi **red flag**.",
        "",
        "*Terdeteksi* = kampanye yang dimanipulasi ter-flag. *Salah tuduh* = kampanye lain yang ikut ter-flag "
        "padahal datanya tidak diubah (pada S04, kampanye tujuan ikut dihitung sebagai kampanye yang dimanipulasi).",
        "",
        "## A. Skenario manipulasi (blok target di tengah rantai kampanye)",
        "",
        "| Kode | Skenario | Objek dimanipulasi | Blok | Diharapkan | Hasil | Salah tuduh | Status yang dilaporkan |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for r in fixed:
        sc = r.scenario
        lines.append(
            f"| {sc.code} | {sc.name} | {sc.target} | #{r.ledger_id} ({r.block_type}) | "
            f"{'Terdeteksi' if sc.expected else 'Tidak terdeteksi'} | "
            f"{'Terdeteksi' if r.detected else 'Tidak terdeteksi'} | {r.false_flags} | {r.statuses} |"
        )

    lines += [
        "",
        f"## B. Tingkat deteksi ({args.trials} ulangan acak per skenario)",
        "",
        "Blok target, nilai pengganti, dan susunan rantai diacak tiap ulangan.",
        "",
        "| Kode | Skenario | Terdeteksi | Tingkat deteksi | Salah tuduh | Rata-rata waktu verifikasi |",
        "|---|---|---|---|---|---|",
    ]
    in_scope_hits = in_scope_total = total_false = 0
    for sc in SCENARIOS + LIMITATIONS:
        results = trials[sc.code]
        hits = sum(r.detected for r in results)
        avg = sum(r.millis for r in results) / len(results)
        false = sum(r.false_flags > 0 for r in results)
        total_false += false
        if sc.expected:
            in_scope_hits += hits
            in_scope_total += len(results)
        lines.append(
            f"| {sc.code} | {sc.name} | {hits}/{len(results)} | {hits / len(results):.0%} | "
            f"{false}/{len(results)} | {avg:.1f} ms |"
        )
    all_runs = sum(len(r) for r in trials.values())
    lines += [
        "",
        f"Skenario S01–S{len(SCENARIOS):02d} terdeteksi **{in_scope_hits}/{in_scope_total} "
        f"({in_scope_hits / in_scope_total:.1%})**. Salah tuduh (kampanye lain ikut ter-flag): "
        f"**{total_false}/{all_runs} ulangan**.",
        "",
        "## C. Batasan (skenario yang memang tidak terdeteksi)",
        "",
        "| Kode | Skenario | Penjelasan |",
        "|---|---|---|",
    ]
    for sc in LIMITATIONS:
        lines.append(f"| {sc.code} | {sc.name} | {sc.note} |")
    out.with_suffix(".md").write_text("\n".join(lines) + "\n", encoding="utf-8")

    print("\n".join(lines))
    print(f"\nTersimpan: {out.with_suffix('.md')} dan {out.with_suffix('.csv')}")
    mismatched = [r.scenario.code for r in fixed if r.detected != r.scenario.expected or r.false_flags]
    shutil.rmtree(_TMP_ROOT, ignore_errors=True)
    if mismatched:
        print(f"PERINGATAN: hasil tidak sesuai harapan pada {mismatched}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
