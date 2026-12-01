// O modelo recebe só as 12 mensagens mais recentes (janela no backend); este limite apenas
// pede uma conversa nova quando o assunto já se alongou demais.
export const LIMITE_TROCAS = 20;
const LIMITE_MENSAGENS = LIMITE_TROCAS * 2;
const LIMITE_CARACTERES = 60_000;
const MAX_CONVERSAS_SALVAS = 20;
const TAMANHO_DO_TITULO = 42;
export const TITULO_PADRAO = "Nova conversa";

export const ATALHOS_CHAT = [
  "Corrija grafia, gramática e pontuação",
  "Ajuste a formatação ao padrão da peça",
  "O que ainda falta nesta peça?",
];

export const horaAgora = () => new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export const tituloDaConversa = (conteudo) =>
  conteudo.length > TAMANHO_DO_TITULO ? `${conteudo.slice(0, TAMANHO_DO_TITULO)}…` : conteudo;

export function formatarDataCurta(iso) {
  try {
    const data = new Date(iso);
    const dia = data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    return `${dia} · ${hora}`;
  } catch {
    return "";
  }
}

/** Quanto do limite de contexto a conversa já usou. */
export function usoDaConversa(mensagens) {
  const caracteres = mensagens.reduce((total, mensagem) => total + (mensagem.conteudo?.length || 0), 0);
  const fracao = Math.max(mensagens.length / LIMITE_MENSAGENS, caracteres / LIMITE_CARACTERES);
  return {
    trocas: mensagens.filter((mensagem) => mensagem.papel === "user").length,
    percentual: Math.min(100, Math.round(fracao * 100)),
    limiteAtingido: mensagens.length >= LIMITE_MENSAGENS || caracteres >= LIMITE_CARACTERES,
  };
}

const chaveDoArmazenamento = (docId) => `jadilson-chat-ia:${docId || "geral"}`;

export function carregarConversas(docId) {
  try {
    const bruto = localStorage.getItem(chaveDoArmazenamento(docId));
    const lista = bruto ? JSON.parse(bruto) : [];
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

export function salvarConversas(docId, conversas) {
  try {
    localStorage.setItem(chaveDoArmazenamento(docId), JSON.stringify(conversas.slice(0, MAX_CONVERSAS_SALVAS)));
  } catch {
    // storage cheio ou indisponível: a conversa vale só até recarregar a página
  }
}

export function criarNovaConversa() {
  return {
    id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    titulo: TITULO_PADRAO,
    atualizadaEm: new Date().toISOString(),
    mensagens: [],
  };
}

/** Grava as mensagens na conversa (criando-a se for nova) e deixa as mais recentes primeiro. */
export function gravarNaLista(conversas, idAlvo, mensagens, tituloSugerido) {
  const agora = new Date().toISOString();
  const existe = conversas.some((conversa) => conversa.id === idAlvo);
  const atualizadas = existe
    ? conversas.map((conversa) => {
        if (conversa.id !== idAlvo) return conversa;
        const titulo = conversa.titulo === TITULO_PADRAO && tituloSugerido ? tituloSugerido : conversa.titulo;
        return { ...conversa, titulo, atualizadaEm: agora, mensagens };
      })
    : [{ id: idAlvo, titulo: tituloSugerido || TITULO_PADRAO, atualizadaEm: agora, mensagens }, ...conversas];
  return [...atualizadas].sort((a, b) => (a.atualizadaEm < b.atualizadaEm ? 1 : -1));
}

// Mesma regra do backend (_pede_revisao): pedidos de correção passam pela revisão objetiva.
const PEDE_REVISAO = /\b(revis|corrij|corrig|erros?\b|grafia|ortograf|gramat|pontua|digita|formata|padroniz)/;
const semAcento = (texto) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Etapas que o backend realmente executa em cada pedido, mostradas enquanto a resposta não chega. */
export function montarEtapas(pergunta, nomeDocumento, temTexto) {
  const revisao = PEDE_REVISAO.test(semAcento(pergunta));
  const etapas = [
    { id: "proteger", type: "tool", toolName: "proteger", primary: "Protegendo dados", secondary: "nomes, CPF e contatos viram marcadores", resumo: "protegeu os dados", tempoMs: 900 },
  ];
  if (temTexto) {
    etapas.push({ id: "ler", type: "tool", toolName: "read", primary: "Lendo", args: { path: nomeDocumento || "Documento aberto" }, resumo: "leu o documento", tempoMs: 1100 });
  }
  if (revisao && temTexto) {
    etapas.push({ id: "revisar", type: "tool", toolName: "revisar", primary: "Revisando", secondary: "grafia, gramática e formatação", resumo: "revisou o texto", tempoMs: 1300 });
  }
  etapas.push({
    id: "raciocinio",
    type: "reasoning",
    delays: [500, 1400, 1800],
    sentences: revisao
      ? ["Comparando o pedido com o texto da peça.", "Separando erros de digitação, gramática e formatação.", "Redigindo as correções para você aprovar no documento."]
      : ["Entendendo o que foi pedido.", "Buscando no documento os trechos que importam.", "Redigindo a resposta."],
  });
  return etapas;
}

export function etapasConcluidas(etapas, inicio) {
  const segundos = Math.max(0.1, (Date.now() - inicio) / 1000);
  return etapas.map((etapa) => (etapa.type === "reasoning" ? { ...etapa, durationSeconds: segundos } : etapa));
}

export function mensagemDeErroDoDitado(erro) {
  const texto = `${erro?.name || ""} ${erro?.message || ""}`;
  if (/NotAllowed|Permission/i.test(texto)) {
    return "O acesso ao microfone foi negado. Libere no ícone de cadeado da barra de endereço e tente de novo.";
  }
  if (/NotFound|NotReadable/i.test(texto)) {
    return "Nenhum microfone disponível. Confira se ele está conectado e não está em uso por outro programa.";
  }
  if (typeof erro?.status === "number") return erro.message; // resposta da transcrição no servidor
  return "Não foi possível usar o microfone agora.";
}
