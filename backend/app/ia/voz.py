"""Ditado por voz: transcrição com Whisper (faster-whisper) rodando no próprio servidor.

Funciona em qualquer navegador, porque não depende do reconhecimento de voz do navegador
(o Brave, por exemplo, não tem). O navegador grava, corta a fala em trechos nas pausas e manda
cada trecho em WAV mono 16 kHz.

Privacidade (LGPD): o áudio é lido na memória e descartado. Não é gravado em disco, não vai para
log e não sai do servidor. O modelo é baixado uma única vez do Hugging Face e fica em cache local.

O recurso é opcional: sem o pacote `faster-whisper` instalado, a transcrição responde 503 e o
restante da API funciona normalmente.
"""

from __future__ import annotations

import io
import logging
import re
import sys
import threading
import types
import unicodedata
import wave

import numpy as np

log = logging.getLogger(__name__)

TAXA_DE_AMOSTRAGEM = 16_000
MAX_SEGUNDOS = 30
MAX_BYTES = MAX_SEGUNDOS * TAXA_DE_AMOSTRAGEM * 2 + 1024  # PCM 16 bits + cabeçalho

# Abaixo desta energia (RMS, escala 0..1) o trecho é silêncio ou ruído de fundo: não vai ao modelo.
# Com silêncio, o Whisper costuma inventar frases como "Obrigado." ou créditos de legenda.
_RMS_MINIMO = 0.006

# Frases que o Whisper alucina em trechos sem fala (vêm dos dados de treino, de legendas de vídeo).
_ALUCINACOES = re.compile(
    r"legendas? (pela|por)|amara\.org|inscreva-se|obrigad[oa] por assistir|tchau,? tchau|"
    r"^(obrigad[oa]|tchau)[.!…]*$|^[.…!?\s]+$"
)

# Vocabulário que ajuda o modelo a acertar termos jurídicos e a pontuar como numa peça.
_PROMPT_BASE = (
    "Ditado de uma peça jurídica em português do Brasil. Excelentíssimo Senhor Doutor Juiz de Direito "
    "da Vara Cível, Vara do Trabalho, reclamante, reclamada, INSS, Código de Defesa do Consumidor, "
    "art. 5º, § 1º, inciso II."
)


class TranscricaoIndisponivelError(RuntimeError):
    """O servidor não tem o Whisper instalado ou o modelo não pôde ser carregado."""


class AudioInvalidoError(ValueError):
    """O arquivo não é um WAV mono 16 kHz de 16 bits dentro do tamanho aceito."""


def ler_wav(dados: bytes) -> np.ndarray:
    """Valida o WAV e devolve as amostras em float32 (-1..1)."""
    try:
        with wave.open(io.BytesIO(dados), "rb") as arquivo:
            canais, largura, taxa, quadros = (
                arquivo.getnchannels(),
                arquivo.getsampwidth(),
                arquivo.getframerate(),
                arquivo.getnframes(),
            )
            if canais != 1 or largura != 2 or taxa != TAXA_DE_AMOSTRAGEM:
                raise AudioInvalidoError("O áudio precisa ser WAV mono, 16 bits, 16 kHz.")
            if quadros > MAX_SEGUNDOS * TAXA_DE_AMOSTRAGEM:
                raise AudioInvalidoError(f"Cada trecho pode ter no máximo {MAX_SEGUNDOS} segundos.")
            bruto = arquivo.readframes(quadros)
    except (wave.Error, EOFError) as exc:
        raise AudioInvalidoError("O arquivo enviado não é um WAV válido.") from exc
    return np.frombuffer(bruto, dtype="<i2").astype(np.float32) / 32768.0


def tem_voz(amostras: np.ndarray) -> bool:
    """Descarta trechos vazios ou só com ruído antes de gastar tempo do modelo."""
    if amostras.size < TAXA_DE_AMOSTRAGEM // 4:  # menos de 250 ms
        return False
    return float(np.sqrt(np.mean(np.square(amostras)))) >= _RMS_MINIMO


def _sem_acento(texto: str) -> str:
    return unicodedata.normalize("NFD", texto).encode("ascii", "ignore").decode().lower()


def limpar_transcricao(texto: str) -> str:
    """Junta espaços e remove frases que o modelo inventa quando quase não há fala."""
    texto = re.sub(r"\s+", " ", texto).strip()
    if not texto or _ALUCINACOES.search(_sem_acento(texto).strip()):
        return ""
    return texto


def _importar_whisper():
    """Importa o faster-whisper sem exigir o pacote `av`.

    O `av` só decodifica arquivos compactados (mp3, webm...). Aqui o áudio já chega em WAV e vira
    numpy antes de chegar ao modelo, então ele nunca é usado. Ele também não tem versão pronta
    para todo Python (no 3.15 falha ao compilar). Quando estiver instalado, é usado normalmente.
    """
    try:
        import av  # noqa: F401
    except ImportError:
        sys.modules.setdefault("av", types.ModuleType("av"))
    try:
        from faster_whisper import WhisperModel
    except ImportError as exc:
        raise TranscricaoIndisponivelError(
            "A transcrição de voz não está instalada no servidor (pacote faster-whisper)."
        ) from exc
    return WhisperModel


class TranscritorWhisper:
    """Carrega o modelo na primeira transcrição e o reutiliza entre pedidos."""

    def __init__(self, modelo: str, dispositivo: str = "cpu", computacao: str = "int8"):
        self.nome_modelo = modelo
        self.dispositivo = dispositivo
        self.computacao = computacao
        self._modelo = None
        self._trava = threading.Lock()

    def _carregar(self):
        if self._modelo is None:
            WhisperModel = _importar_whisper()
            try:
                log.info("Carregando o modelo Whisper '%s' (a primeira vez baixa os arquivos).", self.nome_modelo)
                self._modelo = WhisperModel(self.nome_modelo, device=self.dispositivo, compute_type=self.computacao)
            except Exception as exc:  # download ou arquivos do modelo com problema
                log.error("Falha ao carregar o Whisper: %s", type(exc).__name__)
                raise TranscricaoIndisponivelError("Não foi possível carregar o modelo de transcrição.") from exc
        return self._modelo

    def transcrever(self, amostras: np.ndarray, contexto: str = "", rapido: bool = False) -> str:
        """rapido=True: prévia enquanto a pessoa ainda fala (busca gulosa, ~2x mais rápida)."""
        # Um pedido por vez: o modelo já usa todos os núcleos e a trava evita carregar duas vezes.
        with self._trava:
            modelo = self._carregar()
            segmentos, _info = modelo.transcribe(
                amostras,
                language="pt",
                beam_size=1 if rapido else 3,
                temperature=0.0,
                vad_filter=False,
                condition_on_previous_text=False,
                without_timestamps=True,
                # O fim do que já foi ditado mantém a pontuação e os termos coerentes entre trechos.
                initial_prompt=f"{_PROMPT_BASE} {contexto[-200:]}".strip(),
            )
            partes = [s.text for s in segmentos if s.no_speech_prob < 0.6]
        return limpar_transcricao(" ".join(partes))


_transcritor: TranscritorWhisper | None = None


def obter_transcritor() -> TranscritorWhisper:
    global _transcritor
    if _transcritor is None:
        from app.config import get_settings

        s = get_settings()
        _transcritor = TranscritorWhisper(s.whisper_modelo, s.whisper_dispositivo, s.whisper_computacao)
    return _transcritor


def pre_carregar_em_segundo_plano() -> None:
    """Carrega o modelo ao ligar o servidor, para o primeiro ditado não esperar ~50 s.

    Roda numa thread à parte (o servidor sobe na hora). Sem o Whisper instalado, não faz nada.
    """

    def carregar():
        try:
            with obter_transcritor()._trava:
                obter_transcritor()._carregar()
            log.info("Modelo de transcrição carregado.")
        except TranscricaoIndisponivelError:
            pass  # recurso opcional: a rota responde 503 quando usada

    threading.Thread(target=carregar, name="whisper-pre-carga", daemon=True).start()


if __name__ == "__main__":
    # Baixa o modelo antes do primeiro uso: python -m app.ia.voz
    logging.basicConfig(level=logging.INFO)
    obter_transcritor()._carregar()
    print("Modelo de transcrição pronto.")
