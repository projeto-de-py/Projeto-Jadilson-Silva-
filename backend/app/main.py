"""Fabrica da aplicacao FastAPI."""

import secrets
import sys
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi
from fastapi.responses import FileResponse, JSONResponse
from starlette.middleware.gzip import GZipMiddleware

from app.api.routes import (
    agenda,
    andamentos,
    assinaturas,
    auth,
    casos,
    clientes,
    compromissos,
    consultas,
    documentos,
    financeiro,
    ia,
    notificacoes,
    prazos,
    processos,
    usuarios,
    webhooks,
)
from app.config import get_settings, eh_producao, validar_configuracao_seguranca
from app.core import security
from app.core.ratelimit import Limiter
from app.core.revogados import TokenRevogados
from app.services.notificacao_agendador import iniciar_varredura, parar_varredura

settings = get_settings()

_MUTANTES = {"POST", "PUT", "PATCH", "DELETE"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Em producao, aborta o startup se a config de seguranca estiver fraca
    # (ex.: JWT_SECRET default, cookie sem Secure). Em dev, so avisa.
    validar_configuracao_seguranca()
    # Ditado por voz: carrega o Whisper em segundo plano uma vez so, fora de
    # teste (pytest nao precisa do modelo e o carregamento e pesado).
    if settings.whisper_pre_carregar and "pytest" not in sys.modules:
        from app.ia import voz

        voz.pre_carregar_em_segundo_plano()
    # Avisos de prazo/audiência/relatório são gravados pelo servidor mesmo
    # quando ninguém abre o painel; os eventos de negócio complementam a
    # varredura para que o aviso apareça imediatamente após a alteração.
    tarefa_notificacoes = iniciar_varredura()
    try:
        yield
    finally:
        await parar_varredura(tarefa_notificacoes)


def create_app() -> FastAPI:
    # Em producao a documentacao interativa fica desativada (nao expoe rotas).
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        lifespan=lifespan,
        docs_url=None if eh_producao() else "/docs",
        openapi_url=None if eh_producao() else "/openapi.json",
    )

    # Estado compartilhado (um unico worker uvicorn - ver core/ratelimit.py e
    # core/revogados.py)
    app.state.limiter = Limiter()
    app.state.revogados = TokenRevogados()

    # IMPORTANTE: o middleware de seguranca/CSRF e registrado ANTES do
    # CORSMiddleware de proposito. O Starlette constroi a pilha de modo que o
    # ultimo add_middleware fica o mais externo - assim o CORS envolve o
    # middleware e as respostas de erro (401/403 do CSRF) tambem recebem os
    # headers Access-Control-Allow-Origin.
    @app.middleware("http")
    async def protecoes(request: Request, call_next):
        """CSRF (double submit via claim no JWT) + headers de seguranca.

        Regra: toda requisicao mutante sob /api precisa do header
        X-CSRF-Token igual ao claim `csrf` embutido no JWT do cookie.
        O proprio login nao entra (ainda nao existe sessao).
        """
        if request.method in _MUTANTES and request.url.path.startswith(
            settings.api_prefix
        ) and request.url.path != f"{settings.api_prefix}/auth/login" and not request.url.path.startswith(
            f"{settings.api_prefix}/v1/webhooks/"
        ):
            token = request.cookies.get(settings.auth_cookie_name)
            payload = security.decodificar_token(token) if token else None
            if payload is None:
                return JSONResponse(
                    {"detail": "Sessao expirada. Entre novamente."},
                    status_code=401,
                )
            informado = request.headers.get("X-CSRF-Token", "")
            esperado = payload.get("csrf", "")
            if not informado or not secrets.compare_digest(informado, esperado):
                return JSONResponse(
                    {"detail": "Token CSRF invalido. Atualize a pagina."},
                    status_code=403,
                )

        resp = await call_next(request)
        # setdefault: rotas que definiram o proprio cache (assets do
        # frontend) mantem o valor; o resto da API recebe no-store.
        resp.headers.setdefault("Cache-Control", "no-store")
        resp.headers["X-Content-Type-Options"] = "nosniff"
        resp.headers["X-Frame-Options"] = "DENY"  # anti-clickjacking
        resp.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if settings.auth_cookie_secure:
            # HSTS so faz sentido (e so e seguro) sobre HTTPS
            resp.headers["Strict-Transport-Security"] = (
                "max-age=63072000; includeSubDomains"
            )
        return resp

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,  # frontend Vite
        allow_credentials=True,  # necessario para o cookie de sessao
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["Retry-After"],
    )

    # Mais externa: comprime respostas > 1 kB (JSON da API e assets do
    # frontend) quando o cliente aceita gzip. Respostas pequenas (ex.:
    # /health) ficam intactas.
    app.add_middleware(GZipMiddleware, minimum_size=1000)

    prefix = settings.api_prefix
    app.include_router(auth.router, prefix=f"{prefix}/auth", tags=["auth"])
    app.include_router(usuarios.router, prefix=f"{prefix}/usuarios", tags=["usuarios"])
    app.include_router(agenda.router, prefix=f"{prefix}/agenda", tags=["agenda"])
    app.include_router(notificacoes.router, prefix=f"{prefix}/notificacoes", tags=["notificacoes"])
    app.include_router(casos.router, prefix=f"{prefix}/casos", tags=["casos"])
    app.include_router(
        processos.router_caso, prefix=f"{prefix}/casos", tags=["processos"]
    )
    app.include_router(
        andamentos.router, prefix=f"{prefix}/casos", tags=["andamentos"]
    )
    app.include_router(
        processos.router, prefix=f"{prefix}/processos", tags=["processos"]
    )
    app.include_router(clientes.router, prefix=f"{prefix}/clientes", tags=["clientes"])
    app.include_router(
        documentos.router, prefix=f"{prefix}/documentos", tags=["documentos"]
    )
    app.include_router(prazos.router, prefix=f"{prefix}/prazos", tags=["prazos"])
    app.include_router(ia.router, prefix=f"{prefix}/ia", tags=["ia"])
    app.include_router(consultas.router, prefix=f"{prefix}/consultas", tags=["consultas"])
    app.include_router(assinaturas.router, prefix=f"{prefix}/assinaturas", tags=["assinaturas"])
    app.include_router(financeiro.router, prefix=f"{prefix}/financeiro", tags=["financeiro"])
    # Webhooks: sem sessao/CSRF (autenticados por segredo do provedor) - ver routes/webhooks.py
    app.include_router(webhooks.router, prefix=f"{prefix}/v1/webhooks", tags=["webhooks"])
    # Pre-entrega (Fase 4): prazos/compromissos + agenda por periodo em /api/agenda
    # (GET raiz). Convive com /api/agenda/eventos e /contribuidores acima.
    app.include_router(
        compromissos.router, prefix=f"{prefix}/compromissos", tags=["compromissos"]
    )
    app.include_router(
        compromissos.router_agenda, prefix=f"{prefix}/agenda", tags=["agenda"]
    )

    @app.get("/health", tags=["status"])
    def health() -> dict:
        return {"status": "ok", "versao": settings.app_version}

    # Documenta no OpenAPI o header X-CSRF-Token exigido pelo middleware em
    # toda requisicao mutante (POST/PUT/PATCH/DELETE) sob /api. E APENAS
    # documentacao: o comportamento da API nao muda - sem isso o Swagger nao
    # expoe o campo e todo POST/PUT/PATCH/DELETE "try it out" responde 403.
    def openapi_com_csrf() -> dict:
        if app.openapi_schema is not None:
            return app.openapi_schema
        schema = get_openapi(
            title=app.title, version=app.version, routes=app.routes
        )
        descricao = (
            "Claim `csrf` do JWT devolvido pelo login (POST /api/auth/login) "
            "ou por GET /api/auth/me. Obrigatorio em todo POST/PUT/PATCH/"
            "DELETE sob /api (o proprio login nao exige)."
        )
        for caminho, operacoes in schema.get("paths", {}).items():
            if not caminho.startswith(prefix):
                continue
            if caminho == f"{prefix}/auth/login":
                continue  # login nao exige CSRF (ainda nao ha sessao)
            for metodo, operacao in operacoes.items():
                if metodo.upper() in ("POST", "PUT", "PATCH", "DELETE"):
                    params = operacao.setdefault("parameters", [])
                    if not any(
                        p.get("name") == "X-CSRF-Token" for p in params
                    ):
                        params.append(
                            {
                                "name": "X-CSRF-Token",
                                "in": "header",
                                "required": False,
                                "schema": {"type": "string"},
                                "description": descricao,
                            }
                        )
        app.openapi_schema = schema
        return schema

    app.openapi = openapi_com_csrf

    # ---- Frontend embutido (deploy do Render: API + SPA na mesma origem) ----
    # Registra SOMENTE quando FRONTEND_DIST aponta para um build existente
    # (no container: /var/www/frontend - definido no Dockerfile da raiz). Em
    # dev e testes a variavel fica vazia e nada muda nas rotas.
    dist = Path(settings.frontend_dist)
    index = dist / "index.html"
    if settings.frontend_dist and index.is_file():
        raiz = dist.resolve()

        @app.api_route(
            "/{caminho:path}", methods=["GET", "HEAD"], include_in_schema=False
        )
        def frontend(caminho: str) -> Response:
            """Serve os arquivos do Vite; rota inexistente cai no index.

            Qualquer caminho que NAO seja arquivo do build devolve o
            index.html (fallback de SPA) - as rotas da API e /health sao
            registradas antes e continuam vencendo. `resolve` +
            `is_relative_to` barram path traversal (../) e symlinks que
            escapasem da pasta do build.
            """
            # api_prefix vem como "/api"; o path param chega sem barra.
            raiz_api = settings.api_prefix.lstrip("/")
            if caminho == raiz_api or caminho.startswith(f"{raiz_api}/"):
                # Endpoint de API inexistente: 404 JSON, nunca o index.
                return JSONResponse({"detail": "Nao encontrado."}, status_code=404)
            alvo = (dist / caminho).resolve()
            if caminho and alvo.is_file() and alvo.is_relative_to(raiz):
                # Assets do Vite levam hash no nome: cache imutavel ate o
                # proximo build. O index (sem hash) nao pode ser cacheado.
                cache = (
                    "public, max-age=31536000, immutable"
                    if caminho.startswith("assets/")
                    else "no-cache"
                )
                return FileResponse(alvo, headers={"Cache-Control": cache})
            return FileResponse(index, headers={"Cache-Control": "no-cache"})

    return app


app = create_app()
