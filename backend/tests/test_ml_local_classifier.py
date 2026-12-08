"""Uji adapter model asli (memuat TensorFlow, lebih lambat).

Memastikan LocalPhotoClassifier memberi hasil yang identik dengan fungsi
dari bagian ML (cek_masjid dan keputusan) yang tidak diubah.
Dilewati bila foto di foto_uji/ tidak tersedia.
Hanya tes ini: pytest -m ml. Tanpa tes ini (lebih cepat): pytest -m "not ml"
"""
import io
from pathlib import Path

import pytest

pytestmark = pytest.mark.ml

FOTO = Path(__file__).resolve().parents[1] / "foto_uji"
NAMA = ["utuh_1.jpg", "rusak_1.jpg", "tidak_valid_1.jpeg"]

if not all((FOTO / n).exists() for n in NAMA):
    pytest.skip("foto_uji/ tidak lengkap", allow_module_level=True)


@pytest.fixture(scope="module")
def clf():
    from app.ml.local_classifier import LocalPhotoClassifier

    return LocalPhotoClassifier()


def _bytes(n):
    return (FOTO / n).read_bytes()


@pytest.mark.parametrize("nama", NAMA)
def test_model_a_matches_cek_masjid(clf, nama):
    from ml_models.model_a.inference_a import cek_masjid

    ref = cek_masjid(io.BytesIO(_bytes(nama)))
    got = clf.check_mosque(_bytes(nama))
    assert got.is_mosque == ref["masjid"]
    assert got.p_mosque == pytest.approx(ref["p_masjid"], abs=1e-6)
    assert got.reason == ref["alasan"]


@pytest.mark.parametrize(
    "fotos",
    [
        ["rusak_1.jpg"] * 3,
        ["utuh_1.jpg"] * 3,
        ["tidak_valid_1.jpeg"] * 3,
        ["rusak_1.jpg", "utuh_1.jpg", "tidak_valid_1.jpeg", "rusak_1.jpg"],
    ],
)
def test_model_b_matches_keputusan(clf, fotos):
    from ml_models.model_b.inference_utils import keputusan

    ref = keputusan([io.BytesIO(_bytes(n)) for n in fotos])
    got = clf.assess_damage([_bytes(n) for n in fotos])
    assert got.is_damaged == (ref["status"] == "AKTIF")
    assert got.p_damage_mean == pytest.approx(ref["p_rusak"], abs=1e-6)
    assert got.p_damage_mean == pytest.approx(sum(got.p_damage_per_photo) / len(fotos), abs=1e-6)
    if ref["status"] == "DITOLAK":
        assert got.reason == ref["alasan"]
    else:
        assert got.reason is None


def test_model_versions_are_sha256(clf):
    assert len(clf.model_a_version) == 64 and len(clf.model_b_version) == 64
    assert clf.model_a_version != clf.model_b_version
