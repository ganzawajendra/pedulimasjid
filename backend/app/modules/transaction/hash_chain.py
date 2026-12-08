"""Fungsi hash chain (tamper-evident ledger)."""
import hashlib
from typing import Any, Dict, List

GENESIS_HASH = "0" * 64


def donation_hash(index: int, timestamp_iso: str, amount: int, previous_hash: str) -> str:
    """Hash blok donasi masuk (format payload sama dengan versi sebelumnya)."""
    raw = f"{index} | {timestamp_iso} | DONATION | {amount} | NO_RECEIPT | {previous_hash}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def calculate_hash(index: int, timestamp: str, transaction_type: str, amount: int, evidence_hash: str, previous_hash: str) -> str:
    """SHA-256(index + timestamp + transaction_type + amount + evidence_hash + previous_hash)."""
    payload = f"{index}{timestamp}{transaction_type}{amount}{evidence_hash}{previous_hash}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def hash_file_bytes(file_bytes: bytes) -> str:
    """SHA-256 dari bukti fisik (nota kuitansi / foto)."""
    return hashlib.sha256(file_bytes).hexdigest()


def verify_chain_integrity(ledger: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Verifikasi seluruh rantai ledger dari blok genesis hingga blok terakhir."""
    if not ledger or len(ledger) <= 1:
        return {"is_valid": True, "message": "Ledger masih berisi Genesis block saja / valid"}

    for i in range(1, len(ledger)):
        curr, prev = ledger[i], ledger[i - 1]
        if curr["previous_hash"] != prev["current_hash"]:
            return {
                "is_valid": False,
                "broken_at_index": i,
                "reason": f"Rantai terputus pada blok {i}. Previous hash tidak cocok dengan current hash sebelumnya.",
            }
        recalculated = calculate_hash(
            index=curr["index"],
            timestamp=curr["timestamp"],
            transaction_type=curr["transaction_type"],
            amount=curr["amount"],
            evidence_hash=curr["evidence_hash"],
            previous_hash=curr["previous_hash"],
        )
        if recalculated != curr["current_hash"]:
            return {"is_valid": False, "broken_at_index": i, "reason": f"Data terbukti dimanipulasi pada blok {i}!"}

    return {"is_valid": True, "message": "Seluruh rantai ledger valid dan utuh (Tamper-evident verified)"}
