from fastapi import APIRouter, Depends
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.modules.auth.models import User
from app.modules.auth.repository import UserRepository
from app.modules.auth.schemas import Token, UserCreate, UserResponse
from app.modules.auth.service import AuthService

router = APIRouter(prefix="/auth", tags=["Auth"])


def get_auth_service(db: Session = Depends(get_db)) -> AuthService:
    return AuthService(UserRepository(db))


@router.post("/register", response_model=UserResponse, status_code=201)
def register_user(data: UserCreate, service: AuthService = Depends(get_auth_service)):
    """Daftar akun khusus takmir."""
    return UserResponse.model_validate(service.register_takmir(data))


@router.post("/login", response_model=Token)
def login_user(form: OAuth2PasswordRequestForm = Depends(), service: AuthService = Depends(get_auth_service)):
    """Login takmir (username = email)."""
    return Token(access_token=service.login(form.username, form.password), token_type="bearer")


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    """Detail user yang sedang login."""
    return UserResponse.model_validate(current_user)
