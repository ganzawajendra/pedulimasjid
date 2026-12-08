"""Auth, mosque, query kampanye (termasuk bug yang diperbaiki), dan donasi."""
from datetime import timedelta

from app.core.clock import today_wib
from app.core.database import SessionLocal
from app.modules.campaign.models import Proposal
from tests.conftest import campaign_files, campaign_form


def err(r):
    return r.json()["error"]["code"]


def new_campaign(client, headers, mosque_id, **form):
    r = client.post("/api/v1/campaigns", data=campaign_form(mosque_id, **form), files=campaign_files(3), headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


# --------------------------------------------------------------------- auth
def test_register_duplicate_email_409(client):
    body = {"full_name": "A", "email": "a@test.id", "password": "x"}
    assert client.post("/api/v1/auth/register", json=body).status_code == 201
    r = client.post("/api/v1/auth/register", json={**body, "email": "A@test.id"})
    assert r.status_code == 409 and err(r) == "EMAIL_ALREADY_REGISTERED"


def test_login_wrong_password_401(client, takmir):
    r = client.post("/api/v1/auth/login", data={"username": "takmir@test.id", "password": "salah"})
    assert r.status_code == 401 and err(r) == "INVALID_CREDENTIALS"


def test_invalid_token_401(client):
    r = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer palsu"})
    assert r.status_code == 401 and err(r) == "INVALID_TOKEN"


def test_me(client, takmir):
    r = client.get("/api/v1/auth/me", headers=takmir)
    assert r.status_code == 200 and r.json()["role"] == "takmir"


def test_register_invalid_body_422(client):
    r = client.post("/api/v1/auth/register", json={"full_name": "A", "email": "bukan-email", "password": "x"})
    assert r.status_code == 422 and err(r) == "VALIDATION_ERROR"


def test_unknown_route_404_format(client):
    r = client.get("/api/v1/tidak-ada")
    assert r.status_code == 404 and err(r) == "NOT_FOUND"


# ----------------------------------------------------------------- campaign
def test_mine_lists_only_active_and_all_lists_everything(client, takmir, mosque_id, fake_clf):
    active = new_campaign(client, takmir, mosque_id)
    fake_clf.p_mosque = 0.1
    rejected = new_campaign(client, takmir, mosque_id)

    mine = client.get("/api/v1/campaigns/mine", headers=takmir)
    assert mine.status_code == 200
    assert [c["proposal_id"] for c in mine.json()] == [active["proposal_id"]]

    all_ = client.get("/api/v1/campaigns/mine/all", headers=takmir).json()
    assert {c["proposal_id"] for c in all_} == {active["proposal_id"], rejected["proposal_id"]}


def test_mine_detail_and_ownership(client, takmir, other_takmir, mosque_id, fake_clf):
    fake_clf.p_mosque = 0.1
    c = new_campaign(client, takmir, mosque_id)
    r = client.get(f"/api/v1/campaigns/mine/{c['proposal_id']}", headers=takmir)
    assert r.status_code == 200 and r.json()["rejected_by"] == "model_a"
    r = client.get(f"/api/v1/campaigns/mine/{c['proposal_id']}", headers=other_takmir)
    assert r.status_code == 404 and err(r) == "CAMPAIGN_NOT_FOUND"


def test_public_endpoints_hide_rejected(client, takmir, mosque_id, fake_clf):
    active = new_campaign(client, takmir, mosque_id)
    fake_clf.p_mosque = 0.1
    rejected = new_campaign(client, takmir, mosque_id)

    listed = client.get("/api/v1/campaigns").json()
    assert [c["proposal_id"] for c in listed] == [active["proposal_id"]]
    assert client.get(f"/api/v1/campaigns/{active['proposal_id']}").status_code == 200
    r = client.get(f"/api/v1/campaigns/{rejected['proposal_id']}")
    assert r.status_code == 404 and err(r) == "CAMPAIGN_NOT_FOUND"


def test_expired_campaign_closed(client, takmir, mosque_id):
    c = new_campaign(client, takmir, mosque_id)
    db = SessionLocal()
    db.get(Proposal, c["proposal_id"]).end_date = today_wib() - timedelta(days=1)
    db.commit()
    db.close()
    assert client.get("/api/v1/campaigns").json() == []
    assert client.get(f"/api/v1/campaigns/mine/{c['proposal_id']}", headers=takmir).json()["status"] == "funded"


def test_end_campaign(client, takmir, other_takmir, mosque_id):
    c = new_campaign(client, takmir, mosque_id)
    url = f"/api/v1/campaigns/{c['proposal_id']}/end"
    assert client.patch(url, headers=other_takmir).status_code == 404
    r = client.patch(url, headers=takmir)
    assert r.status_code == 200 and r.json()["status"] == "funded"
    r = client.patch(url, headers=takmir)
    assert r.status_code == 400 and err(r) == "CAMPAIGN_NOT_ACTIVE"


def test_mine_requires_takmir(client, donatur):
    r = client.get("/api/v1/campaigns/mine", headers=donatur)
    assert r.status_code == 403


# ----------------------------------------------------------------- donation
def donation(pid, amount=50_000, **over):
    return {"proposal_id": pid, "amount": amount, "donor_name": "Budi", "payment_method": "QRIS", **over}


def test_donation_flow_and_hash_chain(client, takmir, mosque_id):
    c = new_campaign(client, takmir, mosque_id, target_amount="100000")
    r1 = client.post("/api/v1/transaction/donate", json=donation(c["proposal_id"], is_anonymous=True))
    assert r1.status_code == 201
    assert r1.json()["donor_name"] == "Hamba Allah"
    assert r1.json()["previous_hash"] == "0" * 64
    r2 = client.post("/api/v1/transaction/donate", json=donation(c["proposal_id"]))
    assert r2.json()["previous_hash"] == r1.json()["current_hash"]
    # target tercapai -> funded, donasi berikutnya 409
    detail = client.get(f"/api/v1/campaigns/mine/{c['proposal_id']}", headers=takmir).json()
    assert detail["status"] == "funded" and detail["collected_amount"] == 100_000
    r3 = client.post("/api/v1/transaction/donate", json=donation(c["proposal_id"]))
    assert r3.status_code == 409 and err(r3) == "CAMPAIGN_NOT_ACTIVE"

    ledger = client.get("/api/v1/transactions/ledger", headers=takmir)
    assert ledger.status_code == 200 and len(ledger.json()) == 2


def test_donation_minimum_400(client, takmir, mosque_id):
    c = new_campaign(client, takmir, mosque_id)
    r = client.post("/api/v1/transaction/donate", json=donation(c["proposal_id"], amount=5_000))
    assert r.status_code == 400 and err(r) == "DONATION_BELOW_MINIMUM"


def test_donation_to_rejected_or_missing_404(client, takmir, mosque_id, fake_clf):
    fake_clf.p_mosque = 0.1
    c = new_campaign(client, takmir, mosque_id)
    assert client.post("/api/v1/transaction/donate", json=donation(c["proposal_id"])).status_code == 404
    assert client.post("/api/v1/transaction/donate", json=donation(9999)).status_code == 404


def test_public_campaign_ledger(client, takmir, mosque_id, fake_clf):
    c = new_campaign(client, takmir, mosque_id)
    other = new_campaign(client, takmir, mosque_id)
    client.post("/api/v1/transaction/donate", json=donation(c["proposal_id"], donor_contact="08123"))
    client.post("/api/v1/transaction/donate", json=donation(other["proposal_id"]))
    client.post("/api/v1/transaction/donate", json=donation(c["proposal_id"], amount=20_000, is_anonymous=True))

    r = client.get(f"/api/v1/campaigns/{c['proposal_id']}/ledger")  # tanpa login
    assert r.status_code == 200
    rows = r.json()
    assert [x["amount"] for x in rows] == [50_000, 20_000]  # hanya kampanye ini, urut lama -> baru
    assert rows[1]["donor_name"] == "Hamba Allah"
    assert all("donor_contact" not in x and "user_id" not in x for x in rows)  # data pribadi tidak bocor

    fake_clf.p_mosque = 0.1
    rejected = new_campaign(client, takmir, mosque_id)
    for pid in (rejected["proposal_id"], 9999):
        r = client.get(f"/api/v1/campaigns/{pid}/ledger")
        assert r.status_code == 404 and err(r) == "CAMPAIGN_NOT_FOUND"
