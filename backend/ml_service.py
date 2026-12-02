import hashlib
import threading
from pathlib import Path
from typing import List

import numpy as np

from ml_models.inference_utils import CFG, MODEL, THRESHOLD, keputusan, siapkan

_lock = threading.Lock()  # jaga-jaga soal thread-safety predict()

# Hash file model, dicatat di DB supaya keputusan bisa diaudit dan direproduksi
_model_path = Path(__file__).parent / "ml_models" / CFG["model"]
MODEL_VERSION = hashlib.sha256(_model_path.read_bytes()).hexdigest()


def warmup() -> None:
    """Satu prediksi dummy supaya request pertama tidak lambat."""
    h, w = CFG["img_size"]
    with _lock:
        MODEL.predict(np.zeros((1, h, w, 3), dtype=np.uint8), verbose=0)


def analisis(paths: List[str]) -> dict:
    """Jalankan keputusan model untuk 3-5 foto yang sudah tersimpan di disk.

    Keputusan (AKTIF/DITOLAK) tetap berasal dari keputusan() milik model.
    p_rusak per foto dihitung terpisah dengan siapkan() + MODEL yang sama,
    hanya untuk dicatat di DB.
    """
    files = [open(p, "rb") for p in paths]
    try:
        with _lock:
            hasil = keputusan(files)

            for f in files:
                f.seek(0)
            X = np.stack([siapkan(f) for f in files])
            P = MODEL.predict(X, verbose=0)
    finally:
        for f in files:
            f.close()

    return {
        "status": hasil["status"],          # "AKTIF" atau "DITOLAK"
        "p_rusak": hasil["p_rusak"],        # rata-rata semua foto
        "alasan": hasil["alasan"],
        "per_foto": [float(p[1]) for p in P],
        "threshold": THRESHOLD,
        "model_version": MODEL_VERSION,
    }