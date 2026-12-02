from datetime import date, timedelta, datetime, timezone
import hashlib
from typing import List
 
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session, joinedload
 
import models
import schemas
from database import engine, get_db
from security import create_access_token, get_current_user, hash_file_bytes, hash_password, require_takmir, verify_password

from typing import List
from fastapi import File, Form, UploadFile
 
import ml_service
import photo_service
from models import ProposalStatus

models.Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="PeduliMasjid API",
    description="Backend API untuk Verifikasi CNN dan Cryptographic Hash Chain",
    version="1.0.0"
)

ml_service.warmup()

# Konfigurasi CORS agar frontend Next.js dapat berkomunikasi
origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Status Publik
PUBLIC_STATUSES = [models.ProposalStatus.ACTIVE, models.ProposalStatus.FUNDED]

# Campaign
@app.get("/api/v1/campaigns", tags=["Campaign"], response_model=List[schemas.ProposalResponse])
def get_all_active_campaigns(skip: int = 0, limit: int = 20, db: Session = Depends(get_db)):
    """Mengambil daftar kampanye aktif publik"""
    today = date.today()

    expired_campaigns = (
        db.query(models.Proposal)
        .filter (
            models.Proposal.status == models.ProposalStatus.ACTIVE,
            models.Proposal.end_date < today
        ). all()
    )
    if expired_campaigns:
        for campaign in expired_campaigns:
            campaign.status = models.ProposalStatus.FUNDED
        db.commit()
    campaigns = (
        db.query(models.Proposal)
        .options(
            joinedload(models.Proposal.mosque).joinedload(models.Mosque.takmir)  # Load mosque + takmir
        )
        .filter(
            models.Proposal.status == models.ProposalStatus.ACTIVE,
            models.Proposal.end_date >= today
        )
        .offset(skip)
        .limit(limit)
        .all()
    )
    return campaigns

@app.get("/api/v1/campaigns/mine", tags=["Campaign"], response_model=List[schemas.ProposalResponse])
def get_my_campaings(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Semua campaign milik takmir yang login (semua status)"""
    mosque = (
        db.query(models.Mosque)
        .filter(
            models.Mosque.takmir_id == current_user.user_id,
            models.Proposal.status == models.ProposalStatus.ACTIVE
        )
        .first()
    )
    if not mosque:
        return []

    return (
        db.query(models.Proposal)
        .filter(
            models.Proposal.mosque_id == mosque.mosque_id,
            models.Proposal.status == models.ProposalStatus.ACTIVE
        )
        .all()
    )

@app.get("/api/v1/campaigns/mine/all", tags=["Campaign"], response_model=List[schemas.ProposalResponse])
def get_all_my_campaigns(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Semua campaign milik takmir yang login (semua status)"""
    mosque = (
        db.query(models.Mosque)
        .filter(
            models.Mosque.takmir_id == current_user.user_id,
        )
        .first()
    )
    if not mosque:
        return []

    return (
        db.query(models.Proposal)
        .filter(models.Proposal.mosque_id == mosque.mosque_id)
        .all()
    )

@app.get("/api/v1/campaigns/mine/{campaigns_id}", tags=["Campaign"], response_model = schemas.ProposalResponse)
def get_my_campaign(campaign_id: int, current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Detail satu campaign milik takmir (semua status)"""
    campaign = (
        db.query(models.Proposal)
        .join(models.Mosque, models.Proposal.mosque_id == models.Mosque.mosque_id)
        .filter(
            models.Proposal.proposal_id == campaign_id,
            models.Mosque.takmir_id == current_user.user_id,
        )
        .first()
    )
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign tidak ditemukan")
    return campaign

@app.get("/api/v1/campaigns/{campaign_id}", tags=["Campaign"], response_model=schemas.ProposalResponse)
def get_campaign_by_id(campaign_id: int, db: Session = Depends(get_db)):
    """Detail kampanye publik beserta data Masjid & Takmir pengelola"""
    campaign = (
        db.query(models.Proposal)
        .options(
            joinedload(models.Proposal.mosque).joinedload(models.Mosque.takmir) # Eager load Masjid & Takmir
        )
        .filter(models.Proposal.proposal_id == campaign_id)
        .first()
    )
    
    if not campaign:
        raise HTTPException(status_code=404, detail="Kampanye tidak ditemukan")
        
    return campaign

@app.post("/api/v1/campaigns", tags=["Campaign"], response_model=schemas.ProposalResponse, status_code=201,)
def create_campaign(title: str = Form(...), description: str = Form(...), target_amount: int = Form(..., gt=0), mosque_id: int = Form(...), photos: List[UploadFile] = File(...), current_user: models.User = Depends(require_takmir), db: Session = Depends(get_db),):
    """Takmir mengajukan campaign dengan 3-5 foto close-up kerusakan.
    Status ditetapkan otomatis oleh model (tanpa admin)."""
    # 1. masjid harus milik takmir yang login
    mosque = (
        db.query(models.Mosque)
        .filter(
            models.Mosque.mosque_id == mosque_id,
            models.Mosque.takmir_id == current_user.user_id,
        )
        .first()
    )
    if not mosque:
        raise HTTPException(status_code=404, detail="Masjid tidak ditemukan")
 
    # 2. validasi + simpan foto (400 kalau tidak valid)
    paths = photo_service.simpan_foto(photos)
 
    # 3. jalankan model; kalau gagal, hapus foto agar tidak menumpuk
    try:
        hasil = ml_service.analisis(paths)
    except Exception:
        photo_service.hapus_foto(paths)
        raise HTTPException(
            status_code=422,
            detail="Foto tidak dapat diproses. Pastikan file adalah foto yang valid.",
        )
 
    aktif = hasil["status"] == "AKTIF"
 
    # 4. simpan proposal + foto + jejak audit model
    proposal = models.Proposal(
        mosque_id=mosque_id,
        title=title,
        description=description,
        target_amount=target_amount,
        collected_amount=0,
        p_rusak_mean=hasil["p_rusak"],
        threshold=hasil["threshold"],
        model_version=hasil["model_version"],
        rejection_reason=None if aktif else hasil["alasan"],
        status=ProposalStatus.ACTIVE if aktif else ProposalStatus.REJECTED,
    )
    for path, p in zip(paths, hasil["per_foto"]):
        proposal.photos.append(models.ProposalPhoto(url=path, p_rusak=p))
 
    db.add(proposal)
    db.commit()
    db.refresh(proposal)
    return proposal   # kalau REJECTED, frontend menampilkan rejection_reason

@app.patch("/api/v1/campaigns/{campaign_id}/end", tags=["Campaign"], response_model=schemas.ProposalResponse)
def end_campaign(proposal_id: int, current_user: models.User = Depends(require_takmir), db: Session = Depends(get_db)):
    """Takmir Mengakhiri Kampanye Manual"""
    proposal = (
        db.query(models.Proposal)
        .join(models.Mosque)
        .filter(
            models.Proposal.proposal_id == proposal_id,
            models.Mosque.takmir_id == current_user.user_id
        )
        .first()
    )

    if not proposal:
        raise HTTPException(status_code = 404, detail = "Kampanye tidak ditemukan")
    
    if proposal.status != models.ProposalStatus.ACTIVE:
        raise HTTPException(status_code = 400, detail = "Kampanye tidak sedang aktif")
    
    proposal.status = models.ProposalStatus.FUNDED
    db.commit()
    db.refresh(proposal)
    return proposal

# Mosque
@app.post("/api/v1/mosques", tags=["Mosque"], response_model=schemas.MosqueResponse, status_code=201,)
def register_mosque(data: schemas.MosqueCreate, current_user: models.User = Depends(require_takmir), db: Session = Depends(get_db)):
    """Takmir mendaftarkan masjidnya"""
    mosque = models.Mosque(
        **data.model_dump(),
        takmir_id=current_user.user_id,  # dari token, bukan dari client
    )
    db.add(mosque)
    db.commit()
    db.refresh(mosque)
    return mosque

@app.get("/api/v1/mosques/me", tags=["Mosque"], response_model=List[schemas.MosqueResponse],)
def get_my_mosques(current_user: models.User = Depends(require_takmir), db: Session = Depends(get_db)):
    """Daftar masjid milik takmir yang login"""
    return (
        db.query(models.Mosque)
        .filter(models.Mosque.takmir_id == current_user.user_id)
        .all()
    )

# Transaction Ledger
@app.get("/api/v1/transactions/ledger", tags=["Transaction"], response_model=List[schemas.LedgerResponse])
def get_my_transaction_ledger(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Daftar transaksi donatur yang terhubung dengan proposal masjid takmir yang login"""
    mosque = db.query(models.Mosque).filter(models.Mosque.takmir_id == current_user.user_id).first()
    if not mosque:
        return []

    ledger_entries = (
        db.query(models.TransactionLedger)
        .join(models.Proposal)
        .filter(models.Proposal.mosque_id == mosque.mosque_id)
        .all()
    )
    return ledger_entries

@app.post("/api/v1/transaction/donate", tags=["Transaction"], response_model=schemas.LedgerResponse, status_code= 201)
def create_donation(data: schemas.DonationCreate, db: Session = Depends(get_db)):
    proposal = db.query(models.Proposal).filter(models.Proposal.proposal_id == data.proposal_id).first()
    if not proposal:
        raise HTTPException(status_code=404, detail="Kampanye tidak ditemukan")
    if proposal.status != models.ProposalStatus.ACTIVE:
        raise HTTPException(status_code=400, detail="Kampanye sudah tidak aktif")
    if data.amount < 10000:
        raise HTTPException(status_code=400, detail="Minimal donasi Rp 10.000")
    
    last_tx = (
        db.query(models.TransactionLedger)
        .order_by(models.TransactionLedger.ledger_id.desc())
        .first()
    )
    prev_hash = last_tx.current_hash if last_tx else "0" * 64
    next_index = (last_tx.ledger_id + 1) if last_tx else 1
    now_iso = datetime.now(timezone.utc).isoformat()

    final_donor_name = "Hamba Allah" if data.is_anonymous else data.donor_name

    raw_payload = f"{next_index} | {now_iso} | DONATION | {data.amount} | NO_RECEIPT | {prev_hash}"
    current_hash = hashlib.sha256(raw_payload.encode("utf-8")).hexdigest()

    new_ledger = models.TransactionLedger(
        proposal_id=data.proposal_id,
        user_id=None, 
        donor_name=final_donor_name,
        donor_contact=data.donor_contact,
        payment_method=data.payment_method,
        transaction_type="DONATION",
        amount=data.amount,
        donor_message=data.donor_message,
        receipt_hash="NO_RECEIPT",
        previous_hash=prev_hash,
        current_hash=current_hash,
    )
    db.add(new_ledger)

    proposal.collected_amount = (proposal.collected_amount or 0.0) + data.amount
    if proposal.collected_amount >= proposal.target_amount:
        proposal.status = models.ProposalStatus.FUNDED

    db.commit()
    db.refresh(new_ledger)
    return new_ledger

# Auth
@app.post("/api/v1/auth/register", tags = ["Auth"], response_model = schemas.UserResponse, status_code = 201)
def register_user(data: schemas.UserCreate, db: Session = Depends(get_db)):
    """Daftar akun khusus takmir"""
    email = data.email.lower()
    existing_email = db.query(models.User).filter(models.User.email == email).first()
    if existing_email:
        raise HTTPException(status_code = 409, detail = "Email telah terdaftar")
    
    user = models.User(
        full_name = data.full_name,
        email = email,
        password_hash = hash_password(data.password),
        role = "takmir",
        phone_number = data.phone_number
    )

    db.add(user)
    db.commit()
    db.refresh(user)
    return user

@app.post("/api/v1/auth/login", tags = ["Auth"], response_model = schemas.Token)
def login_user(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """Login takmir"""
    user = (
        db.query(models.User)
        .filter(models.User.email == form.username.lower())
        .first()
    )
    if not user or not verify_password(form.password, str(user.password_hash)):
        raise HTTPException(
            status_code = 401,
            detail = "Email atau password salah",
            headers = {"WWW-Authenticate" : "Bearer"}
        )
    
    token = create_access_token(int(user.user_id))
    return {
        "access_token" : token,
        "token_type" : "bearer"
    }

@app.get("/api/v1/auth/me", tags=["Auth"], response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(get_current_user)):
    """Detail user yang sedang login"""
    return current_user