from typing import List

from sqlalchemy.orm import Session

from app.models.user import User, UserRole
from app.schemas.user_schema import UserProfileUpdate, UserResponse
from app.services.auth_service import serialize_user


def get_user_profile(user: User) -> UserResponse:
    """Return serialized user profile."""
    return serialize_user(user)


def update_user_profile(
    db: Session,
    user: User,
    payload: UserProfileUpdate,
) -> UserResponse:
    """Update user's editable profile fields and persist to database."""
    user.full_name = payload.full_name.strip()
    user.phone_number = payload.phone_number.strip()
    db.commit()
    db.refresh(user)
    return serialize_user(user)


def get_user_roles(user: User) -> List[str]:
    """Return list of role names assigned to the user."""
    return [role.role_name for role in user.roles]


def assign_user_role(db: Session, user: User, role_name: str) -> List[str]:
    """Assign a role ('Renter' or 'Owner') to the user if not already present."""
    existing = (
        db.query(UserRole)
        .filter(UserRole.user_id == user.user_id, UserRole.role_name == role_name)
        .first()
    )
    if not existing:
        new_role = UserRole(user_id=user.user_id, role_name=role_name)
        db.add(new_role)
        db.commit()
        db.refresh(user)
    return get_user_roles(user)
