export const FONTES = [
  { rotulo: "Times New Roman", valor: "'Times New Roman', Times, serif" },
  { rotulo: "Arial", valor: "Arial, Helvetica, sans-serif" },
  { rotulo: "Calibri", valor: "Calibri, Carlito, sans-serif" },
  { rotulo: "Georgia", valor: "Georgia, serif" },
];

export const TAMANHOS = [10, 11, 12, 13, 14, 16, 18, 20, 24];
export const ENTRELINHAS = ["1", "1.15", "1.5", "2"];
export const ZOOMS = [75, 100, 125];

export const TAMANHO_PADRAO = 12;
export const ENTRELINHA_PADRAO = "1.5";
export const PAGINA_A4_EM_PX = 1122.5; // 297 mm a 96 dpi

export const ABAS_DO_PAINEL = [
  { id: "processo", rotulo: "Processo" },
  { id: "estrutura", rotulo: "Estrutura" },
  { id: "conferir", rotulo: "Conferir" },
];

export function estiloDoBloco(editor) {
  if (editor.isActive("heading", { level: 1 })) return "h1";
  if (editor.isActive("heading", { level: 2 })) return "h2";
  if (editor.isActive("heading", { level: 3 })) return "h3";
  return "p";
}

export function titulosDoDocumento(editor) {
  const titulos = [];
  editor.state.doc.descendants((no, pos) => {
    if (no.type.name === "heading") titulos.push({ nivel: no.attrs.level, texto: no.textContent, pos });
  });
  return titulos;
}

export const dadosParaInserir = (processo) =>
  processo
    ? [
        ["Cliente", processo.cliente],
        ["Nº do processo", processo.numero],
        ["Vara", processo.vara],
        ["Valor da causa", processo.valorCausa],
      ]
    : [];

export function posicaoDoTrecho(doc, trecho) {
  let achado = null;
  doc.descendants((no, pos) => {
    if (achado !== null || !no.isText) return achado === null;
    const indice = no.text.indexOf(trecho);
    if (indice >= 0) achado = pos + indice;
    return achado === null;
  });
  return achado;
}

export const paragrafoEscapado = (texto) => `<p>${texto.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`;

export const contarPaginas = (alturaDaFolha) => Math.max(1, Math.ceil(alturaDaFolha / PAGINA_A4_EM_PX - 0.02));
