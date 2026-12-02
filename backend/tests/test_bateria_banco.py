"""Bateria de testes de BANCO DE DADOS.

Cobre o que a suíte normal nao exercita de ponta a ponta:

- Roundtrip da migracao 0017 (renomeio zapsign_doc_token -> documento_token)
  com dados reais no caminho, incluindo downgrade e re-upgrade, mais as
  estruturas novas das 0015 (documentos) e 0016 (configuracao unica);
- Unicidade em runtime via ORM (IntegrityError) para clientes.cpf_cnpj,
  casos.numero_processo, assinaturas.documento_token e a linha unica de
  configuracoes_escritorio;
- FK e CHECK valem no banco em runtime (PRAGMA foreign_keys=ON no engine de
  teste) para prazos/compromissos/processos;
- FKs recusadas pela API sem deixar registro orfao;
- Rollback transacional: violacao de constraint nao deixa escrita parcial;
- Remocao via API limpa a linha (documentos, assinaturas, eventos da agenda).

Rodagem: `& ".\\.venv\\Scripts\\python.exe" -m pytest tests/test_bateria_banco.py -q`
"""

import os
import subprocess
import sys
from datetime import date, datetime, timedelta
from decimal import Decimal
from pathlib import Path

import httpx
import pytest
from sqlalchemy.exc import IntegrityError

from app.api.routes.assinaturas import get_assinatura_service
from app.models.assinatura import Assinatura
from app.models.caso import Caso
from app.models.cliente import Cliente
from app.models.configuracao_escritorio import ConfiguracaoEscritorio
from app.models.compromisso import Compromisso
from app.models.cobranca import Cobranca
from app.models.evento_agenda import EventoAgenda
from app.models.processo_judicial import ProcessoJudicial
from app.models.prazo import Prazo
from app.models.documento import Documento
from app.repositories.assinatura_repository import AssinaturaRepository
from app.repositories.caso_repository import CasoRepository
from app.repositories.cliente_repository import ClienteRepository
from app.repositories.evento_webhook_repository import EventoWebhookRepository
from app.services.assinatura_service import AssinaturaService
from app.services.autentique import AutentiqueService
from tests.conftest import gerar_numero_cnj
from tests.test_integracoes import _aut_ok

BACKEND = Path(__file__).resolve().parents[1]
CSRF = "X-CSRF-Token"


@pytest.fixture()
def instalar_autentique(app, db_session):
    """Mock do Autentique: delete remoto sem sair da rede de teste."""

    def _instalar(handler, token: str | None = "tok-aut"):
        aut = AutentiqueService(
            token, "https://aut.test/graphql", http=httpx.Client(
                transport=httpx.MockTransport(handler)
            )
        )
        app.dependency_overrides[get_assinatura_service] = lambda: AssinaturaService(
            AssinaturaRepository(db_session),
            ClienteRepository(db_session),
            CasoRepository(db_session),
            EventoWebhookRepository(db_session),
            aut,
        )

    return _instalar

# =============================================================== migracoes

# Roundtrip da 0017 num banco temporario, no estilo de test_migracoes.py:
# insere um documento assinado ANTES do renomeio para provar que o dado
# atravessa o downgrade/upgrade sem perder o valor.
ROUNDTRIP_0017 = """
import os, sqlite3, sys
from alembic import command
from alembic.config import Config

db = os.environ["DATABASE_URL"].replace("sqlite:///", "")
cfg = Config("alembic.ini")


def consulta(sql, args=()):
    con = sqlite3.connect(db)
    try:
        return con.execute(sql, args).fetchall()
    finally:
        con.close()


def ddl(tabela):
    linhas = consulta("SELECT sql FROM sqlite_master WHERE type='table' AND name=?", (tabela,))
    return linhas[0][0] if linhas else ""


def cols(tabela):
    return {r[1] for r in consulta("PRAGMA table_info(%s)" % tabela)}


def tabelas():
    return {r[0] for r in consulta("SELECT name FROM sqlite_master WHERE type='table'")}


def rejeita(sql, args=()):
    con = sqlite3.connect(db)
    con.isolation_level = None  # autocommit: pragma fora de transacao
    con.execute("PRAGMA foreign_keys = ON")
    try:
        con.execute(sql, args)
        return False
    except sqlite3.IntegrityError:
        return True
    finally:
        con.close()


erros = []

# estado ANTES da 0017: coluna legada com um dado gravado
command.upgrade(cfg, "0016_config_escritorio_unica")

c = cols("assinaturas")
if "zapsign_doc_token" not in c:
    erros.append("antes da 0017 assinaturas.zapsign_doc_token ausente")
if "documento_token" in c:
    erros.append("documento_token ja existia ANTES da 0017")

con = sqlite3.connect(db)
con.execute(
    "INSERT INTO assinaturas (titulo, zapsign_doc_token, status, signatario_nome,"
    " pdf_sha256, criado_em, atualizado_em)"
    " VALUES ('Procuracao','tok-legado','ENVIADO','Maria','a'*64,"
    " '2026-01-01 00:00:00','2026-01-01 00:00:00')"
)
con.commit()
con.close()

# estruturas das 0015/0016 existem antes do renomeio
if "documentos" not in tabelas():
    erros.append("tabela documentos (0015) ausente")
ddl_conf = ddl("configuracoes_escritorio")
if "uq_config_escritorio_chave" not in ddl_conf:
    erros.append("UNIQUE uq_config_escritorio_chave ausente (0016)")
ddl_doc = ddl("documentos")
if not ddl_doc or "REFERENCES casos" not in ddl_doc:
    erros.append("DDL de documentos inesperado (sem FK para casos)")

# UNIQUE da config vale no banco: a PRIMEIRA linha passa, a segunda (mesma
# chave 'unico', que e o default de toda linha valida) e rejeitada
con = sqlite3.connect(db)
try:
    con.execute(
        "INSERT INTO configuracoes_escritorio (chave, nome, oab, email, telefone,"
        " endereco, assinatura, area_bancario, area_previdenciario, area_consumidor,"
        " atualizado_em) VALUES ('unico','Primeiro','x','e@x','1','a','b',1,1,1,"
        " '2026-01-01 00:00:00')"
    )
    con.commit()
except Exception as exc:  # noqa: BLE001
    erros.append("primeira linha de configuracao foi rejeitada: %r" % (exc,))
finally:
    con.close()
if not rejeita(
    "INSERT INTO configuracoes_escritorio (chave, nome, oab, email, telefone,"
    " endereco, assinatura, area_bancario, area_previdenciario, area_consumidor,"
    " atualizado_em) VALUES ('unico','Outro','x','e@x','1','a','b',1,1,1,"
    " '2026-01-01 00:00:00')"
):
    erros.append("UNIQUE da configuracao do escritorio nao impediu segunda linha")

command.upgrade(cfg, "head")

c = cols("assinaturas")
if "documento_token" not in c:
    erros.append("0017 nao criou assinaturas.documento_token")
if "zapsign_doc_token" in c:
    erros.append("0017 nao removeu assinaturas.zapsign_doc_token")
ddl_ass = ddl("assinaturas")
if "uq_assinaturas_documento_token" not in ddl_ass:
    erros.append("constraint uq_assinaturas_documento_token ausente")
if "uq_assinaturas_zapsign_doc_token" in ddl_ass:
    erros.append("constraint legada uq_assinaturas_zapsign_doc_token permaneceu")

tok = consulta(
    "SELECT titulo, documento_token FROM assinaturas WHERE titulo = 'Procuracao'"
)
if tok != [("Procuracao", "tok-legado")]:
    erros.append("dado nao atravessou o renomeio: %r" % (tok,))

# UNIQUE continua valendo com o NOME NOVO da constraint
if not rejeita(
    "INSERT INTO assinaturas (titulo, documento_token, status, signatario_nome,"
    " pdf_sha256, criado_em, atualizado_em)"
    " VALUES ('Duplicada','tok-legado','ENVIADO','Outro','b'*64,"
    " '2026-01-01 00:00:00','2026-01-01 00:00:00')"
):
    erros.append("UNIQUE novo (documento_token) nao impediu duplicata")
# com token NULO pode ter quantas linhas quiser (UNIQUE ignora NULL)
if rejeita(
    "INSERT INTO assinaturas (titulo, documento_token, status, signatario_nome,"
    " pdf_sha256, criado_em, atualizado_em)"
    " VALUES ('Sem token',NULL,'ENVIADO','Outro','c'*64,"
    " '2026-01-01 00:00:00','2026-01-01 00:00:00')"
):
    erros.append("UNIQUE de documento_token bloqueou linha com NULL")

# ------------------------------------------------------------- downgrade
command.downgrade(cfg, "0016_config_escritorio_unica")

c = cols("assinaturas")
if "zapsign_doc_token" not in c:
    erros.append("downgrade nao restaurou zapsign_doc_token")
if "documento_token" in c:
    erros.append("downgrade manteve documento_token")
ddl_volta = ddl("assinaturas")
if "uq_assinaturas_zapsign_doc_token" not in ddl_volta:
    erros.append("downgrade nao restaurou a constraint antiga")

tok = consulta(
    "SELECT titulo, zapsign_doc_token FROM assinaturas WHERE titulo = 'Procuracao'"
)
if tok != [("Procuracao", "tok-legado")]:
    erros.append("dado nao sobreviveu ao downgrade: %r" % (tok,))

if not rejeita(
    "INSERT INTO assinaturas (titulo, zapsign_doc_token, status, signatario_nome,"
    " pdf_sha256, criado_em, atualizado_em)"
    " VALUES ('Dup','tok-legado','ENVIADO','Outro','d'*64,"
    " '2026-01-01 00:00:00','2026-01-01 00:00:00')"
):
    erros.append("UNIQUE legada nao voltou a valer no downgrade")

# ----------------------------------------------------------- re-upgrade
command.upgrade(cfg, "head")
c = cols("assinaturas")
if "documento_token" not in c or "zapsign_doc_token" in c:
    erros.append("re-upgrade nao restaurou documento_token")
tok = consulta(
    "SELECT documento_token FROM assinaturas WHERE titulo = 'Procuracao'"
)
if tok != [("tok-legado",)]:
    erros.append("dado perdido no re-upgrade: %r" % (tok,))
if "uq_assinaturas_documento_token" not in ddl("assinaturas"):
    erros.append("constraint nova ausente no re-upgrade")

print("ERROS:" if erros else "OK")
for e in erros:
    print(" -", e)
sys.exit(1 if erros else 0)
"""


def _rodar(database_url: str) -> subprocess.CompletedProcess:
    env = {**os.environ, "DATABASE_URL": database_url}
    return subprocess.run(
        [sys.executable, "-c", ROUNDTRIP_0017],
        cwd=BACKEND,
        env=env,
        capture_output=True,
        text=True,
        timeout=180,
    )


class TestMigracaoDocumentoToken:
    def test_roundtrip_0017_preserva_dado_e_constraints(self, tmp_path):
        banco = tmp_path / "roundtrip_0017.db"
        proc = _rodar(f"sqlite:///{banco}")
        assert proc.returncode == 0, (
            f"stdout:\n{proc.stdout}\nstderr:\n{proc.stderr}"
        )
        assert "OK" in proc.stdout

    def test_roundtrip_e_repetivel(self, tmp_path):
        """Dois bancos independentes dao exatamente o mesmo resultado."""
        for i in range(2):
            banco = tmp_path / f"repete_{i}.db"
            proc = _rodar(f"sqlite:///{banco}")
            assert proc.returncode == 0, (
                f"execucao {i}:\n{proc.stdout}\n{proc.stderr}"
            )


# ======================================================= unicidade via ORM


class TestUnicidadeViaOrm:
    """As UNIQUE existem no schema E rejeitam em runtime (commit do ORM)."""

    def test_cpf_cnpj_duplicado_levanta_integrity_error(
        self, db_session, criar_cliente
    ):
        criar_cliente("Primeiro", cpf_cnpj="12345678909")
        db_session.add(Cliente(nome="Segundo", cpf_cnpj="12345678909"))
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()
        assert db_session.query(Cliente).count() == 1

    def test_cpf_cnpj_nulo_nao_colidi(self, db_session, criar_cliente):
        """NULL nao e igual a NULL: clientes sem documento convivem."""
        criar_cliente("Sem doc A")
        criar_cliente("Sem doc B")
        assert db_session.query(Cliente).count() == 2

    def test_numero_processo_duplicado_levanta_integrity_error(
        self, db_session
    ):
        numero = gerar_numero_cnj(777)
        db_session.add(
            Caso(titulo="Caso A", cliente="Cliente A", numero_processo=numero)
        )
        db_session.commit()
        db_session.add(
            Caso(titulo="Caso B", cliente="Cliente B", numero_processo=numero)
        )
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()
        assert db_session.query(Caso).count() == 1

    def test_documento_token_duplicado_levanta_integrity_error(self, db_session):
        db_session.add(
            Assinatura(
                titulo="Procuracao 1",
                documento_token="tok-unico",
                status="ENVIADO",
                signatario_nome="Maria",
                pdf_sha256="0" * 64,
            )
        )
        db_session.commit()
        db_session.add(
            Assinatura(
                titulo="Procuracao 2",
                documento_token="tok-unico",
                status="ENVIADO",
                signatario_nome="Joao",
                pdf_sha256="1" * 64,
            )
        )
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()
        assert db_session.query(Assinatura).count() == 1

    def test_configuracao_do_escritorio_e_unica(self, db_session):
        """0016: so uma linha de configuracao (chave = 'unico')."""
        db_session.add(ConfiguracaoEscritorio())
        db_session.commit()
        db_session.add(ConfiguracaoEscritorio())
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()
        assert db_session.query(ConfiguracaoEscritorio).count() == 1


# ===================================================== constraints em runtime


class TestConstraintsEmRuntime:
    """FK e CHECK valem NA HORA do commit (nao so no DDL das migracoes)."""

    def test_fk_de_prazo_para_processo_inexistente_e_rejeitada(
        self, db_session, criar_caso
    ):
        caso = criar_caso()
        db_session.add(
            Prazo(
                caso_id=caso.id,
                processo_id=999_999,
                titulo="Prazo orfao",
                data_vencimento=date.today() + timedelta(days=5),
            )
        )
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()
        assert db_session.query(Prazo).count() == 0

    def test_check_de_periodo_rejeita_data_fim_antes_do_inicio(self, db_session):
        inicio = datetime(2026, 12, 10, 10, 0)
        fim = datetime(2026, 12, 10, 9, 0)
        db_session.add(
            Compromisso(titulo="Invertido", data_inicio=inicio, data_fim=fim)
        )
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()
        assert db_session.query(Compromisso).count() == 0

    def test_check_de_valor_causa_rejeita_negativo(self, db_session, criar_caso):
        caso = criar_caso()
        db_session.add(
            ProcessoJudicial(
                caso_id=caso.id,
                numero_processo=gerar_numero_cnj(555),
                valor_causa=Decimal("-5.00"),
            )
        )
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()
        assert db_session.query(ProcessoJudicial).count() == 0

    def test_valor_causa_zerado_e_aceito_pelo_check(self, db_session, criar_caso):
        """ck_processos_valor_causa e `>= 0` (o zero e valido)."""
        caso = criar_caso()
        db_session.add(
            ProcessoJudicial(
                caso_id=caso.id,
                numero_processo=gerar_numero_cnj(556),
                valor_causa=Decimal("0.00"),
            )
        )
        db_session.commit()
        assert db_session.query(ProcessoJudicial).count() == 1

    def test_pragma_foreign_keys_ativa_no_engine_de_teste(
        self, db_session, criar_caso
    ):
        """Insercao orfa direta (sem passar pelo service) ainda e bloqueada."""
        caso = criar_caso()
        db_session.add(
            Compromisso(
                caso_id=999_999,
                titulo="Compromisso orfao",
                data_inicio=datetime(2026, 12, 10, 9, 0),
                data_fim=datetime(2026, 12, 10, 10, 0),
            )
        )
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()
        assert caso.id is not None


# ========================================================== FK via API


class TestForeignKeyViaApi:
    """Referencia a inexistente nao cria linha nem estoura 500."""

    def test_prazo_com_caso_inexistente_recusa_e_nao_persiste(
        self, client, csrf_admin, db_session
    ):
        resp = client.post(
            "/api/prazos",
            headers={CSRF: csrf_admin},
            json={
                "caso_id": 999_999,
                "titulo": "Prazo fantasma",
                "data_vencimento": (date.today() + timedelta(days=3)).isoformat(),
            },
        )
        assert resp.status_code in (404, 422), resp.text
        assert db_session.query(Prazo).count() == 0

    def test_compromisso_com_processo_inexistente_recusa_e_nao_persiste(
        self, client, csrf_admin, db_session
    ):
        resp = client.post(
            "/api/compromissos",
            headers={CSRF: csrf_admin},
            json={
                "processo_id": 999_999,
                "titulo": "Audiencia fantasma",
                "tipo": "AUDIENCIA",
                "data_inicio": "2026-12-10T09:00:00",
                "data_fim": "2026-12-10T10:00:00",
            },
        )
        assert resp.status_code in (404, 422), resp.text
        assert db_session.query(Compromisso).count() == 0

    def test_cobranca_com_cliente_inexistente_recusa_e_nao_persiste(
        self, client, csrf_admin, db_session
    ):
        resp = client.post(
            "/api/financeiro/cobrancas",
            headers={CSRF: csrf_admin},
            json={
                "cliente_id": 999_999,
                "valor": "150.00",
                "vencimento": (date.today() + timedelta(days=10)).isoformat(),
                "forma": "PIX",
            },
        )
        assert resp.status_code in (404, 422), resp.text
        assert db_session.query(Cobranca).count() == 0

    def test_andamento_com_caso_inexistente_404_sem_linha(
        self, client, csrf_admin, db_session
    ):
        from app.models.andamento import Andamento

        resp = client.post(
            "/api/casos/999999/andamentos",
            headers={CSRF: csrf_admin},
            json={"titulo": "Andamento orfao"},
        )
        assert resp.status_code == 404, resp.text
        assert db_session.query(Andamento).count() == 0


# ==================================================== rollback transacional


class TestRollbackTransacional:
    def test_violacao_de_unique_nao_deixa_escrita_parcial(self, db_session):
        """Duas escritas na mesma transacao: a 2a falha e NADA grava."""
        db_session.add(Cliente(nome="Valido", cpf_cnpj="33333333333"))
        db_session.add(Cliente(nome="Invalido", cpf_cnpj="33333333333"))
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()
        assert db_session.query(Cliente).count() == 0

    def test_apos_rollback_a_sessao_continua_util(self, db_session, criar_cliente):
        criar_cliente("Antes", cpf_cnpj="44444444444")
        db_session.add(Cliente(nome="Dup", cpf_cnpj="44444444444"))
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()

        # a sessao nao ficou "envenenada": nova escrita valida passa
        depois = criar_cliente("Depois", cpf_cnpj="55555555555")
        db_session.expire_all()
        assert db_session.get(Cliente, depois.id) is not None
        assert db_session.query(Cliente).count() == 2


# ======================================================= remocao via API


class TestRemocaoViaApi:
    def test_deletar_documento_remove_a_linha(
        self, client, csrf_admin, db_session, criar_cliente
    ):
        cliente = criar_cliente("Cliente Doc")
        doc = Documento(titulo="Peticao", cliente_id=cliente.id)
        db_session.add(doc)
        db_session.commit()

        resp = client.delete(
            f"/api/documentos/{doc.id}", headers={CSRF: csrf_admin}
        )
        assert resp.status_code == 204, resp.text
        db_session.expire_all()
        assert db_session.get(Documento, doc.id) is None

    def test_deletar_assinatura_remove_a_linha(
        self, client, csrf_admin, db_session, criar_cliente, instalar_autentique
    ):
        cliente = criar_cliente("Cliente Ass")
        instalar_autentique(_aut_ok())
        assinatura = Assinatura(
            cliente_id=cliente.id,
            titulo="Procuracao",
            documento_token="tok-remocao",
            status="ENVIADO",
            signatario_nome=cliente.nome,
            pdf_sha256="0" * 64,
        )
        db_session.add(assinatura)
        db_session.commit()

        resp = client.delete(
            f"/api/assinaturas/{assinatura.id}", headers={CSRF: csrf_admin}
        )
        assert resp.status_code == 204, resp.text
        db_session.expire_all()
        assert db_session.get(Assinatura, assinatura.id) is None

    def test_deletar_assinatura_sem_token_limpa_local_sem_provedor(
        self, client, csrf_admin, db_session, criar_cliente
    ):
        """Sem documento_token o service limpa so o registro local."""
        cliente = criar_cliente("Cliente Sem Token")
        assinatura = Assinatura(
            cliente_id=cliente.id,
            titulo="Rascunho",
            documento_token=None,
            status="ERRO",
            signatario_nome=cliente.nome,
            pdf_sha256="1" * 64,
        )
        db_session.add(assinatura)
        db_session.commit()

        resp = client.delete(
            f"/api/assinaturas/{assinatura.id}", headers={CSRF: csrf_admin}
        )
        assert resp.status_code == 204, resp.text
        db_session.expire_all()
        assert db_session.get(Assinatura, assinatura.id) is None

    def test_deletar_evento_da_agenda_remove_a_linha(
        self, client, csrf_admin, db_session
    ):
        evento = EventoAgenda(
            titulo="Reuniao",
            tipo="REUNIAO",
            inicio=datetime(2026, 12, 10, 10, 0),
        )
        db_session.add(evento)
        db_session.commit()

        resp = client.delete(
            f"/api/agenda/eventos/{evento.id}", headers={CSRF: csrf_admin}
        )
        assert resp.status_code == 204, resp.text
        db_session.expire_all()
        assert db_session.get(EventoAgenda, evento.id) is None
