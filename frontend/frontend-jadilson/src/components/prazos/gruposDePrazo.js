import { IconCalendar, IconClock, IconExclamationmarkTriangle } from "symbols-react";

export const GRUPOS_DE_PRAZO = [
  { id: "vencidos", titulo: "Vencidos", descricao: "Exigem atenção imediata", icone: IconExclamationmarkTriangle, cor: "text-status-vencido", barra: "bg-status-vencido" },
  { id: "hoje", titulo: "Vencem hoje", descricao: "Prioridade máxima do dia", icone: IconClock, cor: "text-status-hoje-ink", barra: "bg-status-hoje" },
  { id: "proximos", titulo: "Próximos dias", descricao: "Planeje-se com antecedência", icone: IconCalendar, cor: "text-primary", barra: "bg-primary" },
];

export const prazosDoGrupo = (prazos, idDoGrupo) => prazos.filter((prazo) => prazo.grupo === idDoGrupo);
