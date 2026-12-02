"""Bateria de testes de SEGURANÇA.

Gaps em relacao à suíte existente (test_api cobre login/CSRF/rate-limit/headers
basicos; test_fase1..7 cobrem permissões por fase):

- matriz RBAC de rotas administrativas (anon 401 / comum 403 / admin 2xx)
  em rotas que os testes de fase nao alcancam;
- escopo de caso (IDOR) em leituras ainda nao cobertas: historico do caso,
  andamentos e detalhe de compromisso de caso alheio;
- mass assignment: payload com campos privilegiados nao altera nada;
- injecao SQL em parametros de busca/ordenacao;
- sanitizador de HTML: vetores XSS alem dos ja cobertos + regressao do
  `style` (xfail documentando o gap da regex);
- HSTS condicional, vazamento de segredos e 500 sem stack trace;
- corpo malformado/tamanho.

Rodagem: `& ".\\.venv\\Scripts\\python.exe" -m pytest tests/test_bateria_seguranca.py -q`
"""

from datetime import date, datetime, timedelta

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text as sql_text

from app.config import get_settings
from app.core.html import sanitizar_documento_html
from app.database import get_db
from app.models.cobranca import Cobranca
from app.models.compromisso import Compromisso
from app.models.usuario import Perfil

from tests.conftest import ADMIN, FUNCIONARIO, PADRAO

CSRF = "X-CSRF-Token"

@pytest.fixture()
def instalar_asaas(app, db_session):
    """Mock do Asaas (nenhum teste fala com a internet)."""

    def _instalar(handler, chave: str | None = "chave-asaas"):
        from app.repositories.caso_repository import CasoRepository
        from app.repositories.cliente_repository import ClienteRepository
        from app.repositories.cobranca_repository import CobrancaRepository
        from app.repositories.evento_webhook_repository import (
            EventoWebhookRepository,
        )
        from app.api.routes.financeiro import get_financeiro_service
        from app.services.asaas import AsaasService
        from app.services.financeiro_service import FinanceiroService

        asaas = AsaasService(
            chave, "https://asaas.test/v3", httpx.Client(transport=httpx.MockTransport(handler))
        )
        app.dependency_overrides[get_financeiro_service] = lambda: FinanceiroService(
            CobrancaRepository(db_session),
            ClienteRepository(db_session),
            CasoRepository(db_session),
            EventoWebhookRepository(db_session),
            asaas,
        )

    return _instalar


# ====================================================== matriz RBAC (leitura)

ROTAS_ADMIN_LEITURA = [
    pytest.param("/api/usuarios", id="usuarios-lista"),
    pytest.param("/api/financeiro/cobrancas", id="cobrancas-lista"),
    pytest.param("/api/assinaturas", id="assinaturas-lista"),
    pytest.param("/api/ia/controle", id="ia-controle"),
    pytest.param("/api/casos/{caso}/usuarios", id="usuarios-do-caso"),
]


def _url_com_caso(rota: str, caso_id: int) -> str:
    return rota.replace("{caso}", str(caso_id))


@pytest.mark.parametrize("rota", ROTAS_ADMIN_LEITURA)
class TestMatrizRbacLeitura:
    def test_anonimo_401(self, client, rota, criar_caso):
        url = _url_com_caso(rota, criar_caso().id)
        resp = client.get(url)
        assert resp.status_code == 401, resp.text

    def test_advogada_sem_admin_403(
        self, client, fazer_login, advogada, criar_caso, rota
    ):
        fazer_login(PADRAO["email"], PADRAO["senha"])
        url = _url_com_caso(rota, criar_caso().id)
        resp = client.get(url)
        assert resp.status_code == 403, resp.text

    def test_funcionario_sem_admin_403(
        self, client, fazer_login, funcionario, criar_caso, rota
    ):
        fazer_login(FUNCIONARIO["email"], FUNCIONARIO["senha"])
        url = _url_com_caso(rota, criar_caso().id)
        resp = client.get(url)
        assert resp.status_code == 403, resp.text

    def test_admin_200(self, client, csrf_admin, criar_caso, rota):
        url = _url_com_caso(rota, criar_caso().id)
        resp = client.get(url)
        assert resp.status_code == 200, resp.text


# ====================================================== matriz RBAC (escrita)


class TestMatrizRbacEscrita:
    def test_criar_usuario_anonimo_401(self, client):
        resp = client.post("/api/usuarios", json={"nome": "X", "email": "x@y.adv", "senha": "123456"})
        assert resp.status_code == 401

    def test_criar_usuario_comum_403(self, client, fazer_login, advogada):
        csrf = fazer_login(PADRAO["email"], PADRAO["senha"])["csrf_token"]
        resp = client.post(
            "/api/usuarios",
            headers={CSRF: csrf},
            json={"nome": "Intruso", "email": "intruso@y.adv", "senha": "123456"},
        )
        assert resp.status_code == 403, resp.text

    def test_criar_usuario_admin_201_e_nao_hereda_privilegio_implicito(
        self, client, csrf_admin, db_session
    ):
        from app.models.usuario import Usuario

        resp = client.post(
            "/api/usuarios",
            headers={CSRF: csrf_admin},
            json={"nome": "Novo", "email": "novo@y.adv", "senha": "123456"},
        )
        assert resp.status_code == 201, resp.text
        criado = db_session.query(Usuario).filter_by(email="novo@y.adv").one()
        assert criado.administrador is False

    def test_arquivar_caso_comum_com_acesso_ainda_403(
        self, client, fazer_login, advogada, criar_caso, conceder_acesso
    ):
        """Rota admin nao abre para quem tem acesso ao caso."""
        caso = criar_caso()
        conceder_acesso(caso, advogada)
        csrf = fazer_login(PADRAO["email"], PADRAO["senha"])["csrf_token"]
        resp = client.post(
            f"/api/casos/{caso.id}/arquivar", headers={CSRF: csrf}
        )
        assert resp.status_code == 403, resp.text

    def test_arquivar_caso_admin_200(
        self, client, csrf_admin, criar_caso
    ):
        caso = criar_caso()
        resp = client.post(
            f"/api/casos/{caso.id}/arquivar", headers={CSRF: csrf_admin}
        )
        assert resp.status_code == 200, resp.text

    def test_deletar_cobranca_comum_403_admin_204(
        self, client, csrf_de, advogada, criar_cliente, db_session, instalar_asaas
    ):
        from tests.test_integracoes import _asaas_handler

        cliente = criar_cliente("Cliente Cobranca")
        cobranca = Cobranca(
            cliente_id=cliente.id,
            asaas_payment_id="pay_rbac_1",
            forma="PIX",
            valor=100,
            vencimento=date.today() + timedelta(days=5),
        )
        db_session.add(cobranca)
        db_session.commit()
        instalar_asaas(_asaas_handler([]))

        csrf = csrf_de(PADRAO)
        resp = client.delete(
            f"/api/financeiro/cobrancas/{cobranca.id}", headers={CSRF: csrf}
        )
        assert resp.status_code == 403, resp.text

        resp = client.delete(
            f"/api/financeiro/cobrancas/{cobranca.id}", headers={CSRF: csrf_de(ADMIN)}
        )
        assert resp.status_code == 204, resp.text

    def test_deletar_cobranca_sem_provedor_nao_derruba_o_servidor(
        self, client, csrf_admin, criar_cliente, db_session
    ):
        """Asaas fora do ar: 503 com mensagem generica, nao stack trace."""
        cliente = criar_cliente("Cliente Sem Asaas")
        cobranca = Cobranca(
            cliente_id=cliente.id,
            asaas_payment_id="pay_rbac_2",
            forma="PIX",
            valor=50,
            vencimento=date.today() + timedelta(days=5),
        )
        db_session.add(cobranca)
        db_session.commit()

        resp = client.delete(
            f"/api/financeiro/cobrancas/{cobranca.id}", headers={CSRF: csrf_admin}
        )
        assert resp.status_code in (409, 502, 503), resp.text
        assert "Traceback" not in resp.text
        db_session.expire_all()
        assert db_session.get(Cobranca, cobranca.id) is not None, (
            "falha do provedor nao pode apagar a linha local"
        )


# ========================================================= escopo (IDOR)


class TestEscopoDeCasoAlheio:
    def test_historico_do_caso_fora_do_escopo_404(
        self, client, fazer_login, advogada, criar_caso
    ):
        caso = criar_caso()
        fazer_login(PADRAO["email"], PADRAO["senha"])
        resp = client.get(f"/api/casos/{caso.id}/historico")
        assert resp.status_code == 404, resp.text
        # nunca revela que o caso existe (mesma mensagem de id inexistente)
        outro = client.get("/api/casos/999999/historico")
        assert outro.status_code == 404
        assert resp.json() == outro.json()

    def test_historico_do_caso_com_acesso_200(
        self, client, fazer_login, advogada, criar_caso, conceder_acesso
    ):
        caso = criar_caso()
        conceder_acesso(caso, advogada)
        fazer_login(PADRAO["email"], PADRAO["senha"])
        resp = client.get(f"/api/casos/{caso.id}/historico")
        assert resp.status_code == 200, resp.text

    def test_andamentos_de_caso_alheio_404_e_com_acesso_200(
        self, client, fazer_login, advogada, criar_caso, conceder_acesso
    ):
        caso = criar_caso()
        fazer_login(PADRAO["email"], PADRAO["senha"])
        assert client.get(f"/api/casos/{caso.id}/andamentos").status_code == 404

        conceder_acesso(caso, advogada)
        db_ok = client.get(f"/api/casos/{caso.id}/andamentos")
        assert db_ok.status_code == 200, db_ok.text

    def test_detalhe_de_compromisso_de_caso_alheio_404(
        self, client, fazer_login, advogada, criar_caso, db_session
    ):
        caso = criar_caso()
        compromisso = Compromisso(
            caso_id=caso.id,
            titulo="Audiencia reservada",
            data_inicio=datetime(2026, 12, 20, 9, 0),
            data_fim=datetime(2026, 12, 20, 10, 0),
        )
        db_session.add(compromisso)
        db_session.commit()

        fazer_login(PADRAO["email"], PADRAO["senha"])
        resp = client.get(f"/api/compromissos/{compromisso.id}")
        assert resp.status_code == 404, resp.text


# ======================================================= mass assignment


class TestMassAssignment:
    def test_campos_privilegiados_sao_rejeitados_na_criacao(
        self, client, csrf_admin, db_session
    ):
        """Schemas com extra='forbidden': payload privilegiado NAO passa."""
        senha_maliciosa = "hash-de-ataque"
        resp = client.post(
            "/api/usuarios",
            headers={CSRF: csrf_admin},
            json={
                "nome": "Alvo",
                "email": "alvo@y.adv",
                "senha": "SenhaForte1",
                "perfil": Perfil.FUNCIONARIO.value,
                # campos que o schema NAO deve aceitar
                "administrador": True,
                "senha_hash": senha_maliciosa,
                "ativo": False,
                "id": 999,
            },
        )
        assert resp.status_code == 422, resp.text

        from app.models.usuario import Usuario

        assert db_session.query(Usuario).filter_by(email="alvo@y.adv").count() == 0, (
            "usuario privilegiado foi criado apesar do 422"
        )

    def test_patch_nao_muda_administrador_nem_senha(
        self, client, csrf_admin, advogada, db_session
    ):
        from app.models.usuario import Usuario

        antes = db_session.get(Usuario, advogada.id)
        hash_antes = antes.senha_hash

        # payload com extras e recusado INTEIRO (nada e aplicado)
        resp = client.patch(
            f"/api/usuarios/{advogada.id}",
            headers={CSRF: csrf_admin},
            json={
                "administrador": True,
                "senha_hash": "substituida",
                "email": "hackeado@y.adv",
                "ativo": False,
                "perfil": Perfil.ADVOGADO.value,
            },
        )
        assert resp.status_code == 422, resp.text

        db_session.expire_all()
        depois = db_session.get(Usuario, advogada.id)
        assert depois.administrador is False, "PATCH elevou privilegio"
        assert depois.senha_hash == hash_antes, "PATCH trocou a senha"
        assert depois.email == PADRAO["email"], "PATCH trocou o email"
        assert depois.ativo is True

    def test_patch_valido_do_admin_nao_eleva_o_alvo(
        self, client, csrf_admin, advogada, db_session
    ):
        """So os campos do schema passam: perfil/ativo nao viram admin."""
        from app.models.usuario import Usuario

        resp = client.patch(
            f"/api/usuarios/{advogada.id}",
            headers={CSRF: csrf_admin},
            json={"ativo": True, "perfil": Perfil.FUNCIONARIO.value},
        )
        assert resp.status_code == 200, resp.text

        db_session.expire_all()
        depois = db_session.get(Usuario, advogada.id)
        assert depois.administrador is False
        assert depois.perfil == Perfil.FUNCIONARIO.value

    def test_campos_desconhecidos_sao_rejeitados_sem_500(
        self, client, csrf_admin, criar_cliente
    ):
        """Extra='forbidden': extras derrubam a requisicao com 422 (nao 500)."""
        resp = client.post(
            "/api/clientes",
            headers={CSRF: csrf_admin},
            json={
                "nome": "Cliente Extra",
                "campo_inexistente": "qualquer",
                "outro": {"aninhado": 1},
            },
        )
        assert resp.status_code == 422, resp.text
        assert "Traceback" not in resp.text


# =========================================================== injeção SQL


class TestInjecaoSql:
    PAYLOADS = [
        "' OR 1=1--",
        "'; DROP TABLE clientes;--",
        "1' UNION SELECT senha_hash FROM usuarios--",
        "%'; UPDATE usuarios SET administrador=1;--",
    ]

    @pytest.mark.parametrize("payload", PAYLOADS)
    def test_busca_trata_payload_como_texto_literal(
        self, client, csrf_admin, payload, db_session, criar_cliente
    ):
        criar_cliente("Vitima")
        antes = db_session.execute(
            sql_text("SELECT COUNT(*) FROM clientes")
        ).scalar()

        resp = client.get("/api/casos", params={"q": payload})
        assert resp.status_code == 200, resp.text
        resp = client.get("/api/clientes", params={"q": payload})
        assert resp.status_code == 200, resp.text

        depois = db_session.execute(
            sql_text("SELECT COUNT(*) FROM clientes")
        ).scalar()
        assert depois == antes, "payload alterou a tabela clientes"
        # nenhum usuario ganhou privilegio
        elevados = db_session.execute(
            sql_text(
                "SELECT COUNT(*) FROM usuarios WHERE administrador = 1"
            )
        ).scalar()
        assert elevados == 1, "payload elevou usuarios para admin"

    @pytest.mark.parametrize("payload", PAYLOADS)
    def test_ordenacao_rejeita_payload(
        self, client, csrf_admin, payload
    ):
        resp = client.get(
            "/api/casos", params={"ordenar": f"abertura;{payload}"}
        )
        assert resp.status_code == 422, resp.text

    def test_tabela_usuarios_existe_apos_tentativas(self, client, csrf_admin, db_session):
        for payload in self.PAYLOADS:
            client.get("/api/clientes", params={"q": payload})
        nomes = db_session.execute(
            sql_text(
                "SELECT name FROM sqlite_master WHERE type='table' AND name='usuarios'"
            )
        ).fetchall()
        assert nomes, "tabela usuarios sumiu"


# ===================================================== sanitizador (XSS)

VETORES_DESCARTADOS = [
    ("<script>alert(1)</script>", "script com conteudo"),
    ("<SCRIPT>alert(1)</SCRIPT>", "script maiusculo"),
    ('<img src=x onerror="alert(1)">', "onerror em img"),
    ("<svg onload=alert(1)>x</svg>", "svg com onload"),
    ("<iframe src=javascript:alert(1)></iframe>", "iframe"),
    ('<a href="javascript:alert(1)">link</a>', "javascript: em href"),
    ('<a href="data:text/html;base64,PHNjcmlwdD4=">x</a>', "data:text/html"),
    ("<div onclick=alert(1)>texto</div>", "onclick em div"),
    ("<base href='http://evil.test/'>", "base"),
    ("<form action=x><input name=y></form>", "form/input"),
    ("<!--[if IE]><script>alert(1)</script><![endif]-->", "comentario condicional"),
    ('<span style="background-image:url(http://evil.test/x)">y</span>',
     "url() no style"),
    ('<span style="behavior:url(#default#time2)">y</span>',
     "behavior no style"),
]

VETORES_SEGUROS = [
    ("<p>Paragrafo</p>", "<p>Paragrafo</p>"),
    ("<strong>negrito</strong> e <em>italico</em>",
     "<strong>negrito</strong> e <em>italico</em>"),
    ("linha<br/>outra", "linha<br>outra"),
    ("<h1>Titulo</h1>", "<h1>Titulo</h1>"),
    ("<table><tr><td colspan=2>ok</td></tr></table>",
     "<table><tr><td colspan=\"2\">ok</td></tr></table>"),
    ("<span style=\"text-align: center\">centro</span>",
     "<span style=\"text-align: center\">centro</span>"),
]


class TestSanitizadorHtml:
    @pytest.mark.parametrize("sujo,descricao", VETORES_DESCARTADOS)
    def test_vetores_perigosos_sao_neutralizados(self, sujo, descricao):
        limpo = sanitizar_documento_html(sujo)
        proibidos = ("<script", "onerror", "onload", "onclick", "javascript:",
                     "<iframe", "<base", "<form", "<input", "data:text/html",
                     "url(", "behavior", "<svg", "<img", "expression(")
        for proibido in proibidos:
            assert proibido not in limpo.lower(), (
                f"{descricao}: '{proibido}' sobreviveu em {limpo!r}"
            )

    @pytest.mark.parametrize("entrada,esperado", VETORES_SEGUROS)
    def test_tags_da_allowlist_sao_preservadas(self, entrada, esperado):
        assert sanitizar_documento_html(entrada) == esperado

    def test_texto_de_tag_descartada_permanece(self):
        """script some junto com o conteudo; div so desembulha o texto."""
        limpo = sanitizar_documento_html("<script>alert(1)</script>Texto util")
        assert "alert(1)" not in limpo
        assert "Texto util" in limpo

    @pytest.mark.xfail(
        reason=(
            "bug: a regex _SEGURO_STYLE aceita 'expression(' e 'url(' em valores "
            "de style (so filtra propriedades, nao o conteudo) - contraria o "
            "comentario do proprio html.py que promete bloquear expression("
        ),
        strict=False,
    )
    def test_style_com_expression_e_bloqueado(self):
        limpo = sanitizar_documento_html(
            '<span style="width: expression(alert(1))">x</span>'
        )
        assert "expression(" not in limpo

    def test_estilo_inofensivo_sobrevive_e_perigoso_nao(self):
        """Regressao do caminho feliz: style valido passa, resto cai."""
        limpo = sanitizar_documento_html(
            '<span style="color: #ff0000; font-weight: bold; '
            'background-image: url(http://e)">x</span>'
        )
        assert "color: #ff0000" in limpo
        assert "font-weight: bold" in limpo
        assert "background-image" not in limpo


# =============================================== headers, segredos, 500


class TestHeadersESegredos:
    def test_hsts_presente_quando_cookie_e_secure(self, client, monkeypatch):
        cfg = get_settings()
        monkeypatch.setattr(cfg, "auth_cookie_secure", True)
        resp = client.get("/health")
        assert resp.headers.get("Strict-Transport-Security"), "HSTS ausente"

    def test_controle_da_ia_nao_vaza_chaves(
        self, client, csrf_admin, monkeypatch
    ):
        cfg = get_settings()
        monkeypatch.setattr(cfg, "openrouter_api_key", "sk-SEGREDO-ABCD1234")
        monkeypatch.setattr(cfg, "autentique_api_token", "SEGREDO-AUTENTIQUE")
        monkeypatch.setattr(cfg, "asaas_api_key", "ASED-SEGREDO")

        resp = client.get("/api/ia/controle")
        assert resp.status_code == 200, resp.text
        for segredo in ("SEGREDO", "sk-"):
            assert segredo not in resp.text, f"segredo '{segredo}' vazou"

    def test_config_do_escritorio_nao_vaza_segredos(
        self, client, csrf_admin, monkeypatch
    ):
        cfg = get_settings()
        monkeypatch.setattr(cfg, "openrouter_api_key", "sk-NAO-PODE-APARECER")
        resp = client.get("/api/auth/escritorio")
        assert resp.status_code == 200, resp.text
        assert "sk-NAO-PODE-APARECER" not in resp.text
        assert "api_key" not in resp.text.lower()

    def test_500_de_rota_protegida_sem_traceback(self, app, client, csrf_admin):
        """Erro na dependencia de banco vira 500 com corpo generico."""
        logado = TestClient(app, raise_server_exceptions=False)
        logado.cookies.update(client.cookies)

        def _explodir():
            raise RuntimeError("trace: SELECT * FROM usuarios")
            yield  # pragma: no cover

        app.dependency_overrides[get_db] = _explodir
        try:
            resp = logado.get("/api/clientes")
        finally:
            del app.dependency_overrides[get_db]

        assert resp.status_code == 500, resp.text
        corpo = resp.text.lower()
        assert "traceback" not in corpo
        assert "site-packages" not in corpo
        assert "runtimeerror" not in corpo
        assert "select *" not in corpo


# ============================================ corpo malformado / tamanho


class TestCorpoMalformado:
    def test_titulo_acima_do_limite_422(self, client, csrf_admin, criar_cliente):
        cliente = criar_cliente()
        resp = client.post(
            "/api/casos",
            headers={CSRF: csrf_admin},
            json={
                "titulo": "x" * 300,  # schema aceita max 200
                "cliente_id": cliente.id,
            },
        )
        assert resp.status_code == 422, resp.text

    def test_json_truncado_nao_derruba_o_servidor(self, client, csrf_admin):
        resp = client.post(
            "/api/clientes",
            headers={CSRF: csrf_admin, "Content-Type": "application/json"},
            content='{"nome": ',
        )
        assert resp.status_code in (400, 422), resp.text

    def test_content_type_errado_recusado(self, client, csrf_admin):
        resp = client.post(
            "/api/clientes",
            headers={CSRF: csrf_admin, "Content-Type": "text/plain"},
            content='{"nome": "Texto Fora do Lugar"}',
        )
        assert resp.status_code in (400, 415, 422), resp.text

    def test_body_vazio_em_rota_com_corpo_4xx(self, client, csrf_admin):
        resp = client.post(
            "/api/clientes",
            headers={CSRF: csrf_admin},
            content=b"",
        )
        assert resp.status_code in (400, 422), resp.text
