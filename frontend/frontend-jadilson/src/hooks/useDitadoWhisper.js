import { useCallback, useEffect, useRef, useState } from "react";
import { transcreverTrecho } from "@/lib/ia";

/* Ditado com Whisper no backend: funciona em qualquer navegador (inclusive Brave), porque não usa
   o reconhecimento de voz do navegador. O microfone é lido por um AudioWorklet; a fala é cortada
   nas pausas, cada trecho vira WAV mono 16 kHz e vai para /api/ia/transcrever. Enquanto a pessoa
   fala, o trecho em andamento ganha prévias rápidas (~a cada 0,7 s); quando a frase fecha, a versão
   definitiva (mais precisa) substitui a prévia. Tudo sempre na ordem em que foi falado. */

const TAXA_ALVO = 16_000;
const LIMIAR_VOZ = 0.012; // energia (RMS) a partir da qual o bloco conta como fala
const PAUSA_PARA_CORTAR = 0.35; // segundos de silêncio que fecham um trecho
const TRECHO_MINIMO = 0.8; // segundos: abaixo disso espera mais fala
const TRECHO_MAXIMO = 8; // segundos: corta mesmo sem pausa (o backend aceita até 30)
const PREVIA_A_CADA = 0.7; // segundos de áudio novo entre uma prévia e a próxima
const SILENCIO_DESCARTADO = 2; // silêncio antes da fala não fica acumulando

const CODIGO_DO_COLETOR = `
class ColetorDeAudio extends AudioWorkletProcessor {
  constructor() { super(); this.partes = []; this.total = 0; }
  process(entradas) {
    const canal = entradas[0] && entradas[0][0];
    if (canal) {
      this.partes.push(canal.slice());
      this.total += canal.length;
      if (this.total >= 2048) {
        const bloco = new Float32Array(this.total);
        let deslocamento = 0;
        for (const parte of this.partes) { bloco.set(parte, deslocamento); deslocamento += parte.length; }
        this.port.postMessage(bloco, [bloco.buffer]);
        this.partes = []; this.total = 0;
      }
    }
    return true;
  }
}
registerProcessor("coletor-de-audio", ColetorDeAudio);
`;

export const suportaDitadoNoNavegador = () =>
  typeof window !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia) && typeof window.AudioWorkletNode === "function";

function juntar(blocos, total) {
  const saida = new Float32Array(total);
  let deslocamento = 0;
  for (const bloco of blocos) {
    saida.set(bloco, deslocamento);
    deslocamento += bloco.length;
  }
  return saida;
}

/** Reamostra para 16 kHz pela média de cada janela (filtro simples contra serrilhado). */
function reamostrar(amostras, taxaOrigem) {
  if (taxaOrigem === TAXA_ALVO) return amostras;
  const razao = taxaOrigem / TAXA_ALVO;
  const saida = new Float32Array(Math.floor(amostras.length / razao));
  for (let i = 0; i < saida.length; i++) {
    const inicio = Math.floor(i * razao);
    const fim = Math.min(amostras.length, Math.floor((i + 1) * razao));
    let soma = 0;
    for (let j = inicio; j < fim; j++) soma += amostras[j];
    saida[i] = soma / Math.max(1, fim - inicio);
  }
  return saida;
}

function paraWav(amostras) {
  const buffer = new ArrayBuffer(44 + amostras.length * 2);
  const v = new DataView(buffer);
  const texto = (pos, s) => [...s].forEach((c, i) => v.setUint8(pos + i, c.charCodeAt(0)));
  texto(0, "RIFF");
  v.setUint32(4, 36 + amostras.length * 2, true);
  texto(8, "WAVE");
  texto(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, TAXA_ALVO, true);
  v.setUint32(28, TAXA_ALVO * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  texto(36, "data");
  v.setUint32(40, amostras.length * 2, true);
  for (let i = 0; i < amostras.length; i++) {
    const x = Math.max(-1, Math.min(1, amostras[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

function desligarAudio(sessao) {
  if (sessao.no) sessao.no.port.onmessage = null;
  sessao.no?.disconnect();
  sessao.fonte?.disconnect();
  sessao.stream?.getTracks().forEach((faixa) => faixa.stop());
  sessao.ctx?.close().catch(() => {});
  sessao.no = sessao.fonte = sessao.stream = sessao.ctx = null;
}

/**
 * estado: "parado" | "ouvindo" | "finalizando"
 * iniciar(): pede o microfone (é aqui que o navegador pergunta) e começa a ouvir.
 * parar(): fecha o último trecho, espera as transcrições e devolve o texto final (null se cancelado).
 * cancelar(): descarta tudo.
 */
export function useDitadoWhisper({ csrf }) {
  const [estado, setEstado] = useState("parado");
  const [texto, setTexto] = useState("");
  const [nivel, setNivel] = useState(0);
  const [erro, setErro] = useState(null);
  const sessaoRef = useRef(null);
  const csrfRef = useRef(csrf);

  useEffect(() => {
    csrfRef.current = csrf;
  }, [csrf]);

  const atualizarTexto = useCallback((sessao) => {
    // Texto confirmado: só o começo contínuo (um trecho que voltou antes do anterior espera a vez).
    const confirmadas = [];
    for (const resultado of sessao.resultados) {
      if (resultado === undefined) break;
      if (resultado) confirmadas.push(resultado);
    }
    sessao.texto = confirmadas.join(" ");
    // Na tela: o definitivo onde já chegou, a prévia onde ainda não, e a prévia da frase em curso.
    const naTela = sessao.resultados.map((r, i) => (r === undefined ? sessao.provisorios[i] : r));
    naTela.push(sessao.previa);
    if (sessao.viva) setTexto(naTela.filter(Boolean).join(" "));
  }, []);

  const enviarPrevia = useCallback(
    (sessao) => {
      const trecho = sessao.trechoAtual;
      sessao.previaEmVoo = true;
      sessao.previaEm = sessao.amostras;
      transcreverTrecho({
        wav: paraWav(reamostrar(juntar(sessao.blocos, sessao.amostras), sessao.taxa)),
        contexto: sessao.texto.slice(-300),
        csrf: csrfRef.current,
        sinal: sessao.abortar.signal,
        parcial: true,
      })
        .then((falado) => {
          if (sessao.trechoAtual === trecho) sessao.previa = falado || "";
        })
        .catch(() => {}) // prévia é descartável: a versão definitiva vem quando a frase fechar
        .finally(() => {
          sessao.previaEmVoo = false;
          atualizarTexto(sessao);
        });
    },
    [atualizarTexto],
  );

  const enviarTrecho = useCallback(
    (sessao) => {
      const amostras = juntar(sessao.blocos, sessao.amostras);
      const tinhaVoz = sessao.temVoz;
      const previa = sessao.previa;
      sessao.blocos = [];
      sessao.amostras = 0;
      sessao.temVoz = false;
      sessao.silencio = 0;
      sessao.trechoAtual += 1; // prévias ainda em voo deste trecho passam a ser ignoradas
      sessao.previa = "";
      sessao.previaEm = 0;
      if (!tinhaVoz) return;

      const posicao = sessao.resultados.push(undefined) - 1;
      sessao.provisorios[posicao] = previa; // fica na tela até a versão definitiva chegar
      const pedido = transcreverTrecho({
        wav: paraWav(reamostrar(amostras, sessao.taxa)),
        contexto: sessao.texto.slice(-300),
        csrf: csrfRef.current,
        sinal: sessao.abortar.signal,
      })
        .then((falado) => {
          sessao.resultados[posicao] = falado || "";
        })
        .catch((falha) => {
          sessao.resultados[posicao] = "";
          if (falha?.name !== "AbortError" && sessao.viva) setErro(falha);
        })
        .finally(() => {
          sessao.pendentes.delete(pedido);
          atualizarTexto(sessao);
        });
      sessao.pendentes.add(pedido);
    },
    [atualizarTexto],
  );

  const cancelar = useCallback(() => {
    const sessao = sessaoRef.current;
    if (!sessao) return;
    sessao.viva = false;
    sessao.abortar.abort();
    desligarAudio(sessao);
    sessaoRef.current = null;
    setEstado("parado");
    setNivel(0);
  }, []);

  const iniciar = useCallback(async () => {
    if (sessaoRef.current) return;
    const sessao = {
      viva: true,
      blocos: [],
      amostras: 0,
      temVoz: false,
      silencio: 0,
      resultados: [],
      provisorios: [],
      previa: "",
      previaEm: 0,
      previaEmVoo: false,
      trechoAtual: 0,
      pendentes: new Set(),
      texto: "",
      abortar: new AbortController(),
      nivelEm: 0,
    };
    sessaoRef.current = sessao;
    setErro(null);
    setTexto("");
    setEstado("ouvindo");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      sessao.stream = stream;
      if (!sessao.viva) return desligarAudio(sessao);

      sessao.ctx = new AudioContext();
      sessao.taxa = sessao.ctx.sampleRate;
      const url = URL.createObjectURL(new Blob([CODIGO_DO_COLETOR], { type: "application/javascript" }));
      try {
        await sessao.ctx.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }
      if (!sessao.viva) return desligarAudio(sessao);

      sessao.fonte = sessao.ctx.createMediaStreamSource(stream);
      sessao.no = new AudioWorkletNode(sessao.ctx, "coletor-de-audio");
      const mudo = sessao.ctx.createGain();
      mudo.gain.value = 0; // o nó precisa estar ligado à saída para processar, mas sem tocar nada
      sessao.fonte.connect(sessao.no).connect(mudo).connect(sessao.ctx.destination);

      sessao.no.port.onmessage = ({ data: bloco }) => {
        let soma = 0;
        for (let i = 0; i < bloco.length; i++) soma += bloco[i] * bloco[i];
        const energia = Math.sqrt(soma / bloco.length);
        const agora = performance.now();
        if (agora - sessao.nivelEm > 60) {
          sessao.nivelEm = agora;
          setNivel(Math.min(1, energia * 8));
        }

        sessao.blocos.push(bloco);
        sessao.amostras += bloco.length;
        if (energia >= LIMIAR_VOZ) {
          sessao.temVoz = true;
          sessao.silencio = 0;
        } else {
          sessao.silencio += bloco.length / sessao.taxa;
        }

        const duracao = sessao.amostras / sessao.taxa;
        const pausaNoFimDaFrase = sessao.temVoz && duracao >= TRECHO_MINIMO && sessao.silencio >= PAUSA_PARA_CORTAR;
        if (pausaNoFimDaFrase || duracao >= TRECHO_MAXIMO) enviarTrecho(sessao);
        else if (!sessao.temVoz && duracao > SILENCIO_DESCARTADO) {
          sessao.blocos = [];
          sessao.amostras = 0;
          sessao.silencio = 0;
        } else if (
          sessao.temVoz &&
          !sessao.previaEmVoo &&
          sessao.pendentes.size === 0 && // a versão definitiva tem prioridade no servidor
          (sessao.amostras - sessao.previaEm) / sessao.taxa >= PREVIA_A_CADA
        ) {
          enviarPrevia(sessao);
        }
      };
    } catch (falha) {
      if (sessao.viva) {
        desligarAudio(sessao);
        sessaoRef.current = null;
        setEstado("parado");
        setNivel(0);
        setErro(falha);
      }
    }
  }, [enviarTrecho, enviarPrevia]);

  const parar = useCallback(async () => {
    const sessao = sessaoRef.current;
    if (!sessao) return "";
    desligarAudio(sessao);
    setNivel(0);
    if (sessao.amostras) enviarTrecho(sessao);
    sessao.trechoAtual += 1; // descarta prévia que ainda esteja em voo
    sessao.previa = "";
    setEstado("finalizando");
    while (sessao.pendentes.size) await Promise.allSettled([...sessao.pendentes]);
    atualizarTexto(sessao);
    if (sessaoRef.current === sessao) sessaoRef.current = null;
    if (!sessao.viva) return null; // cancelado enquanto terminava: descarta
    setEstado("parado");
    return sessao.texto;
  }, [atualizarTexto, enviarTrecho]);

  useEffect(() => cancelar, [cancelar]);

  return { estado, texto, nivel, erro, iniciar, parar, cancelar };
}
