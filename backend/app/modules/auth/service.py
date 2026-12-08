from app.core.exceptions import ConflictError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.modules.auth.models import User, UserRole
from app.modules.auth.repository import UserRepository
from app.modules.auth.schemas import UserCreate


class AuthService:
    def __init__(self, users: UserRepository):
        self.users = users

    def register_takmir(self, data: UserCreate) -> User:
        """Registrasi publik khusus akun takmir."""
        email = data.email.lower()
        if self.users.get_by_email(email):
            raise ConflictError("Email telah terdaftar.", code="EMAIL_ALREADY_REGISTERED")
        user = User(
            full_name=data.full_name,
            email=email,
            password_hash=hash_password(data.password),
            role=UserRole.TAKMIR.value,
            phone_number=data.phone_number,
        )
        return self.users.add(user)

    def login(self, email: str, password: str) -> str:
        user = self.users.get_by_email(email.lower())
        if not user or not verify_password(password, str(user.password_hash)):
            raise UnauthorizedError("Email atau password salah.", code="INVALID_CREDENTIALS")
        return create_access_token(int(user.user_id))
