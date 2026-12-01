export const ESCRITORIO_PADRAO = {
  nome: "Jadilson Silva Advocacia",
  oab: "OAB/AL 00.000",
  email: "contato@jadilsonsilva.adv.br",
  telefone: "(82) 3221-0000",
  endereco: "Paulo Afonso/BA",
  assinatura: "Atenciosamente,\nJadilson Silva Advocacia\nOAB/AL 00.000",
};

export const escritorioDaApi = (dados) =>
  Object.fromEntries(Object.entries(ESCRITORIO_PADRAO).map(([campo, padrao]) => [campo, dados[campo] ?? padrao]));

export const AREAS_ATUACAO = [
  {
    id: "bancario",
    campoApi: "area_bancario",
    titulo: "Direito Bancário",
    descricao: "Revisão de contratos, juros abusivos e execuções bancárias.",
  },
  {
    id: "previdenciario",
    campoApi: "area_previdenciario",
    titulo: "Direito Previdenciário",
    descricao: "Aposentadorias, benefícios por incapacidade e revisões junto ao INSS.",
  },
  {
    id: "consumidor",
    campoApi: "area_consumidor",
    titulo: "Direito do Consumidor",
    descricao: "Negativação indevida, práticas abusivas e reparação de danos.",
  },
];

export const areasAtivasDaApi = (dados) =>
  Object.fromEntries(AREAS_ATUACAO.map((area) => [area.id, dados[area.campoApi] ?? true]));

const PREFERENCIAS_PADRAO = [
  { id: "prazoHoje", titulo: "Prazos que vencem hoje", descricao: "Alerta diário sobre prazos fatais do dia.", ativo: true },
  { id: "prazo3dias", titulo: "Prazos nos próximos 3 dias", descricao: "Resumo com prazos que se aproximam.", ativo: true },
  { id: "audiencias", titulo: "Audiências agendadas", descricao: "Lembrete 24h antes de cada audiência.", ativo: true },
  { id: "novosClientes", titulo: "Novos clientes cadastrados", descricao: "Notificação quando um cliente é adicionado.", ativo: false },
  { id: "relatorioSemanal", titulo: "Relatório semanal por e-mail", descricao: "Resumo da carteira enviado toda sexta-feira.", ativo: false },
];

const CHAVE_DAS_PREFERENCIAS = "preferencias_notificacoes";

export function carregarPreferenciasDeNotificacao() {
  try {
    const salvas = JSON.parse(localStorage.getItem(CHAVE_DAS_PREFERENCIAS) || "null");
    if (!salvas || typeof salvas !== "object") return PREFERENCIAS_PADRAO;
    return PREFERENCIAS_PADRAO.map((item) => ({
      ...item,
      ativo: typeof salvas[item.id] === "boolean" ? salvas[item.id] : item.ativo,
    }));
  } catch {
    return PREFERENCIAS_PADRAO;
  }
}

export function salvarPreferenciasDeNotificacao(preferencias) {
  try {
    const ativoPorId = Object.fromEntries(preferencias.map((item) => [item.id, item.ativo]));
    localStorage.setItem(CHAVE_DAS_PREFERENCIAS, JSON.stringify(ativoPorId));
  } catch {
    // sem persistência local: a escolha vale só até recarregar a página
  }
}
