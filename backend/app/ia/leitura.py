"""Leitura tolerante da saída do modelo: o JSON pode vir cercado, cortado no meio ou nem ser JSON."""

import json
import re

from pydantic import ValidationError

from app.ia.schemas import RespostaChatModelo, Sugestao

LIMITE_DA_RESPOSTA = 12_000
LIMITE_DE_SUGESTOES = 30
_CAMPO_RESPOSTA = re.compile(r'"resposta"\s*:\s*"((?:[^"\\]|\\.)*)("?)', re.DOTALL)
_AVISO_CORTADA = "A resposta da IA veio incompleta e as alterações foram descartadas. Peça de novo, de preferência por partes."
_RESPOSTA_PADRAO = "Não consegui montar a resposta desta vez. Tente de novo."


def extrair_json(bruto: str) -> dict:
    """Acha o objeto JSON mesmo com cerca de código ou texto antes/depois dele.

    strict=False aceita quebra de linha crua dentro das strings, comum nos modelos gratuitos.
    """
    texto = re.sub(r"^```(?:json)?\s*|\s*```$", "", bruto.strip(), flags=re.IGNORECASE)
    inicio, fim = texto.find("{"), texto.rfind("}")
    if inicio == -1 or fim <= inicio:
        raise ValueError("sem objeto JSON")
    dados = json.loads(texto[inicio : fim + 1], strict=False)
    if not isinstance(dados, dict):
        raise ValueError("JSON não é um objeto")
    return dados


def _resposta_de_json_quebrado(bruto: str) -> str | None:
    """Recupera o texto de "resposta" de um JSON cortado no meio (limite de tokens do modelo)."""
    achado = _CAMPO_RESPOSTA.search(bruto)
    if not achado:
        return None
    conteudo = achado.group(1)
    if conteudo.endswith("\\"):  # cortou no meio de um escape
        conteudo = conteudo[:-1]
    try:
        return json.loads(f'"{conteudo}"', strict=False).strip()
    except ValueError:
        return conteudo.replace('\\"', '"').replace("\\n", "\n").strip()


def _validar_sugestoes(brutas) -> tuple[list[Sugestao], int]:
    """Valida cada sugestão sozinha. Devolve as boas e quantas foram descartadas."""
    sugestoes, descartadas = [], 0
    for item in brutas if isinstance(brutas, list) else []:
        try:
            sugestoes.append(Sugestao.model_validate(item))
        except ValidationError:
            descartadas += 1
    return sugestoes, descartadas


def _aviso_de_descartadas(descartadas: int) -> str:
    if descartadas == 1:
        return "1 alteração sugerida veio fora do formato e foi descartada."
    return f"{descartadas} alterações sugeridas vieram fora do formato e foram descartadas."


def ler_resposta_chat(bruto: str) -> tuple[RespostaChatModelo, list[str]]:
    """Converte a saída do modelo em resposta + sugestões, sem nunca mostrar JSON cru ao advogado.

    - JSON válido: cada sugestão é validada sozinha; uma fora do formato é descartada com aviso,
      em vez de derrubar a resposta inteira.
    - JSON cortado: aproveita o texto de "resposta" e avisa que as alterações se perderam.
    - Texto livre (o modelo ignorou o formato): vira a própria resposta.
    """
    try:
        dados = extrair_json(bruto)
    except ValueError:
        if not bruto.lstrip().startswith(("{", "```")):
            return RespostaChatModelo(resposta=bruto.strip()[:LIMITE_DA_RESPOSTA]), []
        recuperada = _resposta_de_json_quebrado(bruto) or _RESPOSTA_PADRAO
        return RespostaChatModelo(resposta=recuperada[:LIMITE_DA_RESPOSTA]), [_AVISO_CORTADA]

    resposta = dados.get("resposta")
    resposta = resposta.strip() if isinstance(resposta, str) else ""
    sugestoes, descartadas = _validar_sugestoes(dados.get("sugestoes"))
    avisos = [_aviso_de_descartadas(descartadas)] if descartadas else []
    if not resposta:
        resposta = "Marquei as alterações no documento." if sugestoes else _RESPOSTA_PADRAO
    return RespostaChatModelo(resposta=resposta[:LIMITE_DA_RESPOSTA], sugestoes=sugestoes[:LIMITE_DE_SUGESTOES]), avisos
