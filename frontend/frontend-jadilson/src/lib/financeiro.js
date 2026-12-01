import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export const brl = (valor) => Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const dataDoVencimento = (iso) => format(new Date(`${iso}T12:00:00`), "dd/MM/yyyy", { locale: ptBR });
export const dataDoEnvio = (iso) => format(new Date(iso), "dd/MM/yyyy HH:mm", { locale: ptBR });

export const TOM_COBRANCA = { PENDENTE: "atencao", RECEBIDA: "ok", VENCIDA: "vencido", CANCELADA: "cumprido" };
export const ROTULO_COBRANCA = { PENDENTE: "Pendente", RECEBIDA: "Recebida", VENCIDA: "Vencida", CANCELADA: "Cancelada" };
export const TOM_ASSINATURA = { ENVIADO: "atencao", ASSINADO: "ok", RECUSADO: "vencido", ERRO: "vencido" };
export const ROTULO_ASSINATURA = { ENVIADO: "Aguardando assinatura", ASSINADO: "Assinado", RECUSADO: "Recusado", ERRO: "Erro no envio" };

// Só abre links https (a fatura vem do provedor, mas nunca confiamos em URL cega).
export const linkSeguro = (url) => (typeof url === "string" && url.startsWith("https://") ? url : null);

export const nomesDosClientes = (resposta) => Object.fromEntries((resposta?.itens ?? []).map((cliente) => [cliente.id, cliente.nome]));

export const somarPorStatus = (cobrancas, status) =>
  cobrancas.filter((cobranca) => cobranca.status === status).reduce((total, cobranca) => total + Number(cobranca.valor), 0);
