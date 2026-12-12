# Build Coconut Pay's React UI and FastAPI into one deployable image.
FROM node:22-bookworm-slim AS frontend
WORKDIR /build
COPY frontend/frontend/package*.json ./
RUN npm ci
COPY frontend/frontend/ ./
ENV VITE_API_BASE_URL="" VITE_USE_MOCK=false
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 COCONUT_DB=/data/coconut.db
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt \
    && mkdir -p /data \
    && useradd -m -u 10001 coconut \
    && chown coconut:coconut /data
COPY backend/app /app/backend/app
COPY --from=frontend /build/dist /app/frontend/frontend/dist
USER coconut
WORKDIR /app/backend
EXPOSE 8000
CMD ["sh", "-c", "exec python -m uvicorn app.deploy:app --host 0.0.0.0 --port ${PORT:-8000}"]
