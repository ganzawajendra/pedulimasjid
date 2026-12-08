"""Implementasi PhotoClassifier yang menjalankan Model A dan Model B di proses ini.

File di ml_models/ (model .keras, konfigurasi JSON, inference_*.py) adalah
hasil akhir bagian ML dan tidak diubah di sini. Ambang, pesan, dan praproses
seluruhnya berasal dari modul dan JSON tersebut.
"""
import hashlib
import io
import threading
from pathlib import Path
from typing import Sequence

import numpy as np

from app.ml.classifier import DamageAssessment, MosqueCheck


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


class LocalPhotoClassifier:
    def __init__(self):
        # Import di sini: TensorFlow + model baru dimuat saat kelas dibuat (sekali).
        from ml_models.model_a import inference_a as model_a
        from ml_models.model_b import inference_utils as model_b

        self._a = model_a
        self._b = model_b
        self._lock = threading.Lock()  # model.predict tidak dijamin thread-safe
        self.model_a_version = _sha256(Path(model_a.DIR) / model_a.CFG["model"])
        self.model_b_version = _sha256(Path(model_b.DIR) / model_b.CFG["model"])

    def warmup(self) -> None:
        """Satu prediksi dummy per model supaya request pertama tidak lambat."""
        with self._lock:
            for mod in (self._a, self._b):
                h, w = mod.CFG["img_size"]
                mod.MODEL.predict(np.zeros((1, h, w, 3), dtype=np.uint8), verbose=0)

    def check_mosque(self, image: bytes) -> MosqueCheck:
        with self._lock:
            hasil = self._a.cek_masjid(io.BytesIO(image))
        return MosqueCheck(
            is_mosque=bool(hasil["masjid"]),
            p_mosque=float(hasil["p_masjid"]),
            threshold=float(self._a.THRESHOLD),
            reason=hasil["alasan"],
            model_version=self.model_a_version,
        )

    def assess_damage(self, images: Sequence[bytes]) -> DamageAssessment:
        b = self._b
        with self._lock:
            X = np.stack([b.siapkan(io.BytesIO(data)) for data in images])
            P = b.MODEL.predict(X, verbose=0)
        # Aturan identik dengan inference_utils.keputusan(), tetapi dengan satu kali
        # predict supaya P(Rusak) per foto ikut tersedia untuk dicatat.
        # Kesetaraannya diuji di tests/test_ml_local_classifier.py.
        rata = P.mean(axis=0)
        p_rusak = float(rata[1])
        rusak = p_rusak >= b.THRESHOLD
        return DamageAssessment(
            is_damaged=rusak,
            p_damage_mean=p_rusak,
            p_damage_per_photo=[float(p[1]) for p in P],
            threshold=float(b.THRESHOLD),
            reason=None if rusak else b.PESAN[str(int(rata.argmax()))],
            model_version=self.model_b_version,
        )
