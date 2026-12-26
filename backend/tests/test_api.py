"""Auth, mosque, query kampanye (termasuk bug yang diperbaiki), dan donasi."""
from datetime import datetime, timedelta

from app.core.clock import today_wib
from app.core.database import SessionLocal
from app.modules.campaign.models import Proposal
from app.modules.transaction.hash_chain import block_payload, sha256_hex
from app.modules.transaction.models import TransactionLedger
import hashlib

from tests.conftest import UPLOAD_ROOT, campaign_files, campaign_form, create_mosque, make_image


def err(r):
    return r.json()["error"]["code"]


def new_campaign(client, headers, mosque_id, **form):
    """Ajukan kampanye di masjid BARU milik takmir yang sama.

    Satu masjid hanya boleh punya satu kampanye aktif, jadi tiap kampanye uji diberi
    masjid sendiri agar tes yang butuh beberapa kampanye tidak saling memblokir.
    mosque_id dipertahankan di signature hanya untuk keterbacaan pemanggil.
    """
    mosque_id = create_mosque(client, headers)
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


def test_list_include_ended(client, takmir, mosque_id, fake_clf):
    ended = new_campaign(client, takmir, mosque_id)
    client.patch(f"/api/v1/campaigns/{ended['proposal_id']}/end", headers=takmir)
    active = new_campaign(client, takmir, mosque_id)
    fake_clf.p_mosque = 0.1
    new_campaign(client, takmir, mosque_id)  # ditolak, tidak boleh ikut

    ids = lambda q: sorted(c["proposal_id"] for c in client.get(f"/api/v1/campaigns{q}").json())
    assert ids("") == [active["proposal_id"]]
    assert ids("?include_ended=true") == sorted([active["proposal_id"], ended["proposal_id"]])
    # kampanye selesai tetap menolak donasi
    r = client.post("/api/v1/transaction/donate", json=donation(ended["proposal_id"]))
    assert r.status_code == 409 and err(r) == "CAMPAIGN_NOT_ACTIVE"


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


# ------------------------------------------------------------ ledger verify
def tamper(ledger_id, **changes):
    """Ubah baris ledger langsung di DB, seolah-olah oleh pihak yang punya akses database."""
    db = SessionLocal()
    row = db.get(TransactionLedger, ledger_id)
    for k, v in changes.items():
        setattr(row, k, v(row) if callable(v) else v)
    db.commit()
    db.close()


def verify(client, pid):
    r = client.get(f"/api/v1/campaigns/{pid}/ledger/verify")
    assert r.status_code == 200, r.text
    return r.json()


def statuses(result):
    return {b["ledger_id"]: b["status"] for b in result["blocks"]}


def test_ledger_hash_recomputable_and_valid(client, takmir, mosque_id):
    c = new_campaign(client, takmir, mosque_id)
    other = new_campaign(client, takmir, mosque_id)
    client.post("/api/v1/transaction/donate", json=donation(c["proposal_id"]))
    client.post("/api/v1/transaction/donate", json=donation(other["proposal_id"]))
    client.post("/api/v1/transaction/donate", json=donation(c["proposal_id"], amount=20_000))

    res = verify(client, c["proposal_id"])
    assert res["is_valid"] and res["total_blocks"] == 2 and res["verified_blocks"] == 2
    assert statuses(res) == {1: "VALID", 3: "VALID"}

    # Hash dapat dihitung ulang dari data publik saja (seperti yang dilakukan auditor)
    row = client.get(f"/api/v1/campaigns/{c['proposal_id']}/ledger").json()[1]
    db = SessionLocal()
    stored = db.get(TransactionLedger, row["ledger_id"])
    payload = block_payload(
        index=row["ledger_id"], timestamp=stored.timestamp, proposal_id=row["proposal_id"],
        transaction_type=row["transaction_type"], amount=row["amount"],
        donor_name=row["donor_name"], payment_method=row["payment_method"], message=row["donor_message"],
        receipt_hash=row["receipt_hash"], previous_hash=row["previous_hash"],
    )
    db.close()
    assert row["hash_version"] == 3 and sha256_hex(payload) == row["current_hash"]
    assert res["blocks"][1]["payload"] == payload


def test_name_payment_and_message_are_hashed(client, takmir, mosque_id):
    pid = new_campaign(client, takmir, mosque_id)["proposal_id"]
    for _ in range(3):
        client.post("/api/v1/transaction/donate", json=donation(pid, donor_message="Semoga berkah"))

    tamper(2, donor_name="Nama Palsu")
    assert statuses(verify(client, pid)) == {1: "VALID", 2: "HASH_MISMATCH", 3: "VALID"}
    tamper(2, donor_name="Budi")
    tamper(3, donor_message="Uraian palsu")
    assert statuses(verify(client, pid)) == {1: "VALID", 2: "VALID", 3: "HASH_MISMATCH"}
    tamper(3, donor_message="Semoga berkah")
    tamper(1, payment_method="Transfer")
    assert statuses(verify(client, pid)) == {1: "HASH_MISMATCH", 2: "VALID", 3: "VALID"}


def test_pipe_in_text_cannot_shift_fields():
    common = dict(index=1, timestamp=datetime(2026, 12, 19, 8, 0), proposal_id=1, transaction_type="DONATION",
                  amount=10_000, receipt_hash="NO_RECEIPT", previous_hash="0" * 64)
    a = block_payload(donor_name="Budi|Ahmad", message="Semoga", **common)
    b = block_payload(donor_name="Budi", message="Ahmad|Semoga", **common)
    assert a != b


def test_version_2_blocks_still_verify(client, takmir, mosque_id):
    pid = new_campaign(client, takmir, mosque_id)["proposal_id"]
    ledger_id = client.post("/api/v1/transaction/donate", json=donation(pid)).json()["ledger_id"]

    def as_v2(row):
        row.hash_version = 2
        return rehash_row(row)
    tamper(ledger_id, current_hash=as_v2)
    res = verify(client, pid)
    assert res["is_valid"] and res["blocks"][0]["payload"].startswith("v2|")


def test_ledger_verify_detects_tampering(client, takmir, mosque_id):
    c = new_campaign(client, takmir, mosque_id)
    for _ in range(3):
        client.post("/api/v1/transaction/donate", json=donation(c["proposal_id"]))
    pid = c["proposal_id"]

    # 1) Nominal diubah tanpa menghitung ulang hash
    tamper(2, amount=5_000_000)
    res = verify(client, pid)
    assert not res["is_valid"] and statuses(res) == {1: "VALID", 2: "HASH_MISMATCH", 3: "VALID"}

    # 2) Nominal diubah DAN hash dihitung ulang: ketahuan dari blok sesudahnya
    def rehash(row):
        return sha256_hex(block_payload(
            version=row.hash_version,
            index=row.ledger_id, timestamp=row.timestamp, proposal_id=row.proposal_id,
            transaction_type=row.transaction_type, amount=row.amount,
            donor_name=row.donor_name, payment_method=row.payment_method, message=row.donor_message,
            receipt_hash=row.receipt_hash, previous_hash=row.previous_hash,
        ))
    tamper(2, current_hash=rehash)
    res = verify(client, pid)
    assert statuses(res)[2] == "NEXT_LINK_BROKEN" and statuses(res)[3] == "PREV_LINK_BROKEN"

    # 3) Blok dihapus: blok sesudahnya kehilangan pendahulu
    db = SessionLocal()
    db.delete(db.get(TransactionLedger, 2))
    db.commit()
    db.close()
    res = verify(client, pid)
    # kedua sisi celah ditandai: #1 tidak lagi ditunjuk, #3 menunjuk hash yang hilang
    assert statuses(res) == {1: "NEXT_LINK_BROKEN", 3: "PREV_LINK_BROKEN"}


def test_ledger_verify_legacy_block_and_404(client, takmir, mosque_id, fake_clf):
    c = new_campaign(client, takmir, mosque_id)
    client.post("/api/v1/transaction/donate", json=donation(c["proposal_id"]))
    client.post("/api/v1/transaction/donate", json=donation(c["proposal_id"]))
    tamper(1, hash_version=None)  # blok yang dibuat sebelum versi hash baru
    res = verify(client, c["proposal_id"])
    assert res["is_valid"] and res["legacy_blocks"] == 1 and statuses(res) == {1: "LEGACY", 2: "VALID"}
    assert res["blocks"][0]["payload"] is None

    fake_clf.p_mosque = 0.1
    rejected = new_campaign(client, takmir, mosque_id)
    for pid in (rejected["proposal_id"], 9999):
        r = client.get(f"/api/v1/campaigns/{pid}/ledger/verify")
        assert r.status_code == 404 and err(r) == "CAMPAIGN_NOT_FOUND"


# ------------------------------------------------------------- withdrawal
def withdraw(client, headers, pid, amount=20_000, receipt=True, description="Beli 10 sak semen", data_bytes=None):
    files = {"receipt": ("nota.jpg", data_bytes or make_image(), "image/jpeg")} if receipt else None
    return client.post(
        f"/api/v1/campaigns/{pid}/expenses",
        data={"description": description, "amount": str(amount)},
        files=files,
        headers=headers,
    )


def test_withdrawal_locks_receipt_into_chain(client, takmir, mosque_id):
    c = new_campaign(client, takmir, mosque_id)
    pid = c["proposal_id"]
    client.post("/api/v1/transaction/donate", json=donation(pid, amount=50_000))
    nota = make_image(size=(80, 60))

    r = withdraw(client, takmir, pid, amount=20_000, data_bytes=nota)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["transaction_type"] == "EXPENSE" and body["amount"] == 20_000
    assert body["receipt_hash"] == hashlib.sha256(nota).hexdigest()  # r_N = SHA-256 file nota
    assert body["receipt_photo_url"].startswith("/uploads/receipts/")

    rows = client.get(f"/api/v1/campaigns/{pid}/ledger").json()
    assert [x["transaction_type"] for x in rows] == ["DONATION", "EXPENSE"]
    assert rows[1]["donor_message"] == "Beli 10 sak semen"
    res = verify(client, pid)
    assert res["is_valid"] and statuses(res) == {1: "VALID", 2: "VALID"}

    # saldo tinggal 30.000
    r = withdraw(client, takmir, pid, amount=30_001)
    assert r.status_code == 400 and err(r) == "INSUFFICIENT_BALANCE"
    assert withdraw(client, takmir, pid, amount=30_000).status_code == 201


def test_withdrawal_validation(client, takmir, other_takmir, donatur, mosque_id, fake_clf):
    c = new_campaign(client, takmir, mosque_id)
    pid = c["proposal_id"]
    client.post("/api/v1/transaction/donate", json=donation(pid, amount=100_000))
    receipt_files = lambda: len(list((UPLOAD_ROOT / "receipts").glob("*")))  # noqa: E731
    before = receipt_files()

    r = withdraw(client, takmir, pid, receipt=False)
    assert r.status_code == 422 and err(r) == "RECEIPT_REQUIRED"
    r = withdraw(client, takmir, pid, data_bytes=b"bukan gambar")
    assert r.status_code == 422 and err(r) == "PHOTO_INVALID"
    r = withdraw(client, takmir, pid, amount=5_000)
    assert r.status_code == 400 and err(r) == "WITHDRAWAL_BELOW_MINIMUM"
    assert withdraw(client, other_takmir, pid).status_code == 404  # bukan pemilik
    assert withdraw(client, donatur, pid).status_code == 403
    assert withdraw(client, {}, pid).status_code == 401

    fake_clf.p_mosque = 0.1
    rejected = new_campaign(client, takmir, mosque_id)
    r = withdraw(client, takmir, rejected["proposal_id"])
    assert r.status_code == 409 and err(r) == "CAMPAIGN_NOT_ELIGIBLE"
    assert receipt_files() == before  # pencairan yang ditolak tidak meninggalkan file nota


def test_verify_detects_receipt_tampering(client, takmir, mosque_id):
    c = new_campaign(client, takmir, mosque_id)
    pid = c["proposal_id"]
    client.post("/api/v1/transaction/donate", json=donation(pid, amount=100_000))
    e1 = withdraw(client, takmir, pid).json()
    e2 = withdraw(client, takmir, pid).json()
    client.post("/api/v1/transaction/donate", json=donation(pid))

    # file nota diganti foto lain
    path1 = UPLOAD_ROOT / e1["receipt_photo_url"].removeprefix("/uploads/")
    path1.write_bytes(make_image(size=(10, 10)))
    # file nota dihapus
    (UPLOAD_ROOT / e2["receipt_photo_url"].removeprefix("/uploads/")).unlink()
    res = verify(client, pid)
    assert not res["is_valid"]
    assert statuses(res) == {1: "VALID", 2: "RECEIPT_MISMATCH", 3: "RECEIPT_MISSING", 4: "VALID"}

    # receipt_hash di DB disesuaikan dengan file palsu: hash blok tidak lagi cocok
    tamper(2, receipt_hash=hashlib.sha256(path1.read_bytes()).hexdigest())
    assert statuses(verify(client, pid))[2] == "HASH_MISMATCH"


# ------------------------------------------------- rantai per kampanye + red flag
def rehash_row(row):
    return sha256_hex(block_payload(
        version=row.hash_version,
        index=row.ledger_id, timestamp=row.timestamp, proposal_id=row.proposal_id,
        transaction_type=row.transaction_type, amount=row.amount,
        donor_name=row.donor_name, payment_method=row.payment_method, message=row.donor_message,
        receipt_hash=row.receipt_hash, previous_hash=row.previous_hash,
    ))


def test_chain_is_per_campaign(client, takmir, mosque_id):
    a = new_campaign(client, takmir, mosque_id)["proposal_id"]
    b = new_campaign(client, takmir, mosque_id)["proposal_id"]
    r1 = client.post("/api/v1/transaction/donate", json=donation(a)).json()
    r2 = client.post("/api/v1/transaction/donate", json=donation(b)).json()
    r3 = client.post("/api/v1/transaction/donate", json=donation(a)).json()
    assert r1["previous_hash"] == "0" * 64
    assert r2["previous_hash"] == "0" * 64  # blok pertama kampanye B menunjuk genesis
    assert r3["previous_hash"] == r1["current_hash"]  # melompati blok kampanye B
    blocks = verify(client, a)["blocks"]
    assert blocks[1]["previous_block_id"] == 1 and blocks[0]["next_block_id"] == 3


def test_tampering_flags_only_that_campaign(client, takmir, mosque_id):
    a = new_campaign(client, takmir, mosque_id)["proposal_id"]
    b = new_campaign(client, takmir, mosque_id)["proposal_id"]
    for pid in (a, b, a, b, a):  # blok 1,3,5 = A; 2,4 = B (berselang-seling)
        client.post("/api/v1/transaction/donate", json=donation(pid, amount=20_000))

    # nominal blok tengah kampanye A diubah lalu hash-nya dihitung ulang
    tamper(3, amount=9_000_000)
    tamper(3, current_hash=rehash_row)
    res_a, res_b = verify(client, a), verify(client, b)
    assert not res_a["is_valid"] and statuses(res_a) == {1: "VALID", 3: "NEXT_LINK_BROKEN", 5: "PREV_LINK_BROKEN"}
    assert res_b["is_valid"] and statuses(res_b) == {2: "VALID", 4: "VALID"}  # B tidak ikut tertuduh

    # red flag ikut di daftar dan detail kampanye
    flags = {c["proposal_id"]: c["ledger_integrity"] for c in client.get("/api/v1/campaigns").json()}
    assert flags[a]["is_valid"] is False and flags[a]["broken_blocks"] == 2 and flags[a]["first_broken_block"] == 3
    assert flags[b]["is_valid"] is True and flags[b]["total_blocks"] == 2
    assert client.get(f"/api/v1/campaigns/{a}").json()["ledger_integrity"]["is_valid"] is False
    assert client.get(f"/api/v1/campaigns/mine/{a}", headers=takmir).json()["ledger_integrity"]["is_valid"] is False

    # donasi tetap diterima walau kampanye red flag (donatur hanya diperingatkan)
    assert client.post("/api/v1/transaction/donate", json=donation(a)).status_code == 201


def test_rejected_campaign_has_no_integrity(client, takmir, mosque_id, fake_clf):
    fake_clf.p_mosque = 0.1
    c = new_campaign(client, takmir, mosque_id)
    assert c["ledger_integrity"] is None
    mine = client.get(f"/api/v1/campaigns/mine/{c['proposal_id']}", headers=takmir).json()
    assert mine["ledger_integrity"] is None


def test_one_active_campaign_per_mosque(client, takmir, mosque_id, fake_clf):
    def submit():
        return client.post("/api/v1/campaigns", data=campaign_form(mosque_id), files=campaign_files(3), headers=takmir)

    assert submit().status_code == 201
    r = submit()  # masih ada kampanye aktif di masjid yang sama
    assert r.status_code == 409 and err(r) == "ACTIVE_CAMPAIGN_EXISTS"

    # setelah kampanye diakhiri, masjid boleh mengajukan lagi
    active = client.get("/api/v1/campaigns/mine", headers=takmir).json()[0]
    assert client.patch(f"/api/v1/campaigns/{active['proposal_id']}/end", headers=takmir).status_code == 200
    assert submit().status_code == 201


def test_concurrent_transactions_cannot_fork_chain(client, takmir, mosque_id, monkeypatch):
    """Dua transaksi yang membaca blok terakhir yang sama: yang kalah ditolak 409, rantai tetap utuh."""
    from app.modules.transaction.repository import LedgerRepository

    pid = new_campaign(client, takmir, mosque_id)["proposal_id"]
    for _ in range(2):
        client.post("/api/v1/transaction/donate", json=donation(pid))

    # Tiru transaksi yang membaca nomor blok terakhir SEBELUM blok #2 tersimpan
    real_last = LedgerRepository.last
    monkeypatch.setattr(LedgerRepository, "last", lambda self: self.db.get(TransactionLedger, real_last(self).ledger_id - 1))
    r = client.post("/api/v1/transaction/donate", json=donation(pid))
    assert r.status_code == 409 and err(r) == "LEDGER_CONFLICT"
    monkeypatch.undo()

    res = verify(client, pid)
    assert res["is_valid"] and res["total_blocks"] == 2
    db = SessionLocal()
    assert db.get(Proposal, pid).collected_amount == 2 * 50_000  # donasi yang ditolak tidak dihitung
    db.close()
    assert client.post("/api/v1/transaction/donate", json=donation(pid)).status_code == 201
