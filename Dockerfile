# Imagem unica de producao (Render): build do frontend + API no MESMO
# container, na mesma origem. O fetch do frontend usa credentials
# 'same-origin' (src/lib/api.js), entao API e SPA nao podem ficar em
# dominios diferentes - ver docs/DEPLOY_RENDER.md.
#
# Build:  docker build -t jadilson-app .
# A CI valida esta imagem a cada push (.github/workflows/ci.yml).

# ---- Estagio 1: compila o frontend (Vite) ----
FROM node:22-alpine AS frontend
WORKDIR /build
# Lock primeiro: camada cacheada so refaz quando as dependencias mudam.
COPY frontend/frontend-jadilson/package.json frontend/frontend-jadilson/package-lock.json ./
RUN npm ci
COPY frontend/frontend-jadilson/ ./
RUN npm run build

# ---- Estagio 2: runtime (Python + build do frontend) ----
FROM python:3.12-slim

# Sem .pyc, logs direto no stdout (logs do Render) e pip sem cache/interacao.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    # Pasta com o build do Vite, servida pela propria API (app/main.py).
    FRONTEND_DIST=/var/www/frontend

WORKDIR /app

# ca-certificates fornece a cadeia TLS usada pelo PyMySQL contra o TiDB
# Cloud (DATABASE_URL com ssl_ca=/etc/ssl/certs/ca-certificates.crt).
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Dependencias primeiro: a camada so e refazida quando o lock muda.
COPY backend/requirements-lock.txt ./requirements-lock.txt
RUN python -m pip install --upgrade pip \
    && python -m pip install -r requirements-lock.txt

# Codigo da aplicacao + migracoes. NAO entram .env nem *.db (ver
# .dockerignore): os segredos sao injetados em tempo de execucao pelo
# Render (envVars do render.yaml).
COPY backend/alembic.ini ./alembic.ini
COPY backend/alembic ./alembic
COPY backend/app ./app

# Build do frontend servido pela API (FRONTEND_DIST).
COPY --from=frontend /build/dist /var/www/frontend

# Usuario sem privilegio (mesma pratica de backend/Dockerfile).
RUN useradd --system --uid 10001 --create-home app
USER app

EXPOSE 8000

# 1) migra o banco para o head do Alembic; 2) seed idempotente do admin;
# 3) sobe a API com UM worker (obrigatorio: rate limit e revogacao de token
# sao em memoria - ver app/core/ratelimit.py) na porta que o Render injeta
# em $PORT (padrao local: 8000). `exec` faz do uvicorn o PID 1 para ele
# receber o SIGTERM do Render/Docker (desligamento limpo).
CMD ["sh", "-c", "alembic upgrade head && python -m app.seed && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
