"""Endpoints da IA do escritorio.

Seguranca:
- exige sessao (cookie) e, por ser POST, o token CSRF (middleware em main.py);
- limite de uso por usuario (janela deslizante) para controlar custo e abuso;
- `caso_id` passa pelo MESMO escopo de visibilidade dos casos (404 se fora dele);
- o servidor nunca devolve o texto dos prompts, so o inventario (nome e versao).
"""

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_caso_service, get_current_user, require_admin
from app.config import get_settings
from app.database import get_db
from app.ia import carregador
from app.ia.provedores import obter_provedor
from app.ia.schemas import (
    ChatRequest,
    ChatResponse,
    CompletarRequest,
    CompletarResponse,
    ControleIAResponse,
    SugerirRequest,
    SugerirResponse,
    TranscricaoResponse,
)
from app.ia import voz
from app.ia.ner.schemas import EntidadeOut, EntidadesRequest, EntidadesResponse
from app.ia.ner.servico import ModeloIndisponivelError
from app.ia.ner.servico import obter_servico as obter_servico_ner
from app.ia.servico import IABloqueadaError, IAIndisponivelError, IAServico
from app.models.usuario import Usuario
from app.repositories.uso_ia_repository import UsoIARepository
from app.services.caso_service import CasoNaoEncontradoError, CasoService

router = APIRouter()
settings = get_settings()


def get_ia_servico(db: Session = Depends(get_db)) -> IAServico:
    return IAServico(provedor=obter_provedor(settings.ia_provedor), uso=UsoIARepository(db))


def _limitar(request: Request, usuario: Usuario, prefixo: str, limite: int, janela: int) -> None:
    request.app.state.limiter.check(f"{prefixo}:{usuario.id}", limite, janela)


def _caso_do_escopo(casos: CasoService, caso_id: int | None, usuario: Usuario):
    if caso_id is None:
        return None
    try:
        return casos.buscar(caso_id, usuario)
    except CasoNaoEncontradoError as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(exc))


@router.post("/sugerir", response_model=SugerirResponse, summary="Sugestoes da IA para o documento")
def sugerir(
    dados: SugerirRequest,
    request: Request,
    usuario: Usuario = Depends(get_current_user),
    servico: IAServico = Depends(get_ia_servico),
    casos: CasoService = Depends(get_caso_service),
) -> SugerirResponse:
    _limitar(request, usuario, "ia", settings.ia_limite_sugerir_hora, 3600)
    caso = _caso_do_escopo(casos, dados.caso_id, usuario)
    try:
        return servico.sugerir(dados, usuario, caso)
    except IABloqueadaError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc))
    except IAIndisponivelError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc))


@router.post("/chat", response_model=ChatResponse, summary="Chat conversacional com a IA sobre o documento")
def chat(
    dados: ChatRequest,
    request: Request,
    usuario: Usuario = Depends(get_current_user),
    servico: IAServico = Depends(get_ia_servico),
    casos: CasoService = Depends(get_caso_service),
) -> ChatResponse:
    _limitar(request, usuario, "ia", settings.ia_limite_sugerir_hora, 3600)
    caso = _caso_do_escopo(casos, dados.caso_id, usuario)
    try:
        return servico.chat(dados, usuario, caso)
    except IABloqueadaError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc))
    except IAIndisponivelError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc))


@router.post("/completar", response_model=CompletarResponse, summary="Continuacao de texto (autocompletar)")
def completar(
    dados: CompletarRequest,
    request: Request,
    usuario: Usuario = Depends(get_current_user),
    servico: IAServico = Depends(get_ia_servico),
    casos: CasoService = Depends(get_caso_service),
) -> CompletarResponse:
    _limitar(request, usuario, "ia-c", settings.ia_limite_completar_minuto, 60)
    caso = _caso_do_escopo(casos, dados.caso_id, usuario)
    try:
        return servico.completar(dados, usuario, caso)
    except IAIndisponivelError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc))


@router.post("/entidades", response_model=EntidadesResponse, summary="Entidades juridicas do texto (modelo treinado)")
def entidades(
    dados: EntidadesRequest,
    request: Request,
    usuario: Usuario = Depends(get_current_user),
) -> EntidadesResponse:
    """Acha pessoas, leis, decisoes, datas, locais e orgaos citados no texto.

    Privacidade: o texto so passa pelo modelo na memoria; NAO e gravado nem vai para log.
    """
    _limitar(request, usuario, "ner", 30, 60)
    ner = obter_servico_ner()
    try:
        achadas = ner.extrair(dados.texto)
    except ModeloIndisponivelError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc))
    saida = [
        EntidadeOut(tipo=e.tipo, texto=e.texto, inicio=e.inicio, fim=e.fim, confianca=round(e.confianca, 4), faixa=e.faixa)
        for e in achadas
    ]
    contagem: dict[str, int] = {}
    for e in saida:
        contagem[e.tipo] = contagem.get(e.tipo, 0) + 1
    return EntidadesResponse(entidades=saida, contagem=contagem, versao_modelo=ner.versao)


_TIPOS_WAV = {"audio/wav", "audio/x-wav", "audio/wave", "audio/vnd.wave"}


def get_transcritor() -> voz.TranscritorWhisper:
    return voz.obter_transcritor()


@router.post("/transcrever", response_model=TranscricaoResponse, summary="Transcreve um trecho de ditado (Whisper local)")
def transcrever(
    request: Request,
    audio: UploadFile = File(description="Trecho em WAV mono, 16 bits, 16 kHz (até 30 s)"),
    contexto: str = Form("", max_length=400, description="Fim do texto já ditado, para manter a coerência"),
    parcial: bool = Form(False, description="Prévia de um trecho ainda em fala (mais rápida, menos precisa)"),
    usuario: Usuario = Depends(get_current_user),
    transcritor: voz.TranscritorWhisper = Depends(get_transcritor),
) -> TranscricaoResponse:
    """Privacidade: o áudio é lido na memória e descartado; não é gravado nem vai para log."""
    if parcial:
        _limitar(request, usuario, "voz-parcial", settings.voz_parcial_limite_minuto, 60)
    else:
        _limitar(request, usuario, "voz", settings.voz_limite_minuto, 60)
    if (audio.content_type or "").split(";")[0].strip().lower() not in _TIPOS_WAV:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Envie o áudio em WAV.")
    dados = audio.file.read(voz.MAX_BYTES + 1)
    if len(dados) > voz.MAX_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, f"Cada trecho pode ter no máximo {voz.MAX_SEGUNDOS} segundos.")
    try:
        amostras = voz.ler_wav(dados)
    except voz.AudioInvalidoError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc))
    if not voz.tem_voz(amostras):
        return TranscricaoResponse(texto="")
    try:
        return TranscricaoResponse(texto=transcritor.transcrever(amostras, contexto, rapido=parcial))
    except voz.TranscricaoIndisponivelError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc))


@router.get("/controle",response_model=ControleIAResponse, summary="Arquivos de controle da IA (admin)")
def controle(_admin: Usuario = Depends(require_admin)) -> ControleIAResponse:
    """Inventario da pasta de controle: nome, tamanho e versao de cada perfil e tarefa."""
    provedor = obter_provedor(settings.ia_provedor)
    inv = carregador.inventario()
    return ControleIAResponse(provedor=provedor.nome, simulado=provedor.simulado, **inv)
