"""Bateria de testes de VALIDAÇÃO (backend).

Gaps em relacao a test_fase1..7/test_validacao (que cobram CPF/CNPJ e muitos
422 pontuais):

- CNJ pela API: digitos verificadores (modulo 97), tamanhos 19/21, todos
  iguais, aceite de mascara/espacos e normalizacao no processo criado;
- Decimal de valor_causa/cobranca (item #6 do backlog): negativo, zero,
  precisao de 3 casas, estouro de max_digits e texto nao numerico;
- datas: periodo de compromisso invertido (service + CHECK) e datas
  malformadas em prazo/compromisso;
- limites de tamanho nas 4 pontas (caso, prazo, andamento, documento);
- enums fora do dominio em casos, prazos e compromissos.

Rodagem: `& ".\\.venv\\Scripts\\python.exe" -m pytest tests/test_bateria_validacao.py -q`
"""

from datetime import date, timedelta

import pytest

from app.core.validacao import eh_cnj
from tests.conftest import gerar_numero_cnj

CSRF = "X-CSRF-Token"

HOJE = date.today()
AMANHA = HOJE + timedelta(days=1)


def _corromper_cnj(numero: str) -> str:
    """Quebra o DV do CNJ mantendo o resto (20 digitos, modulo 97 invalido)."""
    digitos = numero.replace(".", "").replace("-", "")
    assert len(digitos) == 20
    dd = int(digitos[7:9])
    novo_dd = (dd + 1) % 100
    corrompido = digitos[:7] + f"{novo_dd:02d}" + digitos[9:]
    assert not eh_cnj(corrompido), "corromper nao invalidou o CNJ"
    return f"{corrompido[:7]}-{corrompido[7:9]}.{corrompido[9:13]}.{corrompido[13]}.{corrompido[14:16]}.{corrompido[16:]}"


# ==================================================== CNJ pela API


class TestCnjPelaApi:
    def _criar_processo(self, client, csrf, caso_id, **dados):
        return client.post(
            f"/api/casos/{caso_id}/processos",
            headers={CSRF: csrf},
            json=dados,
        )

    def test_numero_valido_201(self, client, csrf_admin, criar_caso):
        caso = criar_caso()
        numero = gerar_numero_cnj(101)
        resp = self._criar_processo(
            client, csrf_admin, caso.id, numero_processo=numero
        )
        assert resp.status_code == 201, resp.text
        assert resp.json()["numero_processo"] == numero.replace(".", "").replace("-", "")

    def test_digito_verificador_errado_422(self, client, csrf_admin, criar_caso):
        caso = criar_caso()
        invalido = _corromper_cnj(gerar_numero_cnj(102))
        resp = self._criar_processo(
            client, csrf_admin, caso.id, numero_processo=invalido
        )
        assert resp.status_code == 422, resp.text

    @pytest.mark.parametrize(
        "numero,descricao",
        [
            ("0000001352026826010", "19 digitos"),
            ("000000135202682601000", "21 digitos"),
            ("1" * 20, "todos iguais"),
            ("0000000-00.0000.0.00.0000", "todos zeros"),
            ("abcdefghij0123456789", "com letras"),
            ("", "vazio"),
        ],
    )
    def test_formatos_invalidos_422(
        self, client, csrf_admin, criar_caso, numero, descricao
    ):
        caso = criar_caso()
        resp = self._criar_processo(
            client, csrf_admin, caso.id, numero_processo=numero
        )
        assert resp.status_code == 422, f"{descricao}: {resp.text}"

    @pytest.mark.parametrize(
        "formatado",
        [
            "{ mascara CNJ }",
            "{ com espacos }",
            "{ com barras }",
        ],
        ids=["mascara", "espacos", "barras"],
    )
    def test_formatos_alternativos_sao_normalizados(
        self, client, csrf_admin, criar_caso, formatado
    ):
        caso = criar_caso()
        limpo = gerar_numero_cnj(103)
        digitos = limpo.replace(".", "").replace("-", "")
        if formatado == "{ mascara CNJ }":
            entrada = limpo
        elif formatado == "{ com espacos }" :
            entrada = " ".join(
                [digitos[:7], digitos[7:9], digitos[9:13], digitos[13],
                 digitos[14:16], digitos[16:]]
            )
        else:
            entrada = "/".join(
                [digitos[:7], digitos[7:9], digitos[9:13], digitos[13],
                 digitos[14:16], digitos[16:]]
            )

        resp = self._criar_processo(
            client, csrf_admin, caso.id, numero_processo=entrada
        )
        assert resp.status_code == 201, resp.text
        assert resp.json()["numero_processo"] == digitos

    def test_caso_nao_valida_cnj_legado_no_espelho(
        self, client, csrf_admin, criar_cliente
    ):
        """Documenta o design: casos guarda o numero FORMATADO sem validar;
        a validacao CNJ acontece ao vincular o processo judicial."""
        cliente = criar_cliente()
        resp = client.post(
            "/api/casos",
            headers={CSRF: csrf_admin},
            json={"titulo": "Caso Legado", "cliente_id": cliente.id,
                  "numero_processo": "123"},
        )
        assert resp.status_code in (200, 201), resp.text

    def test_processo_duplicado_em_outro_caso_409(
        self, client, csrf_admin, criar_caso
    ):
        numero = gerar_numero_cnj(104)
        caso_a = criar_caso()
        caso_b = criar_caso()
        resp = self._criar_processo(
            client, csrf_admin, caso_a.id, numero_processo=numero
        )
        assert resp.status_code == 201, resp.text
        resp = self._criar_processo(
            client, csrf_admin, caso_b.id, numero_processo=numero
        )
        assert resp.status_code == 409, resp.text


# ==================================================== Decimal / valor_causa


class TestDecimalValorCausa:
    def _criar(self, client, csrf, caso_id, valor_causa):
        numero = gerar_numero_cnj(200)
        return client.post(
            f"/api/casos/{caso_id}/processos",
            headers={CSRF: csrf},
            json={"numero_processo": numero, "valor_causa": valor_causa},
        )

    @pytest.mark.parametrize(
        "valor,descricao",
        [
            ("-0.01", "negativo"),
            ("0.001", "precisao de 3 casas"),
            ("99999999999999.99", "estoura max_digits=14"),
            ("abc", "texto nao numerico"),
            ("12,50", "virgula brasileira sem ser aceita"),
        ],
    )
    def test_valores_invalidos_422(
        self, client, csrf_admin, criar_caso, valor, descricao
    ):
        caso = criar_caso()
        resp = self._criar(client, csrf_admin, caso.id, valor)
        assert resp.status_code == 422, f"{descricao}: {resp.text}"

    @pytest.mark.parametrize(
        "valor,descricao",
        [
            ("0", "zero ge=0"),
            ("0.00", "zero com casas"),
            ("123456789012.34", "maximo com 12 inteiros + 2 decimais"),
            ("150.5", "comum"),
            ("1e5", "notacao cientifica normalizada"),
        ],
    )
    def test_valores_validos_201(
        self, client, csrf_admin, criar_caso, valor, descricao
    ):
        caso = criar_caso()
        resp = self._criar(client, csrf_admin, caso.id, valor)
        assert resp.status_code == 201, f"{descricao}: {resp.text}"
        devolvido = resp.json()["valor_causa"]
        assert float(devolvido) == float(valor)

    def test_cobranca_valor_zero_ou_negativo_422(self, client, csrf_admin, criar_cliente):
        cliente = criar_cliente()
        base = {
            "cliente_id": cliente.id,
            "vencimento": AMANHA.isoformat(),
            "forma": "PIX",
        }
        for valor in ("0", "-10.00"):
            resp = client.post(
                "/api/financeiro/cobrancas",
                headers={CSRF: csrf_admin},
                json={**base, "valor": valor},
            )
            assert resp.status_code == 422, f"valor={valor}: {resp.text}"


# ==================================================== datas


class TestValidacaoDeDatas:
    def _compromisso(self, client, csrf, **dados):
        corpo = {
            "titulo": "Audiencia de instrucao",
            "tipo": "AUDIENCIA",
            "data_inicio": f"{AMANHA.isoformat()}T09:00:00",
            "data_fim": f"{AMANHA.isoformat()}T10:00:00",
            **dados,
        }
        return client.post(
            "/api/compromissos", headers={CSRF: csrf}, json=corpo
        )

    @pytest.mark.parametrize(
        "inicio,fim,descricao",
        [
            ("T10:00:00", "T09:00:00", "fim antes do inicio"),
            ("T09:00:00", "T09:00:00", "fim igual ao inicio"),
        ],
    )
    def test_periodo_invertido_422(
        self, client, csrf_admin, inicio, fim, descricao
    ):
        resp = self._compromisso(
            client, csrf_admin,
            data_inicio=f"{AMANHA.isoformat()}{inicio}",
            data_fim=f"{AMANHA.isoformat()}{fim}",
        )
        assert resp.status_code == 422, f"{descricao}: {resp.text}"

    @pytest.mark.parametrize(
        "campo,valor",
        [
            ("data_inicio", "amanha as 9"),
            ("data_fim", "32/13/2026"),
            ("data_inicio", ""),
        ],
    )
    def test_datetime_malformado_422(self, client, csrf_admin, campo, valor):
        resp = self._compromisso(client, csrf_admin, **{campo: valor})
        assert resp.status_code == 422, f"{campo}={valor!r}: {resp.text}"

    @pytest.mark.parametrize(
        "valor,descricao",
        [
            ("32/13/2026", "data impossivel"),
            ("2026-13-01", "mes 13"),
            ("", "vazia"),
            ("amanha", "texto"),
        ],
    )
    def test_prazo_data_vencimento_malformada_422(
        self, client, csrf_admin, criar_caso, valor, descricao
    ):
        caso = criar_caso()
        resp = client.post(
            "/api/prazos",
            headers={CSRF: csrf_admin},
            json={
                "caso_id": caso.id,
                "titulo": "Prazo com data ruim",
                "data_vencimento": valor,
            },
        )
        assert resp.status_code == 422, f"{descricao}: {resp.text}"

    def test_prazo_com_data_valida_201(self, client, csrf_admin, criar_caso):
        caso = criar_caso()
        resp = client.post(
            "/api/prazos",
            headers={CSRF: csrf_admin},
            json={
                "caso_id": caso.id,
                "titulo": "Prazo valido",
                "data_vencimento": AMANHA.isoformat(),
            },
        )
        assert resp.status_code in (200, 201), resp.text


# ==================================================== limites de tamanho


class TestLimitesDeTamanho:
    def _caso_com_titulo(self, client, csrf, cliente_id, titulo):
        return client.post(
            "/api/casos",
            headers={CSRF: csrf},
            json={"titulo": titulo, "cliente_id": cliente_id},
        )

    @pytest.mark.parametrize(
        "tamanho,esperado",
        [(200, "aceito"), (201, "rejeitado")],
    )
    def test_titulo_de_caso_limite_200(
        self, client, csrf_admin, criar_cliente, tamanho, esperado
    ):
        cliente = criar_cliente()
        resp = self._caso_com_titulo(
            client, csrf_admin, cliente.id, "T" * tamanho
        )
        if esperado == "aceito":
            assert resp.status_code in (200, 201), resp.text
        else:
            assert resp.status_code == 422, resp.text

    @pytest.mark.parametrize(
        "tamanho,esperado",
        [(160, "aceito"), (161, "rejeitado")],
    )
    def test_titulo_de_prazo_limite_160(
        self, client, csrf_admin, criar_caso, tamanho, esperado
    ):
        caso = criar_caso()
        resp = client.post(
            "/api/prazos",
            headers={CSRF: csrf_admin},
            json={
                "caso_id": caso.id,
                "titulo": "P" * tamanho,
                "data_vencimento": AMANHA.isoformat(),
            },
        )
        if esperado == "aceito":
            assert resp.status_code in (200, 201), resp.text
        else:
            assert resp.status_code == 422, resp.text

    @pytest.mark.parametrize(
        "tamanho,esperado",
        [(2, "rejeitado"), (3, "aceito"), (161, "rejeitado")],
    )
    def test_titulo_de_andamento_limite(
        self, client, csrf_admin, criar_caso, tamanho, esperado
    ):
        caso = criar_caso()
        resp = client.post(
            f"/api/casos/{caso.id}/andamentos",
            headers={CSRF: csrf_admin},
            json={"titulo": "A" * tamanho},
        )
        if esperado == "aceito":
            assert resp.status_code in (200, 201), resp.text
        else:
            assert resp.status_code == 422, resp.text

    @pytest.mark.parametrize(
        "tamanho,esperado",
        [(200, "aceito"), (201, "rejeitado")],
    )
    def test_titulo_de_documento_limite(
        self, client, csrf_admin, tamanho, esperado
    ):
        resp = client.post(
            "/api/documentos",
            headers={CSRF: csrf_admin},
            json={"titulo": "D" * tamanho, "html": "<p>x</p>"},
        )
        if esperado == "aceito":
            assert resp.status_code in (200, 201), resp.text
        else:
            assert resp.status_code == 422, resp.text


# ==================================================== enums


class TestEnumsInvalidos:
    def test_caso_status_fora_do_dominio_422(self, client, csrf_admin, criar_cliente):
        cliente = criar_cliente()
        for campo, valor in (
            ("status", "XYZ"),
            ("prioridade", "ALTISSIMA"),
            ("area", "OUTRA_AREA"),
            ("tipo_demanda", "QUALQUER"),
        ):
            resp = client.post(
                "/api/casos",
                headers={CSRF: csrf_admin},
                json={
                    "titulo": f"Caso {campo}",
                    "cliente_id": cliente.id,
                    campo: valor,
                },
            )
            assert resp.status_code == 422, f"{campo}={valor}: {resp.text}"

    def test_prazo_tipo_e_prioridade_fora_do_dominio_422(
        self, client, csrf_admin, criar_caso
    ):
        caso = criar_caso()
        for campo, valor in (("tipo", "QUALQUER"), ("prioridade", "ALTISSIMA")):
            resp = client.post(
                "/api/prazos",
                headers={CSRF: csrf_admin},
                json={
                    "caso_id": caso.id,
                    "titulo": "Prazo enum",
                    "data_vencimento": AMANHA.isoformat(),
                    campo: valor,
                },
            )
            assert resp.status_code == 422, f"{campo}={valor}: {resp.text}"

    def test_compromisso_tipo_fora_do_dominio_422(self, client, csrf_admin):
        resp = client.post(
            "/api/compromissos",
            headers={CSRF: csrf_admin},
            json={
                "titulo": "Compromisso enum",
                "tipo": "XPTO",
                "data_inicio": f"{AMANHA.isoformat()}T09:00:00",
                "data_fim": f"{AMANHA.isoformat()}T10:00:00",
            },
        )
        assert resp.status_code == 422, resp.text

    def test_processo_status_fora_do_dominio_422(
        self, client, csrf_admin, criar_caso
    ):
        caso = criar_caso()
        resp = client.post(
            f"/api/casos/{caso.id}/processos",
            headers={CSRF: csrf_admin},
            json={
                "numero_processo": gerar_numero_cnj(301),
                "status": "INVENTADO",
            },
        )
        assert resp.status_code == 422, resp.text
