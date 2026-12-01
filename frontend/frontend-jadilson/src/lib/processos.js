export const ETAPAS = [
  { id: "Petição inicial", tom: "neutral", ponto: "bg-ink-muted" },
  { id: "Instrução", tom: "primary", ponto: "bg-primary" },
  { id: "Sentença", tom: "atencao", ponto: "bg-status-atencao" },
  { id: "Recursal", tom: "vencido", ponto: "bg-status-vencido" },
  { id: "Concluído", tom: "ok", ponto: "bg-status-ok" },
];

const TOM_POR_ETAPA = Object.fromEntries(ETAPAS.map((etapa) => [etapa.id, etapa.tom]));

export const tomDaEtapa = (status) => TOM_POR_ETAPA[status] || "neutral";

export function filtrarProcessos(processos, { busca, status }) {
  const termo = busca.toLowerCase();
  return processos.filter((processo) => {
    const bateStatus = status === "TODOS" || processo.status === status;
    const bateBusca = [processo.numero, processo.cliente, processo.tipoAcao, processo.vara].some((campo) =>
      campo.toLowerCase().includes(termo),
    );
    return bateStatus && bateBusca;
  });
}

export function prazosDoProcesso(processo, prazos) {
  if (!processo) return [];
  return prazos
    .filter((prazo) => prazo.casoId === processo.id || prazo.processo === processo.numero)
    .sort((a, b) => a.diasRestantes - b.diasRestantes);
}
