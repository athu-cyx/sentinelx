FROM node:22-bookworm-slim AS ui
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
ENV VITE_API_BASE_URL=/
RUN npm run build

FROM python:3.14-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
WORKDIR /srv
COPY backend/requirements-release.txt ./backend/requirements-release.txt
# Omit Windows-only optional dependencies; use Linux binary Postgres driver.
RUN python -c "from pathlib import Path; p=Path('backend/requirements-release.txt'); lines=p.read_text(encoding='utf-8-sig').splitlines(); p.write_text('\n'.join(s for s in lines if not s.lower().startswith(('colorama==','psycopg2==','psycopg2-binary==')))+'\npsycopg2-binary\n')" \
    && pip install --no-cache-dir -r backend/requirements-release.txt
COPY backend/app/ ./backend/app/
COPY backend/cloud_entry.py ./backend/cloud_entry.py
COPY ml/models/sentinelx_anomaly_model.joblib ./ml/models/sentinelx_anomaly_model.joblib
COPY --from=ui /build/frontend/dist ./frontend/dist
RUN useradd --create-home --uid 10001 sentinelx
USER sentinelx
WORKDIR /srv/backend
CMD ["sh", "-c", "exec python -m uvicorn cloud_entry:app --host 0.0.0.0 --port ${PORT:-10000} --workers 1"]
