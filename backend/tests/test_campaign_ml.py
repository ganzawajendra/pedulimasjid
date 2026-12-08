"""Alur keputusan kampanye: validasi foto -> Model A -> Model B."""
from datetime import timedelta

import pytest

from app.core.clock import today_wib
from tests.conftest import campaign_files, campaign_form, create_mosque, make_image, saved_files


def post(client, headers, mosque_id, files, **form):
    return client.post("/api/v1/campaigns", data=campaign_form(mosque_id, **form), files=files, headers=headers)


def err(r):
    return r.json()["error"]["code"]


# ---------------------------------------------------------------- keputusan
def test_active_when_mosque_and_damaged(client, takmir, mosque_id, fake_clf):
    r = post(client, takmir, mosque_id, campaign_files(3))
    assert r.status_code == 201
    j = r.json()
    assert j["status"] == "active"
    assert j["p_masjid"] == pytest.approx(0.95)
    assert j["p_rusak_mean"] == pytest.approx(0.8)
    assert j["rejected_by"] is None and j["rejection_reason"] is None
    kinds = [p["kind"] for p in j["photos"]]
    assert kinds == ["context", "damage", "damage", "damage"]
    assert [p["p_rusak"] for p in j["photos"]] == [None, 0.9, 0.8, 0.7]
    assert j["mosque"]["mosque_id"] == mosque_id
    # foto bisa diakses lewat /uploads
    assert client.get(j["photos"][0]["url"]).status_code == 200


def test_rejected_by_model_a_skips_model_b(client, takmir, mosque_id, fake_clf):
    fake_clf.p_mosque = 0.5
    r = post(client, takmir, mosque_id, campaign_files(4))
    assert r.status_code == 201
    j = r.json()
    assert j["status"] == "rejected"
    assert j["rejected_by"] == "model_a"
    assert j["rejection_reason"] == "bukan masjid"
    assert j["p_masjid"] == pytest.approx(0.5)
    assert j["p_rusak_mean"] is None
    assert fake_clf.calls == {"a": 1, "b": 0}
    # foto tetap disimpan, P(Rusak) kosong
    assert len(j["photos"]) == 5
    assert all(p["p_rusak"] is None for p in j["photos"])
    assert len(saved_files()) == 5


def test_rejected_by_model_b(client, takmir, mosque_id, fake_clf):
    fake_clf.p_damage = [0.2, 0.3, 0.4]
    r = post(client, takmir, mosque_id, campaign_files(3))
    j = r.json()
    assert r.status_code == 201
    assert j["status"] == "rejected" and j["rejected_by"] == "model_b"
    assert j["rejection_reason"] == "tidak rusak"
    assert j["p_rusak_mean"] == pytest.approx(0.3)


def test_ml_failure_returns_500_and_cleans_files(client, takmir, mosque_id, fake_clf):
    fake_clf.fail = True
    r = post(client, takmir, mosque_id, campaign_files(3))
    assert r.status_code == 500
    assert err(r) == "ML_INFERENCE_FAILED"
    assert saved_files() == []
    assert client.get("/api/v1/campaigns/mine/all", headers=takmir).json() == []


# ------------------------------------------------------- kelengkapan & file
@pytest.mark.parametrize("n", [0, 2, 6])
def test_damage_photo_count_invalid(client, takmir, mosque_id, fake_clf, n):
    r = post(client, takmir, mosque_id, campaign_files(n))
    assert r.status_code == 422
    assert err(r) == "DAMAGE_PHOTO_COUNT_INVALID"
    assert fake_clf.calls == {"a": 0, "b": 0}
    assert saved_files() == []


def test_context_photo_required(client, takmir, mosque_id):
    r = post(client, takmir, mosque_id, campaign_files(3, context=False))
    assert r.status_code == 422
    assert err(r) == "CONTEXT_PHOTO_REQUIRED"


def test_empty_file_input_counts_as_missing(client, takmir, mosque_id):
    files = [("context_photo", ("", b"", "application/octet-stream"))] + campaign_files(3, context=False)
    r = post(client, takmir, mosque_id, files)
    assert r.status_code == 422 and err(r) == "CONTEXT_PHOTO_REQUIRED"


def test_unsupported_type_415(client, takmir, mosque_id):
    r = post(client, takmir, mosque_id, campaign_files(3, context_bytes=make_image("GIF")))
    assert r.status_code == 415 and err(r) == "PHOTO_UNSUPPORTED_TYPE"


def test_png_accepted(client, takmir, mosque_id):
    r = post(client, takmir, mosque_id, campaign_files(3, damage_bytes=make_image("PNG")))
    assert r.status_code == 201
    assert any(p["url"].endswith(".png") for p in r.json()["photos"])


def test_not_an_image_422(client, takmir, mosque_id):
    r = post(client, takmir, mosque_id, campaign_files(3, damage_bytes=b"bukan gambar"))
    assert r.status_code == 422 and err(r) == "PHOTO_INVALID"


def test_truncated_image_422(client, takmir, mosque_id):
    data = make_image(size=(400, 300))
    r = post(client, takmir, mosque_id, campaign_files(3, damage_bytes=data[: len(data) // 2]))
    assert r.status_code == 422 and err(r) == "PHOTO_INVALID"


def test_too_large_413(client, takmir, mosque_id):
    big = make_image() + b"\0" * (10 * 1024 * 1024)
    r = post(client, takmir, mosque_id, campaign_files(3, context_bytes=big))
    assert r.status_code == 413 and err(r) == "PHOTO_TOO_LARGE"
    assert saved_files() == []


# ------------------------------------------------------------ field lainnya
def test_end_date_today_ok(client, takmir, mosque_id):
    r = post(client, takmir, mosque_id, campaign_files(3), end_date=today_wib().isoformat())
    assert r.status_code == 201
    assert r.json()["end_date"] == today_wib().isoformat()


def test_end_date_yesterday_422(client, takmir, mosque_id):
    r = post(client, takmir, mosque_id, campaign_files(3), end_date=(today_wib() - timedelta(days=1)).isoformat())
    assert r.status_code == 422 and err(r) == "END_DATE_INVALID"


def test_missing_field_validation_error(client, takmir, mosque_id):
    form = campaign_form(mosque_id)
    del form["end_date"]
    r = client.post("/api/v1/campaigns", data=form, files=campaign_files(3), headers=takmir)
    assert r.status_code == 422
    body = r.json()["error"]
    assert body["code"] == "VALIDATION_ERROR"
    assert any(f["field"] == "end_date" for f in body["fields"])


def test_other_takmirs_mosque_404(client, takmir, other_takmir):
    foreign = create_mosque(client, other_takmir)
    r = post(client, takmir, foreign, campaign_files(3))
    assert r.status_code == 404 and err(r) == "MOSQUE_NOT_FOUND"


def test_donatur_cannot_create_403(client, donatur, mosque_id):
    r = post(client, donatur, mosque_id, campaign_files(3))
    assert r.status_code == 403 and err(r) == "TAKMIR_ONLY"


def test_unauthenticated_401(client, mosque_id):
    r = client.post("/api/v1/campaigns", data=campaign_form(mosque_id), files=campaign_files(3))
    assert r.status_code == 401 and err(r) == "NOT_AUTHENTICATED"
    assert r.headers["www-authenticate"] == "Bearer"
