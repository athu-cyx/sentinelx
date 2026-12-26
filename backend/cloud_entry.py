"""Render-only entrypoint. Existing local app.main:app remains unchanged."""
import os
from pathlib import Path
from contextlib import asynccontextmanager
from urllib.parse import urlsplit
from fastapi import HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

# Fail closed instead of connecting to a local or unspecified DB.
url = os.environ.get("DATABASE_URL", "")
parsed = urlsplit(url)
if parsed.scheme not in ("postgresql", "postgresql+psycopg2") or not parsed.hostname or not parsed.hostname.endswith(".neon.tech"):
    raise RuntimeError("Set DATABASE_URL to the Neon PostgreSQL connection string.")
if "sslmode=require" not in parsed.query and "sslmode=verify-full" not in parsed.query:
    raise RuntimeError("Neon DATABASE_URL must require TLS.")

# Replace only service implementations for this cloud process before API routes import them.
from app.services import ai_service, cloud_ai_service, notification_service, cloud_notification_service
ai_service.analyze_security_incident = cloud_ai_service.analyze_security_incident
ai_service.answer_security_question = cloud_ai_service.answer_security_question
notification_service.send_email_notification = cloud_notification_service.send_email_notification

from app.main import app
from app.core.database import Base, engine, SessionLocal
from app.models.api_key import APIKey
from app.models.incident import Incident
from app.models.notification_log import NotificationLog
from app.models.organization import Organization
from app.models.security_event import SecurityEvent
from app.models.user import User

def initialize_cloud():
    Base.metadata.create_all(bind=engine, checkfirst=True)
    with SessionLocal() as db:
        if db.query(User).filter(User.role == "super_admin").first():
            return
        email = os.getenv("BOOTSTRAP_ADMIN_EMAIL", "").strip().lower()
        password_hash = os.getenv("BOOTSTRAP_ADMIN_PASSWORD_HASH", "").strip()
        import re
        if "@" not in email or len(email) > 255 or not re.fullmatch(r"\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}", password_hash):
            raise RuntimeError("Provide initial Super Admin email and bcrypt password hash in Render.")
        if db.query(User).filter((User.username == "superadmin") | (User.email == email)).first():
            raise RuntimeError("Bootstrap account conflicts with an existing user; no account was overwritten.")
        db.add(User(username="superadmin", email=email, hashed_password=password_hash,
                    role="super_admin", organization_name=None, is_active=True))
        db.commit()
    print("Cloud Super Admin initialized. Remove the bootstrap password hash from environment settings.", flush=True)

original_lifespan = app.router.lifespan_context

@asynccontextmanager
async def cloud_lifespan(application):
    initialize_cloud()
    async with original_lifespan(application) as state:
        yield state

app.router.lifespan_context = cloud_lifespan
DIST = Path(__file__).resolve().parents[1] / "frontend" / "dist"
if not (DIST / "index.html").is_file():
    raise RuntimeError("React build missing.")
# Only cloud root is changed; existing API paths and OpenAPI remain intact.
app.router.routes[:] = [route for route in app.router.routes if getattr(route, "path", None) != "/"]
app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="frontend-assets")

@app.get("/", include_in_schema=False)
def frontend_root():
    return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache"})

@app.get("/{path:path}", include_in_schema=False)
def frontend_path(path: str):
    allowed = {"dashboard", "security-events", "incidents", "threat-analytics", "threat-intelligence",
               "ai-copilot", "ml-detection", "reports", "integrations", "super-admin", "settings"}
    if path.rstrip("/") in allowed:
        return frontend_root()
    if path.split("/")[0] in {"api", "docs", "redoc", "openapi.json"}:
        raise HTTPException(status_code=404, detail="Not found")
    candidate = (DIST / path).resolve()
    if candidate.is_relative_to(DIST) and candidate.is_file():
        return FileResponse(candidate)
    raise HTTPException(status_code=404, detail="Not found")

@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    if request.url.path.startswith("/api/") and request.url.path != "/api/health":
        response.headers["Cache-Control"] = "no-store"
    return response
