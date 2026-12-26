# SentinelX — Security Operations Platform

SentinelX is a local, full-stack security operations prototype for monitoring events, detecting risky behavior, investigating incidents, and assisting security analysts.

## Features

- Dashboard, Security Events, Incidents, Threat Analytics and Threat Intelligence (derived from ingested telemetry).
- ML Detection (Random Forest predictions) and AI Security Copilot (local Ollama, `gemma3:1b`).
- Reports, API Integrations, Settings and role-based Super Admin management.
- API-key ingestion, rule-based detection, risk scores, incident status changes and optional email notifications.

## Architecture

```
Integrated event sources -> FastAPI -> PostgreSQL
                               |-> detection rules + trained model
                               |-> incidents + response requests
                               |-> Ollama (AI advisory analysis)
React / TypeScript / Vite <-> authenticated API
```

## Local setup (Windows PowerShell)

Use Python 3.14 (the tested Windows environment), Node.js compatible with the repository's Vite version, PostgreSQL and Ollama. Create a PostgreSQL database named `sentinelx` and a local database user. Keep credentials private.

From repository root:

```powershell
cd backend
py -3.14 -m venv .venv
& .\.venv\Scripts\python.exe -m pip install -r requirements-release.txt
Copy-Item .env.example .env
```

Edit `backend/.env`: use your real local database URL and a unique SECRET_KEY generated with:

```powershell
& .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))"
```

Never commit or share the generated secret. The trained model must exist at `ml/models/sentinelx_anomaly_model.joblib`. Only load a trusted model you created or verified; joblib artifacts can execute code during loading. The existing model was trained with scikit-learn 1.9.0.

Initialize missing tables (does not migrate existing columns or delete data) and create a first platform administrator on a new database:

```powershell
& .\.venv\Scripts\python.exe scripts/sentinelx_bootstrap.py
& .\.venv\Scripts\python.exe scripts/sentinelx_bootstrap.py --create-superadmin
```

For an existing database, do not recreate existing accounts. Use a new, unique username and strong password.

In a terminal where Ollama is available, install the local model and ensure the Ollama app/service is running:

```powershell
ollama pull gemma3:1b
ollama list
```

Backend terminal (from backend):

```powershell
& .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Frontend terminal (from frontend):

```powershell
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

Open http://127.0.0.1:5173 and sign in using your own username and password. API docs: http://127.0.0.1:8000/docs. Health endpoint: http://127.0.0.1:8000/api/health.

## Roles and organization isolation

- Super Admin: platform-wide monitoring; create organizations/customer admin accounts; activate/deactivate them.
- Admin: organization-scoped monitoring, integrations, incident management and AI.
- Analyst: authorized investigations and AI assistance in their organization.
- Viewer: read-only access where permitted.
- Existing unassigned local staff belong to the reserved Internal tenant. New customers cannot claim that name or a legacy tenant name.
- Organization names are immutable in the current schema, because existing data references them by name. A future ID-based migration can enable safe renames.

## Verification

Run from backend:

```powershell
& .\.venv\Scripts\python.exe tests/sentinelx_release_smoke.py
```

This isolated integration suite uses temporary SQLite, stubbed ML and mocked Ollama requests; it does not use the live database. Install the pinned release dependencies (including httpx for the suite; if absent, install httpx in the development venv). It exercises access control, tenant isolation, ingestion, API keys, rules, incident lifecycle and the platform administration workflow.

For a live instance, `tests/sentinelx_superadmin_qa.py` tests the administrative workflow using an interactive login, creates unique QA records and leaves those QA records inactive afterward. Run it against a development/test database only.

Frontend build: `npm.cmd run build`.

## Current scope and limitations

This is a tested local prototype, not a production security certification. Its automatic response is a demonstration of requested actions; it does not alter firewall or operating-system settings. Dashboard “Blocked IPs” is not proof of real network blocking. Recent-event and incident lists are bounded on the API, so derived reports may cover only the loaded subset. Threat Intelligence currently uses internal telemetry, not an external enrichment feed. Local AI output is advisory and requires analyst validation; no independent model accuracy, load testing or penetration-test results are claimed. SMTP delivery requires private configuration and separate live verification.

Before Internet deployment: adopt HTTPS, production CORS and secret management, proper database migrations and backups, rate limiting, monitoring, token/session hardening and a full security review. Do not expose the development servers or Ollama to the public Internet.

## Repository hygiene

Commit source, lockfiles, dependency manifests, environment examples and documentation. Keep real `.env` files, API keys, passwords, database dumps, virtual environments, node_modules, backups and customer telemetry out of Git. Review the provenance and contents of model/training data before publishing them. If a credential was ever committed, rotate it and resolve affected history before pushing; ignoring a file does not erase history.
