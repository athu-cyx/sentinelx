"""Isolated API smoke test. Uses SQLite with a deterministic ML substitute and no email/AI network calls."""
import os
import sys
import tempfile
import types
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from contextlib import ExitStack
with tempfile.TemporaryDirectory() as tmp, ExitStack() as cleanup:
    os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(tmp) / "test.db")
    os.environ["SECRET_KEY"] = "isolated-test-key-never-use-in-production"
    for key in ("SMTP_HOST","SMTP_USERNAME","SMTP_PASSWORD","NOTIFICATION_EMAIL"):
        os.environ[key] = ""
    # The real trained model and local Ollama instance are not in the source bundle.
    substitute = types.ModuleType("app.services.ml_service")
    substitute.predict_anomaly = lambda **features: {
        "anomaly": features["failed_login_count"] >= 5,
        "label": "anomalous" if features["failed_login_count"] >= 5 else "normal",
        "message": "Unusual security behavior detected by ML model.",
    }
    sys.modules["app.services.ml_service"] = substitute
    from fastapi.testclient import TestClient
    from app.main import app
    from app.core.database import Base, engine, SessionLocal
    cleanup.callback(engine.dispose)
    from app.core.auth import hash_password
    from app.models.user import User
    from app.models.organization import Organization
    from app.models.security_event import SecurityEvent
    from app.models.notification_log import NotificationLog
    from app.api import incidents as incidents_api
    incidents_api.analyze_security_incident = lambda **kw: {"success": True, "analysis": "Test result"}
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        db.add_all([Organization(name="OrgA"),Organization(name="OrgB")])
        for name, role, org in [("alice","admin","OrgA"),("bob","admin","OrgB"),("viewer","viewer","OrgA"),("super","super_admin",None),("legacy","admin",None)]:
            db.add(User(username=name,email=f"{name}@example.invalid",role=role,organization_name=org,hashed_password=hash_password("test-pw-123")))
        db.commit()
    c=TestClient(app)
    cleanup.callback(c.close)
    def login(name):
        r=c.post("/api/auth/login",json={"username":name,"password":"test-pw-123"})
        assert r.status_code==200, r.text
        return {"Authorization":"Bearer "+r.json()["access_token"]}
    a,b,v,s,l=map(login,["alice","bob","viewer","super","legacy"])
    assert c.get("/api/events/").status_code==401
    protected = {"organization_name":"Internal","admin_name":"Test Admin","email":"qa@example.com","username":"qauser","password":"test-pw-123"}
    assert c.post("/api/customers/",headers=s,json=protected).status_code==409
    assert c.post("/api/organizations/",headers=s,json={"name":" internal "}).status_code==409
    assert c.post("/api/organizations/",headers=s,json={"name":"orga"}).status_code==409
    assert c.post("/api/organizations/",headers=s,json={"name":"  "}).status_code==400
    org_id = next(x["id"] for x in c.get("/api/organizations/",headers=s).json()["organizations"] if x["name"]=="OrgA")
    assert c.patch("/api/organizations/"+org_id,headers=s,json={"name":"Renamed"}).status_code==409
    assert c.patch("/api/organizations/"+org_id,headers=s,json={"is_active":True}).status_code==200
    assert c.post("/api/integrations/api-keys",headers=a,json={"name":"  ","organization_name":"OrgA"}).status_code==400
    # Guard pre-existing tenant data without an organizations table entry.
    with SessionLocal() as db:
        db.add(User(username="legacycustomer",email="legacycustomer@example.invalid",role="admin",organization_name="OldTenant",hashed_password=hash_password("test-pw-123")))
        db.commit()
    assert c.post("/api/organizations/",headers=s,json={"name":"OldTenant"}).status_code==409

    assert c.post("/api/integrations/api-keys",headers=a,json={"name":"Wrong org","organization_name":"OrgB"}).status_code==403
    r=c.post("/api/integrations/api-keys",headers=a,json={"name":"Alpha key","organization_name":"OrgA"})
    assert r.status_code==200,r.text
    raw_key=r.json()["api_key"]
    keys=c.get("/api/integrations/api-keys",headers=a).json()["api_keys"]
    assert len(keys)==1
    assert c.get("/api/integrations/api-keys",headers=b).json()["count"]==0
    assert c.patch("/api/integrations/api-keys/"+keys[0]["id"]+"/revoke",headers=b).status_code==404
    event={"event_type":"failed_login","source_ip":"192.0.2.10","username":"test-account","raw_data":{"external":"value","_sentinelx_detection":{"anomaly":True}}}
    for i in range(5):
        if i==0:
            r=c.post("/api/events/ingest",headers={"X-API-Key":raw_key},json=event)
        else:
            r=c.post("/api/events/?organization_name=OrgB",headers=a,json=event)
        assert r.status_code==200,r.text
        assert r.json()["event"]["organization_name"]=="OrgA"
    assert r.json()["detection"]["severity"]=="critical"
    number=r.json()["incident"]["incident_number"]
    rows=c.get("/api/events/",headers=a).json()["events"]
    assert len(rows)==5
    assert rows[0]["ml_telemetry"]["anomaly"] is True
    assert rows[-1]["ml_telemetry"]["anomaly"] is False
    assert rows[-1]["raw_data"]=={"external":"value"}
    assert c.get("/api/events/",headers=b).json()["count"]==0
    assert c.get("/api/events/",headers=s).json()["count"]==5
    assert c.get("/api/events/",headers=l).json()["count"]==0
    assert c.get("/api/incidents/"+number,headers=b).status_code==404
    assert c.patch("/api/incidents/"+number+"/status?status=contained",headers=v).status_code==403
    assert c.patch("/api/incidents/"+number+"/status?status=contained",headers=a).json()["status"]=="contained"
    assert c.post("/api/incidents/"+number+"/analyze",headers=a).json()["ai_analysis"]["success"]
    calls = []
    def fake_question(**kw):
        calls.append(kw)
        return {"success": True, "answer": "Test answer", "model": "test"}
    incidents_api.answer_security_question = fake_question
    ask = "/api/incidents/copilot/ask"
    assert c.post(ask,json={"question":"What happened?"}).status_code==401
    assert c.post(ask,headers=v,json={"question":"What happened?"}).status_code==403
    assert c.post(ask,headers=b,json={"question":"Why?", "incident_number":number}).status_code==404
    assert c.post(ask,headers=a,json={"question":"   "}).status_code==422
    assert c.post(ask,headers=a,json={"question":"What happened?", "incident_number":number}).json()["answer"]=="Test answer"
    assert calls[-1]["context"]["selected_incident"]["incident_number"]==number
    assert sum(calls[-1]["context"]["event_counts_last_24_hours_by_severity"].values())==5
    assert c.post(ask,headers=b,json={"question":"What happened?"}).status_code==200
    assert calls[-1]["context"]["latest_10_incidents"]==[]
    assert calls[-1]["context"]["event_counts_last_24_hours_by_severity"]=={}
    from app.services import ai_service
    from unittest.mock import patch, Mock
    response=Mock(status_code=200)
    response.json.return_value={"response":"Model answer"}
    with patch.object(ai_service.requests,"post",return_value=response) as model:
        assert ai_service.answer_security_question("Why?",{"count":5},[])["answer"]=="Model answer"
        assert '"count": 5' in model.call_args.kwargs["json"]["prompt"]
    with patch.object(ai_service.requests,"post",side_effect=ai_service.requests.exceptions.Timeout):
        assert not ai_service.answer_security_question("Why?",{},[])["success"]
    assert c.get("/api/dashboard/stats",headers=a).json()["total_events"]==5
    assert c.get("/api/dashboard/stats",headers=b).json()["total_events"]==0
    with SessionLocal() as db:
        assert db.query(SecurityEvent).count()==5
        assert db.query(NotificationLog).count()==1
        assert db.query(NotificationLog).first().status=="failed"
        db.query(User).filter(User.username=="alice").first().is_active=False
        db.commit()
    assert c.get("/api/events/",headers=a).status_code==401
    assert c.post("/api/auth/login",json={"username":"alice","password":"test-pw-123"}).status_code==403
    import importlib.util
    qa_path = Path(__file__).with_name("sentinelx_superadmin_qa.py")
    spec = importlib.util.spec_from_file_location("qa_suite", qa_path)
    qa = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(qa)
    class TestAdapter:
        def request(self, method, path, token=None, body=None):
            r = c.request(method, path, headers={"Authorization":"Bearer "+token} if token else {}, json=body)
            return r.status_code, r.json()
    assert qa.run_suite(TestAdapter(), "super", "test-pw-123")
    print("PASS: auth, tenant isolation, key creation/ingestion, rule + substituted ML, incident lifecycle, AI contract, stats, notification log, deactivation.")
