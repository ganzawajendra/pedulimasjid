"""Fungsi hash chain (tamper-evident ledger).

Setiap kampanye punya rantai sendiri, diurutkan menurut ledger_id: previous_hash sebuah
blok = current_hash blok sebelumnya PADA KAMPANYE YANG SAMA (blok pertama kampanye menunjuk
GENESIS_HASH). Manipulasi pada satu kampanye hanya memutus rantai kampanye itu.

Versi payload:
- None (blok lama): waktu yang di-hash tidak disimpan, jadi hash blok tidak dapat
  dihitung ulang. Tautan previous_hash tetap dapat diperiksa.
- 2: hash dihitung dari kolom yang tersimpan, sehingga siapa pun dapat menghitung ulang.
- 3: seperti versi 2, ditambah nama donatur, metode pembayaran, dan uraian/pesan transaksi.
"""
import hashlib
from datetime import datetime, timezone

GENESIS_HASH = "0" * 64
HASH_VERSION = 3
RECOMPUTABLE_VERSIONS = (2, 3)


def utc_now() -> datetime:
    """Waktu UTC tanpa zona (naive), presisi mikrodetik, sama persis dengan yang disimpan DB."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def canonical_timestamp(ts: datetime) -> str:
    """Bentuk teks waktu yang di-hash: UTC, selalu 6 digit mikrodetik, akhiran Z."""
    if ts.tzinfo is not None:
        ts = ts.astimezone(timezone.utc).replace(tzinfo=None)
    return ts.strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def escape_text(value: str | None) -> str:
    """Teks bebas di payload: '\\' dan '|' di-escape agar batas antarkolom tidak bisa digeser."""
    return (value or "").replace("\\", "\\\\").replace("|", "\\|")


def block_payload(
    *,
    index: int,
    timestamp: datetime,
    proposal_id: int,
    transaction_type: str,
    amount: int,
    receipt_hash: str,
    previous_hash: str,
    donor_name: str | None = None,
    payment_method: str | None = None,
    message: str | None = None,
    version: int = HASH_VERSION,
) -> str:
    """Teks yang di-hash (dipisah '|', urutan tetap). Versi 3 menambah nama, metode bayar, dan uraian."""
    parts = [
        f"v{version}",
        str(index),
        canonical_timestamp(timestamp),
        str(proposal_id),
        transaction_type,
        str(amount),
    ]
    if version >= 3:
        parts += [escape_text(donor_name), escape_text(payment_method), escape_text(message)]
    parts += [receipt_hash, previous_hash]
    return "|".join(parts)


def sha256_hex(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def hash_file_bytes(file_bytes: bytes) -> str:
    """SHA-256 dari bukti fisik (nota kuitansi / foto)."""
    return hashlib.sha256(file_bytes).hexdigest()
