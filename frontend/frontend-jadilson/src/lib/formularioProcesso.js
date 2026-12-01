import { ETAPA_PARA_STATUS_API, extrairAreaCodigo } from "@/data/escritorio";

export const TIPOS_ACAO = [
  "Bancário - Revisional de Contrato",
  "Bancário - Execução de Contrato",
  "Previdenciário - Concessão de Benefício",
  "Previdenciário - Benefício por Incapacidade",
  "Previdenciário - Revisão de Aposentadoria",
  "Consumidor - Reparação de Danos",
  "Consumidor - Prática Abusiva",
  "Outro",
];

export const VARAS_COMUNS = [
  "1ª Vara Cível",
  "2ª Vara Cível",
  "Vara Cível Empresarial",
  "Vara Federal Previdenciária",
  "Juizado Especial Federal",
  "Juizado Especial Cível",
  "Vara da Fazenda Pública",
];

export const OPCOES_DE_ESTAGIO = [
  { valor: "Petição inicial", rotulo: "Petição inicial" },
  { valor: "Instrução", rotulo: "Instrução processual" },
  { valor: "Sentença", rotulo: "Aguardando sentença" },
  { valor: "Recursal", rotulo: "Fase recursal" },
  { valor: "Execução", rotulo: "Cumprimento de sentença" },
  { valor: "Concluído", rotulo: "Concluído / Arquivado" },
];

export const FORMULARIO_VAZIO = {
  numeroProcesso: "",
  cliente: "",
  tipoAcao: TIPOS_ACAO[0],
  vara: VARAS_COMUNS[0],
  status: "Petição inicial",
  valorCausa: "",
  descricao: "",
  prazoTitulo: "",
  prazoData: "",
  prazoTipo: "PROCESSUAL",
};

export function formularioDoProcesso(processo) {
  if (!processo) return FORMULARIO_VAZIO;
  return {
    ...FORMULARIO_VAZIO,
    numeroProcesso: processo.numero.startsWith("CASO-") ? "" : processo.numero,
    cliente: processo.cliente,
    tipoAcao: processo.tipoAcao,
    vara: processo.vara,
    status: processo.status,
    valorCausa: processo.valorCausa === "A definir" ? "" : processo.valorCausa,
    descricao: processo.descricao,
  };
}

/** Máscara do número CNJ: 0000000-00.0000.0.00.0000 */
export function formatarNumeroProcesso(valor) {
  const digitos = valor.replace(/\D/g, "").slice(0, 20);
  const partes = [
    digitos.slice(0, 7),
    digitos.length > 7 ? `-${digitos.slice(7, 9)}` : "",
    digitos.length > 9 ? `.${digitos.slice(9, 13)}` : "",
    digitos.length > 13 ? `.${digitos.slice(13, 14)}` : "",
    digitos.length > 14 ? `.${digitos.slice(14, 16)}` : "",
    digitos.length > 16 ? `.${digitos.slice(16, 20)}` : "",
  ];
  return partes.join("");
}

export function formatarValorCausa(valor) {
  const digitos = valor.replace(/\D/g, "").slice(0, 15);
  if (!digitos) return "";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(digitos) / 100);
}

export const comOpcaoAtual = (opcoes, atual) => (opcoes.includes(atual) ? opcoes : [atual, ...opcoes]);

export function validarProcesso(formulario) {
  const erros = {};
  if (!formulario.numeroProcesso.trim()) erros.numeroProcesso = "Informe o número do processo (CNJ).";
  if (!formulario.cliente.trim()) erros.cliente = "Informe o nome do cliente vinculado.";
  return erros;
}

const statusDaApi = (estagio) => ETAPA_PARA_STATUS_API[estagio] || "NOVO";
const textoOuNulo = (texto) => texto.trim() || null;

export function corpoDaCriacao(formulario, clienteId) {
  return {
    titulo: formulario.tipoAcao,
    cliente_id: clienteId,
    numero_processo: textoOuNulo(formulario.numeroProcesso),
    area: extrairAreaCodigo(formulario.tipoAcao),
    tipo_demanda: "JUDICIAL",
    status: statusDaApi(formulario.status),
    vara: formulario.vara,
    observacoes: textoOuNulo(formulario.valorCausa),
    descricao: textoOuNulo(formulario.descricao),
  };
}

/** Só os campos que mudaram em relação ao formulário inicial (o cliente é tratado à parte). */
export function corpoDaEdicao(formulario, inicial) {
  const mudou = (campo) => formulario[campo] !== inicial[campo];
  const corpo = {};
  if (mudou("numeroProcesso")) corpo.numero_processo = textoOuNulo(formulario.numeroProcesso);
  if (mudou("tipoAcao")) {
    corpo.titulo = formulario.tipoAcao;
    corpo.area = extrairAreaCodigo(formulario.tipoAcao);
  }
  if (mudou("status")) corpo.status = statusDaApi(formulario.status);
  if (mudou("vara")) corpo.vara = formulario.vara;
  if (mudou("valorCausa")) corpo.observacoes = textoOuNulo(formulario.valorCausa);
  if (mudou("descricao")) corpo.descricao = textoOuNulo(formulario.descricao);
  return corpo;
}

export const querCriarPrazo = (formulario) => Boolean(formulario.prazoTitulo.trim() && formulario.prazoData);

export const corpoDoPrimeiroPrazo = (formulario, casoId) => ({
  caso_id: casoId,
  titulo: formulario.prazoTitulo.trim(),
  data_limite: formulario.prazoData,
  tipo: formulario.prazoTipo,
});
