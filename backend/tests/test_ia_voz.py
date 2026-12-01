"""Ditado por voz: validação do áudio, trechos sem fala e erros da rota /api/ia/transcrever.

O modelo Whisper não é carregado aqui: um transcritor falso registra o que recebeu.
"""

import io
import math
import struct
import wave

import numpy as np
import pytest

from app.api.routes.ia import get_transcritor
from app.ia import voz
from tests.conftest import PADRAO

CSRF = "X-CSRF-Token"


def gerar_wav(segundos=1.0, taxa=16_000, canais=1, volume=0.3) -> bytes:
    """WAV de teste: um tom de 220 Hz (volume 0 = silêncio)."""
    quadros = int(segundos * taxa)
    amostras = [int(volume * 32767 * math.sin(2 * math.pi * 220 * i / taxa)) for i in range(quadros)]
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as arquivo:
        arquivo.setnchannels(canais)
        arquivo.setsampwidth(2)
        arquivo.setframerate(taxa)
        arquivo.writeframes(b"".join(struct.pack("<h", a) for a in amostras for _ in range(canais)))
    return buffer.getvalue()


class TranscritorFalso:
    def __init__(self, texto="olá", erro=None):
        self.texto, self.erro, self.chamadas = texto, erro, []

    def transcrever(self, amostras, contexto="", rapido=False):
        self.chamadas.append((amostras.size, contexto))
        self.rapido = rapido
        if self.erro:
            raise self.erro
        return self.texto


@pytest.fixture()
def usar_transcritor(app):
    def _usar(transcritor):
        app.dependency_overrides[get_transcritor] = lambda: transcritor
        return transcritor

    return _usar


def _enviar(client, csrf, wav, tipo="audio/wav", contexto=""):
    headers = {CSRF: csrf} if csrf else {}
    return client.post(
        "/api/ia/transcrever",
        headers=headers,
        files={"audio": ("trecho.wav", wav, tipo)},
        data={"contexto": contexto},
    )


class TestLeituraDoAudio:
    def test_wav_valido_vira_amostras_entre_menos_um_e_um(self):
        amostras = voz.ler_wav(gerar_wav(0.5))
        assert amostras.dtype == np.float32
        assert amostras.size == 8000
        assert float(np.abs(amostras).max()) <= 1.0

    @pytest.mark.parametrize(
        "wav",
        [gerar_wav(taxa=44_100), gerar_wav(canais=2), b"nao e um wav"],
        ids=["taxa-errada", "canais-errado", "nao-e-wav"],
    )
    def test_formato_errado_e_recusado(self, wav):
        with pytest.raises(voz.AudioInvalidoError):
            voz.ler_wav(wav)

    def test_silencio_e_trecho_curto_nao_tem_voz(self):
        assert not voz.tem_voz(voz.ler_wav(gerar_wav(1.0, volume=0)))
        assert not voz.tem_voz(voz.ler_wav(gerar_wav(0.1)))
        assert voz.tem_voz(voz.ler_wav(gerar_wav(1.0)))

    @pytest.mark.parametrize(
        "texto", ["Legendas pela comunidade Amara.org", "Obrigado.", "Obrigada por assistir!", "..."]
    )
    def test_frases_que_o_whisper_inventa_no_silencio_sao_descartadas(self, texto):
        assert voz.limpar_transcricao(texto) == ""

    def test_fala_normal_e_mantida(self):
        assert voz.limpar_transcricao("  Obrigado,   Excelência, pela atenção. ") == "Obrigado, Excelência, pela atenção."


class TestRotaTranscrever:
    def test_exige_login(self, client):
        assert _enviar(client, None, gerar_wav()).status_code in (401, 403)

    def test_transcreve_e_repassa_o_contexto(self, client, csrf_de, usar_transcritor):
        falso = usar_transcritor(TranscritorFalso("a reclamante trabalhou três anos"))
        resp = _enviar(client, csrf_de(PADRAO), gerar_wav(), contexto="Excelentíssimo")
        assert resp.status_code == 200
        assert resp.json() == {"texto": "a reclamante trabalhou três anos"}
        assert falso.chamadas == [(16_000, "Excelentíssimo")]
        assert falso.rapido is False

    def test_previa_usa_o_modo_rapido(self, client, csrf_de, usar_transcritor):
        falso = usar_transcritor(TranscritorFalso("a reclamante"))
        resp = client.post(
            "/api/ia/transcrever",
            headers={CSRF: csrf_de(PADRAO)},
            files={"audio": ("trecho.wav", gerar_wav(), "audio/wav")},
            data={"contexto": "", "parcial": "true"},
        )
        assert resp.status_code == 200
        assert falso.rapido is True

    def test_silencio_nem_chega_ao_modelo(self, client, csrf_de, usar_transcritor):
        falso = usar_transcritor(TranscritorFalso())
        resp = _enviar(client, csrf_de(PADRAO), gerar_wav(volume=0))
        assert resp.json() == {"texto": ""}
        assert falso.chamadas == []

    def test_tipo_que_nao_e_wav_e_recusado(self, client, csrf_de, usar_transcritor):
        usar_transcritor(TranscritorFalso())
        assert _enviar(client, csrf_de(PADRAO), b"...", tipo="audio/webm").status_code == 415

    def test_wav_em_formato_errado_e_recusado(self, client, csrf_de, usar_transcritor):
        usar_transcritor(TranscritorFalso())
        assert _enviar(client, csrf_de(PADRAO), gerar_wav(taxa=44_100)).status_code == 422

    def test_trecho_longo_demais_e_recusado(self, client, csrf_de, usar_transcritor):
        usar_transcritor(TranscritorFalso())
        resp = _enviar(client, csrf_de(PADRAO), gerar_wav(voz.MAX_SEGUNDOS + 2, volume=0.01))
        assert resp.status_code == 413

    def test_sem_whisper_no_servidor_responde_503(self, client, csrf_de, usar_transcritor):
        usar_transcritor(TranscritorFalso(erro=voz.TranscricaoIndisponivelError("não instalado")))
        assert _enviar(client, csrf_de(PADRAO), gerar_wav()).status_code == 503
