"""Fixture pengujian. Environment diatur SEBELUM app diimpor."""
import io
import os
import shutil
import tempfile
from datetime import timedelta
from pathlib import Path

_TMP = Path(tempfile.mkdtemp(prefix="pedulimasjid-test-"))
os.environ["DATABASE_URL"] = f"sqlite:///{(_TMP / 'test.db').as_posix()}"
os.environ["UPLOAD_DIR"] = str(_TMP / "uploads")
os.environ["SECRET_KEY"] = "test-secret"
os.environ["ALGORITHM"] = "HS256"
os.environ["ML_PRELOAD"] = "0"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

from app.core.clock import today_wib  # noqa: E402
from app.core.database import Base, SessionLocal, engine  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.main import app  # noqa: E402
from app.ml import DamageAssessment, MosqueCheck  # noqa: E402
from app.modules.auth.models import User  # noqa: E402
from app.modules.campaign.router import get_classifier_provider  # noqa: E402

UPLOAD_ROOT = _TMP / "uploads"


class FakeClassifier:
    """Pengganti Model A/B. Atur p_mosque / p_damage per tes."""

    def __init__(self):
        self.p_mosque = 0.95
        self.p_damage = [0.9, 0.8, 0.7]
        self.fail = False
        self.calls = {"a": 0, "b": 0}

    def warmup(self):
        pass

    def check_mosque(self, image: bytes) -> MosqueCheck:
        self.calls["a"] += 1
        if self.fail:
            raise RuntimeError("model rusak")
        ok = self.p_mosque >= 0.8897
        return MosqueCheck(ok, self.p_mosque, 0.8897, None if ok else "bukan masjid", "hash-a")

    def assess_damage(self, images) -> DamageAssessment:
        self.calls["b"] += 1
        per = self.p_damage[: len(images)] + [self.p_damage[-1]] * (len(images) - len(self.p_damage))
        mean = sum(per) / len(per)
        ok = mean >= 0.5
        return DamageAssessment(ok, mean, per, 0.5, None if ok else "tidak rusak", "hash-b")


def make_image(fmt: str = "JPEG", size=(64, 48)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, (120, 80, 40)).save(buf, format=fmt)
    return buf.getvalue()


@pytest.fixture
def fake_clf():
    return FakeClassifier()


@pytest.fixture
def client(fake_clf):
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    shutil.rmtree(UPLOAD_ROOT / "campaign_photos", ignore_errors=True)
    app.dependency_overrides[get_classifier_provider] = lambda: (lambda: fake_clf)
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def _register_login(client, email="takmir@test.id"):
    client.post("/api/v1/auth/register", json={"full_name": "Takmir", "email": email, "password": "rahasia"})
    tok = client.post("/api/v1/auth/login", data={"username": email, "password": "rahasia"}).json()["access_token"]
    return {"Authorization": f"Bearer {tok}"}


@pytest.fixture
def takmir(client):
    return _register_login(client)


@pytest.fixture
def other_takmir(client):
    return _register_login(client, "lain@test.id")


@pytest.fixture
def donatur(client):
    db = SessionLocal()
    db.add(User(full_name="D", email="donatur@test.id", password_hash=hash_password("rahasia"), role="donatur"))
    db.commit()
    db.close()
    tok = client.post("/api/v1/auth/login", data={"username": "donatur@test.id", "password": "rahasia"}).json()["access_token"]
    return {"Authorization": f"Bearer {tok}"}


def create_mosque(client, headers) -> int:
    r = client.post(
        "/api/v1/mosques",
        json={"mosque_name": "Al-Ikhlas", "address": "Jl. A", "city": "Kota", "bank_account_number": "123"},
        headers=headers,
    )
    assert r.status_code == 201
    return r.json()["mosque_id"]


@pytest.fixture
def mosque_id(client, takmir):
    return create_mosque(client, takmir)


def campaign_form(mosque_id: int, **over):
    data = {
        "title": "Perbaikan atap",
        "description": "Atap masjid bocor dan perlu diganti.",
        "target_amount": "1000000",
        "end_date": (today_wib() + timedelta(days=30)).isoformat(),
        "mosque_id": str(mosque_id),
    }
    data.update(over)
    return data


def campaign_files(n_damage: int = 3, context: bool = True, context_bytes: bytes | None = None, damage_bytes: bytes | None = None):
    files = []
    if context:
        files.append(("context_photo", ("konteks.jpg", context_bytes or make_image(), "image/jpeg")))
    for i in range(n_damage):
        files.append(("damage_photos", (f"rusak{i}.jpg", damage_bytes or make_image(), "image/jpeg")))
    return files


def saved_files():
    d = UPLOAD_ROOT / "campaign_photos"
    return sorted(d.iterdir()) if d.exists() else []
