"""AutentiqueService: o cliente precisa montar as chamadas sem quebrar (antes dava 500)."""

import base64

import httpx
import pytest

from app.integrations.erros import IntegracaoErro
from app.services.autentique import AutentiqueService

PDF = base64.b64encode(b"%PDF-1.4 teste").decode()


def _servico(resposta: httpx.Response, vistos: list | None = None) -> AutentiqueService:
    def tratar(request: httpx.Request) -> httpx.Response:
        if vistos is not None:
            vistos.append(request)
        return resposta

    http = httpx.Client(transport=httpx.MockTransport(tratar))
    return AutentiqueService(token="token-de-teste", http=http)


def _criar(servico: AutentiqueService) -> dict:
    return servico.criar_documento(
        nome="Contrato",
        pdf_base64=PDF,
        signatario_nome="Maria",
        signatario_email="maria@exemplo.com",
        signatario_telefone=None,
    )


def test_criar_documento_envia_multipart_com_token_e_devolve_o_link():
    vistos: list[httpx.Request] = []
    corpo = {
        "data": {
            "createDocument": {
                "id": "doc-1",
                "signatures": [{"public_id": "sig-1", "link": {"short_link": "https://assina.exemplo/abc"}}],
            }
        }
    }
    resultado = _criar(_servico(httpx.Response(200, json=corpo), vistos))

    assert resultado == {"token": "doc-1", "link": "https://assina.exemplo/abc", "signer_token": "sig-1"}
    assert vistos[0].headers["Authorization"] == "Bearer token-de-teste"
    assert vistos[0].headers["Content-Type"].startswith("multipart/form-data")


def test_consultar_documento_usa_o_token_e_nao_quebra():
    vistos: list[httpx.Request] = []
    corpo = {"data": {"document": {"id": "doc-1", "signatures": []}}}
    _servico(httpx.Response(200, json=corpo), vistos).consultar_documento("doc-1")
    assert vistos[0].headers["Authorization"] == "Bearer token-de-teste"


def test_excluir_documento_envia_a_mutation_com_o_id():
    vistos: list[httpx.Request] = []
    _servico(httpx.Response(200, json={"data": {"deleteDocument": True}}), vistos).excluir_documento("doc-1")
    corpo = vistos[0].read().decode()
    assert "deleteDocument" in corpo and "doc-1" in corpo
    assert vistos[0].headers["Authorization"] == "Bearer token-de-teste"


def test_excluir_documento_sem_confirmacao_vira_erro():
    with pytest.raises(IntegracaoErro):
        _servico(httpx.Response(200, json={"data": {"deleteDocument": False}})).excluir_documento("doc-1")


def test_excluir_documento_com_erro_graphql_vira_erro():
    resposta = httpx.Response(200, json={"errors": [{"message": "Sem permissao"}]})
    with pytest.raises(IntegracaoErro, match="Sem permissao"):
        _servico(resposta).excluir_documento("doc-1")


@pytest.mark.parametrize("codigo", [401, 403])
def test_credencial_recusada_vira_erro_de_integracao_claro(codigo):
    with pytest.raises(IntegracaoErro) as erro:
        _criar(_servico(httpx.Response(codigo, json={})))
    assert erro.value.status == codigo
    assert "credenciais" in erro.value.mensagem


def test_erro_graphql_vira_erro_de_integracao():
    resposta = httpx.Response(200, json={"errors": [{"message": "Documento invalido"}]})
    with pytest.raises(IntegracaoErro, match="Documento invalido"):
        _criar(_servico(resposta))
