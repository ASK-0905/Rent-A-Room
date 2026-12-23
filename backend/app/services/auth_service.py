from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.user import User
from app.schemas.auth_schema import LoginRequest, SignupRequest, TokenResponse
from app.schemas.user_schema import UserResponse
from app.utils.security import create_access_token, hash_password, verify_password


def serialize_user(user: User) -> UserResponse:
    """Convert a User ORM instance into a safe UserResponse schema."""
    return UserResponse(
        user_id=user.user_id,
        full_name=user.full_name,
        email=user.email,
        phone_number=user.phone_number,
        roles=[role.role_name for role in user.roles],
        created_at=user.created_at,
    )


def signup_user(db: Session, payload: SignupRequest) -> TokenResponse:
    """Register a new user account and issue an access token."""
    normalized_email = payload.email.strip().lower()
    existing_user = db.query(User).filter(User.email == normalized_email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    new_user = User(
        full_name=payload.full_name.strip(),
        email=normalized_email,
        phone_number=payload.phone_number.strip(),
        password_hash=hash_password(payload.password),
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    token = create_access_token({"sub": str(new_user.user_id), "email": new_user.email})
    return TokenResponse(
        access_token=token,
        user=serialize_user(new_user),
    )


def authenticate_user(db: Session, payload: LoginRequest) -> TokenResponse:
    """Verify user credentials and issue a JWT access token."""
    normalized_email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email address or password.",
        )

    token = create_access_token({"sub": str(user.user_id), "email": user.email})
    return TokenResponse(
        access_token=token,
        user=serialize_user(user),
    )
