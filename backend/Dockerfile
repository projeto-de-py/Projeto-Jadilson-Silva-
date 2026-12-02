# Imagem da API (FastAPI + Alembic).
# Build:  docker build -t jadilson-backend ./backend
# Runtime: docker-compose na raiz (ambiente local; deploy no Render: docs/DEPLOY_RENDER.md).
FROM python:3.12-slim

# Sem .pyc, logs direto no stdout (docker logs) e pip sem cache/interacao.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Dependencias primeiro: a camada so e refazida quando o lock muda.
COPY requirements-lock.txt ./
RUN python -m pip install --upgrade pip \
    && python -m pip install -r requirements-lock.txt

# Codigo da aplicacao. NAO entram .env nem *.db (ver .dockerignore):
# os segredos sao injetados em tempo de execucao pelo docker-compose.
COPY alembic.ini ./
COPY alembic ./alembic
COPY app ./app

# Usuario sem privilegio: a API roda como uid 10001.
RUN useradd --system --uid 10001 --create-home app

USER app

EXPOSE 8000

# Sonda de saude usada pelo docker/compose (endpoint publico /health).
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=4)"

# 1) migra o banco para o head do Alembic (0017); 2) seed idempotente do admin;
# 3) sobe a API com UM worker (obrigatorio: rate limit e revogacao de token
# sao em memoria - ver app/core/ratelimit.py). `exec` faz o uvicorn ser o PID 1
# e receber o SIGTERM do Docker (desligamento limpo).
CMD ["sh", "-c", "alembic upgrade head && python -m app.seed && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1"]
