import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from "date-fns";
import { ptBR } from "date-fns/locale";

export const TIPOS = {
  "Audiência": { ponto: "bg-status-vencido", chip: "bg-status-vencido-soft text-status-vencido-ink", tom: "vencido" },
  "Audiência Virtual": { ponto: "bg-status-atencao", chip: "bg-status-atencao-soft text-status-atencao-ink", tom: "atencao" },
  "Reunião": { ponto: "bg-primary", chip: "bg-primary-soft text-ink", tom: "primary" },
  "Conciliação": { ponto: "bg-status-ok", chip: "bg-status-ok-soft text-status-ok-ink", tom: "ok" },
  "Despacho": { ponto: "bg-ink-muted", chip: "bg-surface-muted text-ink-muted", tom: "neutral" },
};

export const NOMES_TIPOS = Object.keys(TIPOS);
const CODIGOS_TIPOS = ["AUDIENCIA", "AUDIENCIA_VIRTUAL", "REUNIAO", "CONCILIACAO", "DESPACHO"];

export const DURACOES_EM_MINUTOS = [30, 45, 60, 90, 120];
const DURACAO_PADRAO_EM_MINUTOS = 60;
const HORA_PADRAO_DO_EVENTO = 9;

export const HORA_INICIO = 7;
export const HORA_FIM = 20;
export const ALTURA_HORA = 56;
export const HORAS = Array.from({ length: HORA_FIM - HORA_INICIO }, (_, i) => HORA_INICIO + i);

export const DIAS_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const MINUTO_EM_MS = 60000;

export const tipoPorCodigo = (codigo) => NOMES_TIPOS[CODIGOS_TIPOS.indexOf(codigo)] ?? NOMES_TIPOS[0];
const codigoDoTipo = (nome) => CODIGOS_TIPOS[NOMES_TIPOS.indexOf(nome)];

export const eventoDaApi = (evento, tipo = tipoPorCodigo(evento.tipo)) => ({
  ...evento,
  tipo,
  data: new Date(evento.inicio),
});

export const fimDoEvento = (evento) => new Date(evento.data.getTime() + evento.duracao * MINUTO_EM_MS);

export function novoEventoVazio(dia, usuarioId, hora = HORA_PADRAO_DO_EVENTO) {
  const inicio = new Date(dia);
  inicio.setHours(hora, 0, 0, 0);
  return {
    titulo: "",
    tipo: NOMES_TIPOS[0],
    dia: format(inicio, "yyyy-MM-dd"),
    hora: format(inicio, "HH:mm"),
    duracao: DURACAO_PADRAO_EM_MINUTOS,
    local: "",
    descricao: "",
    destinatarioId: String(usuarioId),
  };
}

export function corpoDoEvento(novo) {
  return {
    titulo: novo.titulo.trim(),
    tipo: codigoDoTipo(novo.tipo),
    inicio: `${novo.dia}T${novo.hora}:00`,
    duracao: Number(novo.duracao) || DURACAO_PADRAO_EM_MINUTOS,
    local: novo.local.trim(),
    descricao: novo.descricao.trim(),
    destinatario_id: novo.destinatarioId === "todos" ? null : Number(novo.destinatarioId),
  };
}

export function dataDoFormulario(novo) {
  const [horas, minutos] = novo.hora.split(":").map(Number);
  const [ano, mes, dia] = novo.dia.split("-").map(Number);
  return new Date(ano, mes - 1, dia, horas, minutos);
}

export function diasDoMes(referencia) {
  return eachDayOfInterval({ start: startOfWeek(startOfMonth(referencia)), end: endOfWeek(endOfMonth(referencia)) });
}

export function diasDaVisao(referencia, visao) {
  if (visao === "dia") return [referencia];
  return eachDayOfInterval({ start: startOfWeek(referencia), end: endOfWeek(referencia) });
}

const AVANCAR = { mes: addMonths, semana: addWeeks, dia: addDays, lista: addMonths };
const RECUAR = { mes: subMonths, semana: subWeeks, dia: subDays, lista: subMonths };

export const mudarPeriodo = (referencia, visao, sentido) => (sentido > 0 ? AVANCAR : RECUAR)[visao](referencia, 1);

export function tituloDoPeriodo(referencia, visao) {
  if (visao === "dia") return format(referencia, "d 'de' MMMM 'de' yyyy", { locale: ptBR });
  if (visao === "semana") {
    const inicio = startOfWeek(referencia);
    const fim = endOfWeek(referencia);
    return isSameMonth(inicio, fim)
      ? `${format(inicio, "d")} – ${format(fim, "d 'de' MMMM yyyy", { locale: ptBR })}`
      : `${format(inicio, "d MMM", { locale: ptBR })} – ${format(fim, "d MMM yyyy", { locale: ptBR })}`;
  }
  return format(referencia, "MMMM 'de' yyyy", { locale: ptBR });
}

const maisCedoPrimeiro = (a, b) => a.data - b.data;

export const eventosDoDia = (eventos, dia) => eventos.filter((evento) => isSameDay(evento.data, dia)).sort(maisCedoPrimeiro);

// Eventos sobrepostos ficam em colunas lado a lado (como no Notion Calendar).
export function posicionarSobrepostos(eventos) {
  const colunas = [];
  const posicionados = [...eventos].sort(maisCedoPrimeiro).map((evento) => {
    let coluna = colunas.findIndex((fimDaColuna) => fimDaColuna <= evento.data.getTime());
    if (coluna === -1) coluna = colunas.length;
    colunas[coluna] = fimDoEvento(evento).getTime();
    return { ...evento, coluna };
  });
  return posicionados.map((evento) => ({ ...evento, totalDeColunas: colunas.length }));
}

export function agruparPorDia(eventos) {
  const grupos = [];
  for (const evento of [...eventos].sort(maisCedoPrimeiro)) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && isSameDay(ultimo.dia, evento.data)) ultimo.itens.push(evento);
    else grupos.push({ dia: evento.data, itens: [evento] });
  }
  return grupos;
}

export function nomeDoResponsavel(evento, contribuidores) {
  if (evento.destinatario_id == null) return "Todos os contribuidores";
  return contribuidores.find((pessoa) => pessoa.id === evento.destinatario_id)?.nome ?? "Contribuidor";
}
