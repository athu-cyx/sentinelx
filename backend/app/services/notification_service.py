import logging
import os
import smtplib
import ssl
from email.message import EmailMessage

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.notification_log import NotificationLog

logger = logging.getLogger(__name__)


def send_email_notification(
    subject: str,
    message: str,
    db: Session | None = None,
    incident_number: str | None = None,
) -> bool:
    """Send the configured operator notification and optionally record its outcome."""
    host = os.getenv("SMTP_HOST")
    username = os.getenv("SMTP_USERNAME")
    password = os.getenv("SMTP_PASSWORD")
    recipient = os.getenv("NOTIFICATION_EMAIL")
    error_message = None
    success = False
    if not all([host, username, password, recipient]):
        error_message = "Email notification is not configured."
    else:
        try:
            port = int(os.getenv("SMTP_PORT", "587"))
            email = EmailMessage()
            email["Subject"] = subject
            email["From"] = username
            email["To"] = recipient
            email.set_content(message)
            with smtplib.SMTP(host, port, timeout=10) as server:
                server.starttls(context=ssl.create_default_context())
                server.login(username, password)
                server.send_message(email)
            success = True
        except Exception as exc:
            # Avoid logging server replies, which could contain sensitive configuration.
            error_message = f"Email delivery failed ({type(exc).__name__})."
    if error_message:
        logger.warning("%s", error_message)
    if db is not None and incident_number:
        # A missing/old log table must not roll back event and incident storage.
        try:
            with db.begin_nested():
                db.add(NotificationLog(
                    incident_number=incident_number,
                    recipient=recipient or "Not configured",
                    subject=subject,
                    status="success" if success else "failed",
                    error_message=error_message,
                    attempts=1,
                ))
                db.flush()
        except SQLAlchemyError:
            logger.warning("Notification log could not be saved. Check the notification_logs schema.")
    return success
