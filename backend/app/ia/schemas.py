"""Contratos de entrada e saida da IA (Pydantic).

Toda resposta que sai da IA passa por `Sugestao` antes de chegar ao
advogado: o modelo pode errar o formato, o servidor nao.
"""

import unicodedata
from enum import Enum
from typing import Literal, get_args

from pydantic import BaseModel, ConfigDict, Field, ValidationInfo, field_validator


class AreaIA(str, Enum):
    TRABALHISTA = "trabalhista"
    BANCARIO = "bancario"
    PREVIDENCIARIO = "previdenciario"
    GERAL = "geral"


class TarefaIA(str, Enum):
    RESUMO = "resumo"
    CONTESTACAO = "contestacao"
    REVISAR = "revisar"
    CONTINUAR = "continuar"
    LIVRE = "livre"  # qualquer outro pedido escrito pelo advogado


Categoria = Literal["digitacao", "gramatica", "formatacao", "estilo", "juridico", "tom", "risco", "conteudo"]
Severidade = Literal["info", "atencao", "critica"]
TipoSugestao = Literal["Trecho", "Resumo", "Revisão", "Aviso"]
AcaoSugestao = Literal["inserir", "substituir"]

# Rótulos aceitos em cada campo e o valor usado quando o modelo inventa outro.
_ROTULOS = {
    "categoria": (get_args(Categoria), "conteudo"),
    "severidade": (get_args(Severidade), "info"),
    "tipo": (get_args(TipoSugestao), "Trecho"),
    "acao": (get_args(AcaoSugestao), "inserir"),
}


def _sem_acento(texto: str) -> str:
    return unicodedata.normalize("NFD", texto).encode("ascii", "ignore").decode().strip().lower()

MAX_TEXTO_DOCUMENTO = 60_000
MAX_PEDIDO = 2_000
MAX_TEXTO_ANTES = 3_000


class SugerirRequest(BaseModel):
    """Pedido de sugestoes. `extra=forbid`: campos desconhecidos viram 422."""

    model_config = ConfigDict(extra="forbid")

    tarefa: TarefaIA
    pedido: str = Field(default="", max_length=MAX_PEDIDO)
    area: AreaIA | None = None
    tipo_peca: str | None = Field(default=None, max_length=80)
    caso_id: int | None = Field(default=None, ge=1)
    texto_documento: str = Field(default="", max_length=MAX_TEXTO_DOCUMENTO)
    # Dados do processo vinculado quando ele ainda nao existe no banco (ex.: processo so no front).
    contexto_processo: str = Field(default="", max_length=4_000)


class CompletarRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    texto_antes: str = Field(min_length=1, max_length=MAX_TEXTO_ANTES)
    area: AreaIA | None = None
    caso_id: int | None = Field(default=None, ge=1)


class Sugestao(BaseModel):
    """Uma sugestao da IA, ja validada e com HTML saneado."""

    model_config = ConfigDict(extra="ignore")

    id: str = ""
    titulo: str = Field(max_length=120)
    previa: str = Field(default="", max_length=400)
    html: str = Field(default="", max_length=20_000)
    tipo: TipoSugestao = "Trecho"
    acao: AcaoSugestao = "inserir"
    categoria: Categoria = "conteudo"
    severidade: Severidade = "info"
    trecho: str | None = Field(default=None, max_length=2_000)
    motivo: str | None = Field(default=None, max_length=500)
    verificar_fonte: bool = False

    @field_validator("categoria", "severidade", "tipo", "acao", mode="before")
    @classmethod
    def _rotulo_conhecido(cls, valor, info: ValidationInfo):
        """Modelos gratuitos às vezes escrevem "Formatação" ou inventam um rótulo. Um rótulo
        fora da lista vira o padrão do campo, em vez de derrubar a resposta inteira."""
        aceitos, padrao = _ROTULOS[info.field_name]
        if isinstance(valor, str):
            for opcao in aceitos:
                if _sem_acento(valor) == _sem_acento(opcao):
                    return opcao
        return padrao


class RespostaModelo(BaseModel):
    """O que o provedor devolve (antes das checagens de saida)."""

    model_config = ConfigDict(extra="ignore")

    perguntas: list[str] = Field(default_factory=list, max_length=3)
    sugestoes: list[Sugestao] = Field(default_factory=list, max_length=12)


class SugerirResponse(BaseModel):
    sugestoes: list[Sugestao]
    perguntas: list[str] = []
    avisos: list[str] = []
    versao_prompt: str
    provedor: str
    simulado: bool


class CompletarResponse(BaseModel):
    continuacao: str | None
    versao_prompt: str
    simulado: bool


class ChatMensagem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    papel: Literal["user", "assistant"]
    conteudo: str = Field(min_length=1, max_length=4_000)


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    mensagens: list[ChatMensagem] = Field(min_length=1, max_length=30)
    area: AreaIA | None = None
    tipo_peca: str | None = Field(default=None, max_length=80)
    caso_id: int | None = Field(default=None, ge=1)
    texto_documento: str = Field(default="", max_length=MAX_TEXTO_DOCUMENTO)
    contexto_processo: str = Field(default="", max_length=4_000)


class TranscricaoResponse(BaseModel):
    texto: str = Field(description="Texto falado no trecho; vazio quando não havia fala.")


class RespostaChatModelo(BaseModel):
    model_config = ConfigDict(extra="ignore")

    resposta: str = Field(default="", max_length=12_000)
    # Aceita mais do que mostra: validar_sugestoes corta no limite e avisa. Um teto aqui derrubaria a resposta.
    sugestoes: list[Sugestao] = Field(default_factory=list, max_length=30)


class ChatResponse(BaseModel):
    resposta: str
    sugestoes: list[Sugestao] = []
    avisos: list[str] = []
    versao_prompt: str
    provedor: str
    simulado: bool


class ArquivoControle(BaseModel):
    nome: str
    tamanho: int
    versao: str


class ControleIAResponse(BaseModel):
    """Visao somente leitura da 'pasta de controle' da IA (para o admin)."""

    provedor: str
    simulado: bool
    perfis: list[ArquivoControle]
    tarefas: list[ArquivoControle]
    exemplos: list[ArquivoControle] = []
