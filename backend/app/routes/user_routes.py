from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.user_schema import (
    RoleAssignRequest,
    RolesResponse,
    UserProfileUpdate,
    UserResponse,
)
from app.services.user_service import (
    assign_user_role,
    get_user_profile,
    get_user_roles,
    update_user_profile,
)

router = APIRouter(prefix="/api/users", tags=["Users & Roles"])


@router.get("/profile", response_model=UserResponse)
def read_profile(current_user: User = Depends(get_current_user)):
    """Retrieve the authenticated user's profile."""
    return get_user_profile(current_user)


@router.put("/profile", response_model=UserResponse)
def update_profile(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update the authenticated user's full name and mobile number."""
    return update_user_profile(db, current_user, payload)


@router.get("/roles", response_model=RolesResponse)
def read_roles(current_user: User = Depends(get_current_user)):
    """Get all roles currently assigned to the authenticated user."""
    return RolesResponse(roles=get_user_roles(current_user))


@router.post("/roles", response_model=RolesResponse, status_code=status.HTTP_200_OK)
def add_role(
    payload: RoleAssignRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Assign 'Renter' or 'Owner' role to the authenticated user."""
    roles = assign_user_role(db, current_user, payload.role_name)
    return RolesResponse(roles=roles)
