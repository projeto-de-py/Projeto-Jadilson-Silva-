"""Regressao de integridade entre clientes, casos, documentos e financeiro.

Cobre as correcoes de consistencia:
- espelho `casos.cliente` sincronizado quando o cliente e renomeado;
- delete de cliente limpa documentos, casos, assinaturas, cobrancas e o
  espelho do nome (sem nome orfao);
- cobranca/assinatura recusam `caso_id` de OUTRO cliente (404);
- FKs valem no SQLite (PRAGMA foreign_keys=ON no engine de teste).
"""

import base64
from datetime import date, timedelta
from decimal import Decimal

import httpx
import pytest
from sqlalchemy.exc import IntegrityError

from app.api.routes.assinaturas import get_assinatura_service
from app.api.routes.financeiro import get_financeiro_service
from app.models.assinatura import Assinatura
from app.models.caso import Caso
from app.models.cliente import Cliente
from app.models.cobranca import Cobranca
from app.models.documento import Documento
from app.repositories.assinatura_repository import AssinaturaRepository
from app.repositories.caso_repository import CasoRepository
from app.repositories.cliente_repository import ClienteRepository
from app.repositories.cobranca_repository import CobrancaRepository
from app.repositories.evento_webhook_repository import EventoWebhookRepository
from app.services.assinatura_service import AssinaturaService
from app.services.asaas import AsaasService
from app.services.financeiro_service import FinanceiroService
from app.services.autentique import AutentiqueService
from tests.test_integracoes import PDF, _asaas_handler, _aut_ok

CSRF = "X-CSRF-Token"


def _cliente_http(handler) -> httpx.Client:
    return httpx.Client(transport=httpx.MockTransport(handler))


@pytest.fixture()
def instalar_asaas(app, db_session):
    """Mock do Asaas (nenhum teste fala com a internet)."""

    def _instalar(handler, chave: str | None = "chave-asaas"):
        asaas = AsaasService(chave, "https://asaas.test/v3", _cliente_http(handler))
        app.dependency_overrides[get_financeiro_service] = lambda: FinanceiroService(
            CobrancaRepository(db_session),
            ClienteRepository(db_session),
            CasoRepository(db_session),
            EventoWebhookRepository(db_session),
            asaas,
        )

    return _instalar


@pytest.fixture()
def instalar_autentique(app, db_session):
    """Mock do Autentique (nenhum teste fala com a internet)."""

    def _instalar(handler, token: str | None = "tok-aut"):
        aut = AutentiqueService(token, "https://aut.test/graphql", http=_cliente_http(handler))
        app.dependency_overrides[get_assinatura_service] = lambda: AssinaturaService(
            AssinaturaRepository(db_session),
            ClienteRepository(db_session),
            CasoRepository(db_session),
            EventoWebhookRepository(db_session),
            aut,
        )

    return _instalar


def _caso_do(db_session, cliente: Cliente, titulo: str = "Caso Vinculado") -> Caso:
    """Caso ja vinculado ao cliente (espelho preenchido como no service)."""
    caso = Caso(titulo=titulo, cliente=cliente.nome, cliente_id=cliente.id)
    db_session.add(caso)
    db_session.commit()
    db_session.refresh(caso)
    return caso


def _emitir(client, csrf, cliente_id, **extra):
    corpo = {
        "cliente_id": cliente_id,
        "valor": "150.00",
        "vencimento": (date.today() + timedelta(days=10)).isoformat(),
        "forma": "PIX",
        **extra,
    }
    return client.post("/api/financeiro/cobrancas", headers={CSRF: csrf}, json=corpo)


# ====================================================== espelho casos.cliente


class TestEspelhoCasosCliente:
    def test_rename_do_cliente_atualiza_espelho_dos_casos(
        self, client, csrf_admin, criar_cliente, db_session
    ):
        cliente = criar_cliente("Maria da Silva")
        caso = _caso_do(db_session, cliente)

        resp = client.put(
            f"/api/clientes/{cliente.id}",
            headers={CSRF: csrf_admin},
            json={"nome": "Maria Souza"},
        )
        assert resp.status_code == 200, resp.text

        db_session.expire_all()
        caso = db_session.get(Caso, caso.id)
        assert caso.cliente == "Maria Souza"

    def test_rename_sem_alteracao_nao_manda_update(
        self, client, csrf_admin, criar_cliente, db_session
    ):
        cliente = criar_cliente("Maria da Silva")
        caso = _caso_do(db_session, cliente)

        resp = client.put(
            f"/api/clientes/{cliente.id}",
            headers={CSRF: csrf_admin},
            json={"nome": "Maria da Silva"},
        )
        assert resp.status_code == 200, resp.text
        db_session.expire_all()
        assert db_session.get(Caso, caso.id).cliente == "Maria da Silva"


# ================================================== delete do cliente (limpo)


class TestRemocaoDeCliente:
    def test_remover_cliente_limpa_casos_documentos_assinaturas_e_espelho(
        self, client, csrf_admin, criar_cliente, db_session
    ):
        cliente = criar_cliente("Maria da Silva", cpf_cnpj="12345678909")
        caso = _caso_do(db_session, cliente)
        doc = Documento(
            titulo="Peticao Inicial", caso_id=caso.id, cliente_id=cliente.id
        )
        assinatura = Assinatura(
            cliente_id=cliente.id,
            titulo="Procuracao",
            documento_token="doc-teste",
            status="ENVIADO",
            signatario_nome=cliente.nome,
            pdf_sha256="0" * 64,
        )
        cobranca = Cobranca(
            cliente_id=cliente.id,
            caso_id=caso.id,
            asaas_payment_id="pay_teste_1",
            forma="PIX",
            valor=Decimal("150.00"),
            vencimento=date.today() + timedelta(days=10),
        )
        db_session.add_all([doc, assinatura, cobranca])
        db_session.commit()

        resp = client.delete(
            f"/api/clientes/{cliente.id}", headers={CSRF: csrf_admin}
        )
        assert resp.status_code == 204, resp.text

        db_session.expire_all()
        # caso: desvinculado e SEM nome orfao no espelho
        caso = db_session.get(Caso, caso.id)
        assert caso.cliente_id is None
        assert caso.cliente == ""
        # documento: cliente_id explicitamente nulo (nao depende so do FK)
        assert db_session.get(Documento, doc.id).cliente_id is None
        # assinatura: desvinculada
        assert db_session.get(Assinatura, assinatura.id).cliente_id is None
        # cobranca: apagada junto
        assert db_session.get(Cobranca, cobranca.id) is None
        # cliente: apagado
        assert db_session.get(Cliente, cliente.id) is None

    def test_delete_de_cliente_inexistente_404(self, client, csrf_admin):
        resp = client.delete("/api/clientes/99999", headers={CSRF: csrf_admin})
        assert resp.status_code == 404


# ============================================ coerencia caso x cliente


class TestCasoPertenceAoCliente:
    def test_cobranca_com_caso_de_outro_cliente_404(
        self, client, csrf_admin, criar_cliente, instalar_asaas, db_session
    ):
        cliente_a = criar_cliente("Cliente A", cpf_cnpj="11111111111")
        cliente_b = criar_cliente("Cliente B", cpf_cnpj="22222222222")
        caso_de_b = _caso_do(db_session, cliente_b, "Caso do B")
        instalar_asaas(_asaas_handler([]))

        resp = _emitir(
            client, csrf_admin, cliente_a.id, caso_id=caso_de_b.id
        )
        assert resp.status_code == 404, resp.text
        assert db_session.query(Cobranca).count() == 0

    def test_cobranca_com_caso_do_mesmo_cliente_201(
        self, client, csrf_admin, criar_cliente, instalar_asaas, db_session
    ):
        cliente_a = criar_cliente("Cliente A", cpf_cnpj="11111111111")
        caso_de_a = _caso_do(db_session, cliente_a, "Caso do A")
        instalar_asaas(_asaas_handler([]))

        resp = _emitir(
            client, csrf_admin, cliente_a.id, caso_id=caso_de_a.id
        )
        assert resp.status_code == 201, resp.text
        assert db_session.query(Cobranca).count() == 1

    def test_assinatura_com_caso_de_outro_cliente_404(
        self, client, csrf_admin, criar_cliente, instalar_autentique, db_session
    ):
        cliente_a = criar_cliente(
            "Cliente A", cpf_cnpj="11111111111", email="a@exemplo.com"
        )
        cliente_b = criar_cliente(
            "Cliente B", cpf_cnpj="22222222222", email="b@exemplo.com"
        )
        caso_de_b = _caso_do(db_session, cliente_b, "Caso do B")
        instalar_autentique(_aut_ok())

        resp = client.post(
            "/api/assinaturas",
            headers={CSRF: csrf_admin},
            json={
                "titulo": "Procuracao",
                "cliente_id": cliente_a.id,
                "caso_id": caso_de_b.id,
                "pdf_base64": PDF,
            },
        )
        assert resp.status_code == 404, resp.text
        assert db_session.query(Assinatura).count() == 0

    def test_assinatura_com_caso_do_mesmo_cliente_201(
        self, client, csrf_admin, criar_cliente, instalar_autentique, db_session
    ):
        cliente_a = criar_cliente(
            "Cliente A", cpf_cnpj="11111111111", email="a@exemplo.com"
        )
        caso_de_a = _caso_do(db_session, cliente_a, "Caso do A")
        instalar_autentique(_aut_ok())

        resp = client.post(
            "/api/assinaturas",
            headers={CSRF: csrf_admin},
            json={
                "titulo": "Procuracao",
                "cliente_id": cliente_a.id,
                "caso_id": caso_de_a.id,
                "pdf_base64": PDF,
            },
        )
        assert resp.status_code == 201, resp.text
        assert db_session.query(Assinatura).count() == 1


# ================================================ FKs valem no SQLite


def test_fk_ativa_no_sqlite_rejeita_cliente_inexistente(db_session):
    """Sem PRAGMA foreign_keys=ON esta linha passaria silenciosamente."""
    db_session.add(Documento(titulo="Orfao", cliente_id=999999))
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()
