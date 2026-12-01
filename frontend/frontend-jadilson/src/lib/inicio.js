import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { classificar } from "@/lib/prazos";

const SEM_PRAZO = 999;
const LIMITE_PRAZOS_NA_HOME = 6;
const DIAS_PERTO_DE_VENCER = 3;

export function saudacao(hora = new Date().getHours()) {
  if (hora < 12) return "Bom dia";
  if (hora < 18) return "Boa tarde";
  return "Boa noite";
}

export const dataCurta = (iso) => format(new Date(iso), "dd 'de' MMM · HH:mm", { locale: ptBR }).replace(".", "");

const maisUrgentesPrimeiro = (a, b) => a.diasRestantes - b.diasRestantes;

export const prazosEmAberto = (prazos) => prazos.filter((prazo) => !prazo.cumprido);

export function processosComProximoPrazo(processos, prazosAbertos) {
  return processos
    .map((processo) => {
      const proximo = prazosAbertos
        .filter((prazo) => prazo.casoId === processo.id || prazo.processo === processo.numero)
        .sort(maisUrgentesPrimeiro)[0];
      return { ...processo, proximo, situacao: proximo ? classificar(proximo.diasRestantes) : null };
    })
    .sort((a, b) => (a.proximo?.diasRestantes ?? SEM_PRAZO) - (b.proximo?.diasRestantes ?? SEM_PRAZO));
}

export function proximosPrazos(prazosAbertos) {
  return [...prazosAbertos]
    .sort(maisUrgentesPrimeiro)
    .slice(0, LIMITE_PRAZOS_NA_HOME)
    .map((prazo) => ({ ...prazo, ...classificar(prazo.diasRestantes) }));
}

export function resumoDosClientes(clientes) {
  return clientes.map((cliente) => ({
    id: cliente.id,
    nome: cliente.nome,
    processos: cliente.processosAtivos,
    areas: cliente.areas?.length ? cliente.areas : ["Cliente cadastrado"],
  }));
}

export function contarUrgencias(prazosAbertos) {
  return {
    urgentes: prazosAbertos.filter((prazo) => prazo.diasRestantes <= 0).length,
    pertoDeVencer: prazosAbertos.filter((prazo) => prazo.diasRestantes > 0 && prazo.diasRestantes <= DIAS_PERTO_DE_VENCER).length,
  };
}
