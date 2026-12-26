"""Tenant names are permanent identifiers in the current database schema."""
from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.organization import Organization
from app.models.user import User
from app.models.security_event import SecurityEvent
from app.models.incident import Incident
from app.models.api_key import APIKey


def available_tenant_name(db: Session, value: str) -> str:
    name = value.strip()
    if len(name) < 2 or len(name) > 150:
        raise HTTPException(status_code=400, detail="Organization name must be 2-150 characters.")
    if name.casefold() == "internal":
        raise HTTPException(status_code=409, detail="Internal is reserved for the local system tenant.")
    # Legacy installations may contain tenant data without an organizations row.
    # Never allocate that name to an unrelated new customer.
    for model, column in (
        (Organization, Organization.name),
        (User, User.organization_name),
        (SecurityEvent, SecurityEvent.organization_name),
        (Incident, Incident.organization_name),
        (APIKey, APIKey.organization_name),
    ):
        if db.query(model).filter(func.lower(column) == name.lower()).first() is not None:
            raise HTTPException(status_code=409, detail="Organization name is already in use or reserved by existing data.")
    return name
