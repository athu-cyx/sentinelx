from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import get_current_user, require_role
from app.models.security_event import SecurityEvent
from app.services.detection_engine import detect_threat
from app.services.incident_service import create_incident
from app.services.notification_service import send_email_notification
from app.services.response_service import execute_security_response
from app.services.ml_service import predict_anomaly
from app.services.api_key_auth import verify_api_key


router = APIRouter(
    prefix="/api/events",
    tags=["Security Events"],
)


class SecurityEventCreate(BaseModel):
    event_type: str = Field(..., min_length=1, max_length=100)
    source_ip: str | None = None
    username: str | None = None
    device: str | None = None
    location: str | None = None
    raw_data: dict | None = None
    description: str | None = None


def calculate_ml_features(
    db: Session,
    source_ip: str | None,
    organization_name: str,
    username: str | None,
    device: str | None,
    location: str | None,
    event_timestamp: datetime,
) -> dict:
    """
    Calculate ML features automatically from recent security events.
    """

    start_time = event_timestamp - timedelta(minutes=5)

    # Recent events for the same source IP
    ip_query = db.query(SecurityEvent).filter(
        SecurityEvent.organization_name == organization_name,
        SecurityEvent.timestamp >= start_time,
        SecurityEvent.timestamp <= event_timestamp,
    )

    if source_ip:
        ip_query = ip_query.filter(
            SecurityEvent.source_ip == source_ip
        )

    recent_ip_events = ip_query.all()

    # Failed login count
    failed_login_count = sum(
        1
        for event in recent_ip_events
        if event.event_type == "failed_login"
    )

    # Request frequency
    request_frequency = len(recent_ip_events)

    # Login hour
    login_hour = event_timestamp.hour

    # Check whether IP is new for this username
    new_ip = 0

    if username and source_ip:
        previous_ip_event = (
            db.query(SecurityEvent)
            .filter(
                SecurityEvent.organization_name == organization_name,
                SecurityEvent.username == username,
                SecurityEvent.source_ip == source_ip,
                SecurityEvent.timestamp < event_timestamp,
            )
            .first()
        )

        if previous_ip_event is None:
            new_ip = 1

    # Check whether device is new for this username
    new_device = 0

    if username and device:
        previous_device_event = (
            db.query(SecurityEvent)
            .filter(
                SecurityEvent.organization_name == organization_name,
                SecurityEvent.username == username,
                SecurityEvent.device == device,
                SecurityEvent.timestamp < event_timestamp,
            )
            .first()
        )

        if previous_device_event is None:
            new_device = 1

    # Count unique locations
    unique_locations = 1

    if username:
        location_events = (
            db.query(SecurityEvent)
            .filter(
                SecurityEvent.organization_name == organization_name,
                SecurityEvent.username == username,
                SecurityEvent.timestamp >= start_time,
                SecurityEvent.timestamp <= event_timestamp,
            )
            .all()
        )

        locations = {
            event.location
            for event in location_events
            if event.location
        }

        if locations:
            unique_locations = len(locations)

    return {
        "failed_login_count": failed_login_count,
        "login_hour": login_hour,
        "new_device": new_device,
        "new_ip": new_ip,
        "unique_locations": unique_locations,
        "request_frequency": request_frequency,
    }


@router.post("/")
def create_event(
    event: SecurityEventCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(
        require_role("admin", "analyst")
    ),
    organization_name: str = "Internal",
):
    # The authenticated organization determines where events are stored.
    organization_name = current_user.get("organization_name")
    if not organization_name:
        raise HTTPException(status_code=403, detail="An organization is required for event ingestion.")

    # ---------------------------------------------------------
    # 1. Create and store incoming security event
    # ---------------------------------------------------------

    event_timestamp = datetime.now(timezone.utc)

    new_event = SecurityEvent(
        organization_name=organization_name,
        timestamp=event_timestamp,
        event_type=event.event_type,
        source_ip=event.source_ip,
        username=event.username,
        device=event.device,
        location=event.location,
        severity="low",
        risk_score=0,
        status="new",
        raw_data={k: v for k, v in (event.raw_data or {}).items() if k != "_sentinelx_detection"},
        description=event.description,
    )

    db.add(new_event)
    db.flush()

    # ---------------------------------------------------------
    # 2. Rule-based threat detection
    # ---------------------------------------------------------

    rule_detection = detect_threat(
        db=db,
        source_ip=new_event.source_ip,
        username=new_event.username,
        event_type=new_event.event_type,
        organization_name=organization_name,
    )

    # ---------------------------------------------------------
    # 3. Generate ML features automatically
    # ---------------------------------------------------------

    ml_features = calculate_ml_features(
        db=db,
        source_ip=new_event.source_ip,
        organization_name=organization_name,
        username=new_event.username,
        device=new_event.device,
        location=new_event.location,
        event_timestamp=new_event.timestamp,
    )

    # ---------------------------------------------------------
    # 4. ML anomaly detection
    # ---------------------------------------------------------

    ml_detection = predict_anomaly(
        failed_login_count=ml_features["failed_login_count"],
        login_hour=ml_features["login_hour"],
        new_device=ml_features["new_device"],
        new_ip=ml_features["new_ip"],
        unique_locations=ml_features["unique_locations"],
        request_frequency=ml_features["request_frequency"],
    )

    # Store backend-generated prediction and feature evidence for new events.
    # Existing records can remain unchanged; no migration is needed.
    new_event.raw_data = {
        **(new_event.raw_data or {}),
        "_sentinelx_detection": {
            "event_id": new_event.id,
            "anomaly": bool(ml_detection["anomaly"]),
            "rule_detected": bool(rule_detection["detected"]),
            "features": ml_features,
        },
    }

    # ---------------------------------------------------------
    # 5. Combine Rule + ML detection
    # ---------------------------------------------------------

    detection = {
        "detected": False,
        "threat_type": None,
        "risk_score": 0,
        "severity": "low",
        "reason": "No suspicious activity detected.",
        "rule_detection": rule_detection,
        "ml_detection": ml_detection,
        "ml_features": ml_features,
    }

    # Rule detected
    if rule_detection["detected"]:
        detection["detected"] = True
        detection["threat_type"] = rule_detection["threat_type"]
        detection["risk_score"] = rule_detection["risk_score"]
        detection["severity"] = rule_detection["severity"]
        detection["reason"] = rule_detection["reason"]

    # ML detected but rule did not
    elif ml_detection["anomaly"]:
        detection["detected"] = True
        detection["threat_type"] = "ml_anomaly"
        detection["risk_score"] = 70
        detection["severity"] = "high"
        detection["reason"] = ml_detection["message"]

    # Both Rule + ML detected
    if rule_detection["detected"] and ml_detection["anomaly"]:
        detection["risk_score"] = 90
        detection["severity"] = "critical"
        detection["reason"] = (
            "Suspicious activity detected by both Rule-based "
            "detection and Machine Learning."
        )

    # ---------------------------------------------------------
    # 6. Create incident if threat detected
    # ---------------------------------------------------------

    incident = None
    response_action = None

    if detection["detected"]:

        new_event.severity = detection["severity"]
        new_event.risk_score = detection["risk_score"]
        new_event.status = "detected"
        new_event.description = detection["reason"]

        incident = create_incident(
            db=db,
            event_id=new_event.id,
            threat_type=detection["threat_type"],
            source_ip=new_event.source_ip,
            username=new_event.username,
            organization_name=new_event.organization_name,
            severity=detection["severity"],
            risk_score=detection["risk_score"],
            description=detection["reason"],
        )

        # -----------------------------------------------------

        if incident and detection["severity"] in ["high", "critical"]:

            send_email_notification(
                subject=(
                    f"SentinelX Security Alert - "
                    f"{incident.incident_number}"
                ),
                message=(
                    "SentinelX has detected a high-risk "
                    "security incident.\n\n"
                    f"Incident: {incident.incident_number}\n"
                    f"Threat Type: {incident.threat_type}\n"
                    f"Severity: {incident.severity.upper()}\n"
                    f"Risk Score: {incident.risk_score}\n"
                    f"Source IP: {incident.source_ip}\n"
                    f"Username: {incident.username}\n"
                    f"Status: {incident.status}\n\n"
                    f"Reason:\n{incident.description}\n"
                ),
                 db=db,
                 incident_number=incident.incident_number,
            )

        # -----------------------------------------------------
        # 8. Automated security response
        # -----------------------------------------------------

        response_action = execute_security_response(
            threat_type=detection["threat_type"],
            source_ip=new_event.source_ip,
            username=new_event.username,
            risk_score=detection["risk_score"],
            severity=detection["severity"],
        )

    # ---------------------------------------------------------
    # 9. Commit everything
    # ---------------------------------------------------------

    db.commit()
    db.refresh(new_event)

    # ---------------------------------------------------------
    # 10. API response
    # ---------------------------------------------------------

    return {
        "message": "Security event processed successfully",

        "event_id": new_event.id,

        "detection": detection,

        "incident": (
            {
                "incident_number": incident.incident_number,
                "threat_type": incident.threat_type,
                "severity": incident.severity,
                "risk_score": incident.risk_score,
                "status": incident.status,
            }
            if incident
            else None
        ),

        "response": response_action,

        "event": {
            "id": new_event.id,
            "organization_name": new_event.organization_name,
            "timestamp": new_event.timestamp,
            "event_type": new_event.event_type,
            "source_ip": new_event.source_ip,
            "username": new_event.username,
            "severity": new_event.severity,
            "risk_score": new_event.risk_score,
            "status": new_event.status,
            "description": new_event.description,
        },
    }


# ============================================================
# COMPANY API KEY EVENT INGESTION
# ============================================================

@router.post("/ingest")
def ingest_event(
    event: SecurityEventCreate,
    db: Session = Depends(get_db),
    integration=Depends(verify_api_key),
):
    """
    Receive security events from an integrated company application.

    Authentication:
        X-API-Key

    The company does not need a SentinelX user account
    to send security events.
    """

    return create_event(
        event=event,
        db=db,
        current_user={
            "username": f"integration:{integration.organization_name}",
            "role": "integration",
            "organization_name": integration.organization_name,
        },
        organization_name=integration.organization_name,
    )


@router.get("/")
def get_events(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    organization_name = current_user.get("organization_name")

    query = db.query(SecurityEvent)

    if organization_name:
        query = query.filter(
            SecurityEvent.organization_name == organization_name
        )

    events = (
        query
        .order_by(SecurityEvent.timestamp.desc())
        .limit(100)
        .all()
    )

    rows = []
    for event in events:
        raw = event.raw_data if isinstance(event.raw_data, dict) else {}
        telemetry = raw.get("_sentinelx_detection")
        if not (
            isinstance(telemetry, dict)
            and telemetry.get("event_id") == event.id
            and isinstance(telemetry.get("anomaly"), bool)
            and isinstance(telemetry.get("rule_detected"), bool)
            and isinstance(telemetry.get("features"), dict)
        ):
            telemetry = None
        rows.append({
            "id": event.id,
            "organization_name": event.organization_name,
            "timestamp": event.timestamp,
            "event_type": event.event_type,
            "source_ip": event.source_ip,
            "username": event.username,
            "device": event.device,
            "location": event.location,
            "severity": event.severity,
            "risk_score": event.risk_score,
            "status": event.status,
            "description": event.description,
            "raw_data": {k: v for k, v in raw.items() if k != "_sentinelx_detection"},
            "ml_telemetry": telemetry,
        })
    return {"count": len(rows), "events": rows}
