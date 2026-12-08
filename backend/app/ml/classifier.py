"""Kontrak (port) klasifikasi foto yang dipakai modul campaign.

Modul campaign hanya bergantung pada antarmuka ini, bukan pada TensorFlow.
Bila nanti ML dipisah menjadi microservice, cukup buat implementasi baru
(mis. klien HTTP) dengan method yang sama.
"""
from dataclasses import dataclass
from typing import List, Optional, Protocol, Sequence


@dataclass(frozen=True)
class MosqueCheck:
    """Hasil Model A pada foto konteks."""
    is_mosque: bool
    p_mosque: float
    threshold: float
    reason: Optional[str]          # pesan penolakan bila bukan masjid
    model_version: str


@dataclass(frozen=True)
class DamageAssessment:
    """Hasil Model B pada foto close-up kerusakan."""
    is_damaged: bool
    p_damage_mean: float
    p_damage_per_photo: List[float]
    threshold: float
    reason: Optional[str]          # pesan penolakan bila tidak rusak
    model_version: str


class PhotoClassifier(Protocol):
    def check_mosque(self, image: bytes) -> MosqueCheck: ...

    def assess_damage(self, images: Sequence[bytes]) -> DamageAssessment: ...

    def warmup(self) -> None: ...
