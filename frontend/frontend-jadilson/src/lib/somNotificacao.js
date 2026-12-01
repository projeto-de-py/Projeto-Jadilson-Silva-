import confirmationSfxUrl from "@/assets/sound/confirmation_sfx.mp3";
import notificationSfxUrl from "@/assets/sound/notification_sfx.mp3";
import alertSfxUrl from "@/assets/sound/alert_sfx.mp3";
import cautionSfxUrl from "@/assets/sound/caution_sfx.mp3";

const VOLUME = 0.6;
const INTERVALO_PADRAO_MS = 600;
const INTERVALO_NOTIFICACAO_MS = 1200; // evita repetir o som quando chegam várias de uma vez

const sons = {
  confirmacao: { url: confirmationSfxUrl, audio: null, ultimoEm: 0, intervaloMs: INTERVALO_PADRAO_MS },
  notificacao: { url: notificationSfxUrl, audio: null, ultimoEm: 0, intervaloMs: INTERVALO_NOTIFICACAO_MS },
  alerta: { url: alertSfxUrl, audio: null, ultimoEm: 0, intervaloMs: INTERVALO_PADRAO_MS },
  atencao: { url: cautionSfxUrl, audio: null, ultimoEm: 0, intervaloMs: INTERVALO_PADRAO_MS },
};

function reproduzir(nome) {
  const som = sons[nome];
  const agora = Date.now();
  if (agora - som.ultimoEm < som.intervaloMs) return;
  som.ultimoEm = agora;

  try {
    if (som.audio) som.audio.currentTime = 0;
    else som.audio = new Audio(som.url);
    som.audio.volume = VOLUME;
    som.audio.play()?.catch((erro) => {
      console.debug(`Som "${nome}" aguardando interação do usuário:`, erro);
    });
  } catch (erro) {
    console.debug(`Erro ao tocar o som "${nome}":`, erro);
  }
}

export const tocarSomConfirmacao = () => reproduzir("confirmacao");
export const tocarSomNotificacao = () => reproduzir("notificacao");
export const tocarSomAlerta = () => reproduzir("alerta");
export const tocarSomAtencao = () => reproduzir("atencao");

const SOM_POR_TIPO = {
  sucesso: "confirmacao",
  erro: "alerta",
  critica: "alerta",
  atencao: "atencao",
  aviso: "atencao",
  notificacao: "notificacao",
};

export function tocarSomPorTipo(tipo) {
  const nome = SOM_POR_TIPO[tipo];
  if (nome) reproduzir(nome);
}
