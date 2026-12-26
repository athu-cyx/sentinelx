from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.auth import create_access_token, verify_password, ALL_ROLES
from app.core.database import get_db
from app.models.user import User
from app.models.organization import Organization


router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"],
)


class LoginRequest(BaseModel):
    username: str
    password: str


@router.post("/login")
def login(
    credentials: LoginRequest,
    db: Session = Depends(get_db),
):
    user = (
        db.query(User)
        .filter(User.username == credentials.username)
        .first()
    )

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive",
        )

    if not verify_password(
        credentials.password,
        user.hashed_password,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )

    if user.role not in ALL_ROLES:
        raise HTTPException(status_code=403, detail="User account role is invalid.")

    organization_name = user.organization_name or ("Internal" if user.role != "super_admin" else None)
    if organization_name:
        organization = db.query(Organization).filter(Organization.name == organization_name).first()
        if organization is not None and not organization.is_active:
            raise HTTPException(status_code=403, detail="Organization is inactive.")

    access_token = create_access_token(
        username=user.username,
        role=user.role,
        organization_name=user.organization_name,
    )

    return {
        "success": True,
        "message": "Login successful",
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "username": user.username,
            "email": user.email,
            "role": user.role,
            "organization_name": user.organization_name,
        },
    }