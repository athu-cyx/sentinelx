"""HTTPS notification adapter. Existing SMTP remains available locally."""
import logging
import os
import requests
from sqlalchemy.exc import SQLAlchemyError
from app.models.notification_log import NotificationLog

logger = logging.getLogger(__name__)

def send_email_notification(subject, message, db=None, incident_number=None):
    key = os.getenv("BREVO_API_KEY")
    sender = os.getenv("BREVO_SENDER_EMAIL")
    recipient = os.getenv("NOTIFICATION_EMAIL")
    success = False
    error = None
    if not all((key, sender, recipient)):
        error = "Cloud email notification is not configured."
    else:
        try:
            # Avoid sending raw event details to a third party.
            response = requests.post("https://api.brevo.com/v3/smtp/email",
                headers={"api-key": key, "Content-Type": "application/json"},
                json={"sender": {"name": "SentinelX", "email": sender},
                      "to": [{"email": recipient}],
                      "subject": "SentinelX security alert",
                      "textContent": "A security incident requires review. Sign in to SentinelX to investigate."},
                timeout=(5, 10))
            success = response.ok
            if not success:
                error = f"Email provider returned HTTP {response.status_code}."
        except requests.exceptions.RequestException:
            error = "Cloud email delivery failed."
    if error:
        logger.warning("%s", error)
    if db is not None and incident_number:
        try:
            with db.begin_nested():
                db.add(NotificationLog(incident_number=incident_number, recipient=recipient or "Not configured",
                                       subject="SentinelX security alert",
                                       status="success" if success else "failed", error_message=error, attempts=1))
                db.flush()
        except SQLAlchemyError:
            logger.warning("Notification log could not be saved.")
    return success
