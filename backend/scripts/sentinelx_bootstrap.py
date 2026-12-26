"""Initialize missing SentinelX tables; optionally create the first platform admin.

Run from backend with the backend virtual environment, after configuring .env.
Existing tables, users, and data are not reset or migrated.
"""
import argparse
import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.core.database import Base, engine, SessionLocal
from app.models.api_key import APIKey  # register all tables
from app.models.incident import Incident
from app.models.notification_log import NotificationLog
from app.models.organization import Organization
from app.models.security_event import SecurityEvent
from app.models.user import User


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--create-superadmin", action="store_true",
                        help="Interactively create a new super_admin; never overwrite a user.")
    args = parser.parse_args()
    Base.metadata.create_all(bind=engine, checkfirst=True)
    print("Database tables initialized (existing tables preserved).")
    if not args.create_superadmin:
        return
    from app.core.auth import hash_password
    username = input("Username [superadmin]: ").strip() or "superadmin"
    email = input("Email: ").strip().lower()
    password = getpass.getpass("New password: ")
    if len(username) < 3 or len(username) > 100 or "@" not in email or not 3 <= len(email) <= 255:
        raise SystemExit("Invalid username or email.")
    if len(password) < 12 or len(password.encode("utf-8")) > 72:
        raise SystemExit("Use 12+ characters and at most 72 UTF-8 bytes.")
    if password != getpass.getpass("Confirm password: "):
        raise SystemExit("Passwords did not match.")
    with SessionLocal() as db:
        if db.query(User).filter((User.username == username) | (User.email == email)).first():
            raise SystemExit("Username or email already exists; no account changed.")
        db.add(User(username=username, email=email,
                    hashed_password=hash_password(password), role="super_admin",
                    organization_name=None, is_active=True))
        db.commit()
    print("Super Admin created; sign in with your chosen credentials.")


if __name__ == "__main__":
    main()
