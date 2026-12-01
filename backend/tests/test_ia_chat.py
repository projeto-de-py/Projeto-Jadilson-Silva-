"""Chat do Assistente Jurídico: janela de contexto, revisão de texto e tolerância a respostas imperfeitas."""

import json

import pytest

from app.api.routes.ia import get_ia_servico
from app.ia.schemas import Sugestao
from app.ia.servico import JANELA_DO_CHAT, IAServico, _pede_revisao, _sem_repetir
from app.repositories.uso_ia_repository import UsoIARepository
from tests.conftest import PADRAO

CSRF = "X-CSRF-Token"
TEXTO_COM_ERROS = "<p>O autor autor ajuizou a ação  contra o banco.</p>"


class ProvedorFalso:
    """Devolve sempre a mesma resposta e guarda o último pedido para o teste conferir."""

    nome = "falso"
    simulado = False

    def __init__(self, resposta: dict | str):
        self.resposta = resposta
        self.ultimo_pedido = None

    def gerar(self, pedido):
        self.ultimo_pedido = pedido
        return self.resposta if isinstance(self.resposta, str) else json.dumps(self.resposta, ensure_ascii=False)


@pytest.fixture()
def usar_provedor(app, db_session):
    def _usar(provedor: ProvedorFalso) -> ProvedorFalso:
        app.dependency_overrides[get_ia_servico] = lambda: IAServico(provedor=provedor, uso=UsoIARepository(db_session))
        return provedor

    return _usar


def _conversar(client, csrf, mensagens, texto=""):
    corpo = {"mensagens": mensagens, "texto_documento": texto, "area": "bancario"}
    return client.post("/api/ia/chat", headers={CSRF: csrf}, json=corpo)


class TestJanelaDeContexto:
    def test_o_modelo_recebe_so_as_mensagens_mais_recentes(self, client, csrf_de, usar_provedor):
        provedor = usar_provedor(ProvedorFalso({"resposta": "ok", "sugestoes": []}))
        mensagens = [{"papel": "user" if i % 2 == 0 else "assistant", "conteudo": f"mensagem {i}"} for i in range(21)]
        assert _conversar(client, csrf_de(PADRAO), mensagens).status_code == 200
        historico = provedor.ultimo_pedido.historico
        assert len(historico) == JANELA_DO_CHAT
        assert "mensagem 20" in historico[-1]["content"]  # a última pergunta sempre vai
        assert not any("mensagem 0" in h["content"] for h in historico)  # a mais antiga ficou de fora


class TestRevisaoDeTexto:
    @pytest.mark.parametrize("pedido", ["Revise a grafia", "Corrija os erros do texto", "Ajuste a formatação ao padrão"])
    def test_reconhece_pedido_de_revisao(self, pedido):
        assert _pede_revisao(pedido)

    @pytest.mark.parametrize("pedido", ["O que ainda falta nesta peça?", "Resuma os pontos principais"])
    def test_pergunta_comum_nao_e_revisao(self, pedido):
        assert not _pede_revisao(pedido)

    def test_pedido_de_revisao_soma_a_revisao_objetiva(self, client, csrf_de, usar_provedor):
        usar_provedor(ProvedorFalso({"resposta": "Revisei o texto.", "sugestoes": []}))
        resp = _conversar(client, csrf_de(PADRAO), [{"papel": "user", "conteudo": "Revise a grafia"}], TEXTO_COM_ERROS)
        assert resp.status_code == 200
        categorias = {s["categoria"] for s in resp.json()["sugestoes"]}
        assert "digitacao" in categorias

    def test_pergunta_comum_nao_gera_alteracao_no_texto(self, client, csrf_de, usar_provedor):
        usar_provedor(ProvedorFalso({"resposta": "Faltam os pedidos.", "sugestoes": []}))
        resp = _conversar(client, csrf_de(PADRAO), [{"papel": "user", "conteudo": "O que ainda falta nesta peça?"}], TEXTO_COM_ERROS)
        assert resp.json()["sugestoes"] == []

    def test_mesmo_trecho_nao_aparece_duas_vezes(self):
        a = Sugestao(titulo="Palavra repetida", trecho="autor autor", acao="substituir")
        b = Sugestao(titulo="Corrigir repetição", trecho="Autor  autor", acao="substituir")
        assert len(_sem_repetir([a, b])) == 1


class TestRespostaImperfeitaDoModelo:
    def test_rotulo_inventado_nao_derruba_a_resposta(self, client, csrf_de, usar_provedor):
        sugestao = {"titulo": "Título como h2", "html": "<h2>I – DOS FATOS</h2>", "categoria": "Formatação", "severidade": "média", "acao": "substituir", "trecho": "I - DOS FATOS"}
        usar_provedor(ProvedorFalso({"resposta": "Padronizei os títulos.", "sugestoes": [sugestao]}))
        dados = _conversar(client, csrf_de(PADRAO), [{"papel": "user", "conteudo": "Ajuste os títulos"}]).json()
        assert dados["resposta"] == "Padronizei os títulos."
        assert dados["sugestoes"][0]["categoria"] == "formatacao"
        assert dados["sugestoes"][0]["severidade"] == "info"

    def test_json_cortado_no_meio_mostra_so_o_texto_da_resposta(self, client, csrf_de, usar_provedor):
        # Caso real: o modelo reescreveu a qualificação inteira e a saída acabou no limite de tokens.
        cortado = (
            '{ "resposta": "Atualizei a qualificação do reclamante com as informações fornecidas: '
            'nacionalidade paraguaia.\\nMantive os placeholders.", "sugestoes": [ { "titulo": '
            '"Qualificação do reclamante", "html": "<p>EXCELENTÍSSIMO(A) SENHOR(A) DOUTOR(A) JUIZ(A) DA 1ª VARA'
        )
        usar_provedor(ProvedorFalso(cortado))
        dados = _conversar(client, csrf_de(PADRAO), [{"papel": "user", "conteudo": "Atualize a qualificação"}]).json()
        assert dados["resposta"] == "Atualizei a qualificação do reclamante com as informações fornecidas: nacionalidade paraguaia.\nMantive os placeholders."
        assert "{" not in dados["resposta"]
        assert dados["sugestoes"] == []
        assert any("incompleta" in aviso for aviso in dados["avisos"])

    def test_json_com_texto_antes_e_quebra_de_linha_crua_e_lido(self, client, csrf_de, usar_provedor):
        bruto = 'Claro! Segue:\n{"resposta": "Primeira linha.\nSegunda linha.", "sugestoes": []}\nEspero ter ajudado.'
        usar_provedor(ProvedorFalso(bruto))
        dados = _conversar(client, csrf_de(PADRAO), [{"papel": "user", "conteudo": "Oi"}]).json()
        assert dados["resposta"] == "Primeira linha.\nSegunda linha."

    def test_sugestao_fora_do_formato_e_descartada_sem_derrubar_as_outras(self, client, csrf_de, usar_provedor):
        boa = {"titulo": "Crase", "html": "<p>à presença</p>", "trecho": "a presença", "acao": "substituir"}
        ruim = {"titulo": "Trecho enorme", "html": "<p>x</p>", "trecho": "x" * 5000, "acao": "substituir"}
        usar_provedor(ProvedorFalso({"resposta": "Corrigi dois pontos.", "sugestoes": [boa, ruim]}))
        dados = _conversar(client, csrf_de(PADRAO), [{"papel": "user", "conteudo": "Melhore"}]).json()
        assert dados["resposta"] == "Corrigi dois pontos."
        assert [s["titulo"] for s in dados["sugestoes"]] == ["Crase"]
        assert any("descartada" in aviso for aviso in dados["avisos"])

    def test_texto_livre_vira_a_propria_resposta(self, client, csrf_de, usar_provedor):
        usar_provedor(ProvedorFalso("Faltam o valor da causa e os pedidos."))
        dados = _conversar(client, csrf_de(PADRAO), [{"papel": "user", "conteudo": "O que falta?"}]).json()
        assert dados["resposta"] == "Faltam o valor da causa e os pedidos."
        assert dados["avisos"] == []

    def test_muitas_sugestoes_sao_cortadas_com_aviso_em_vez_de_virar_texto_cru(self, client, csrf_de, usar_provedor):
        sugestoes = [{"titulo": f"Ajuste {i}", "html": f"<p>novo {i}</p>", "trecho": f"velho {i}", "acao": "substituir"} for i in range(12)]
        usar_provedor(ProvedorFalso({"resposta": "Encontrei 12 pontos.", "sugestoes": sugestoes}))
        dados = _conversar(client, csrf_de(PADRAO), [{"papel": "user", "conteudo": "Melhore o texto"}]).json()
        assert dados["resposta"] == "Encontrei 12 pontos."
        assert len(dados["sugestoes"]) == 8
        assert any("primeiras" in aviso for aviso in dados["avisos"])
