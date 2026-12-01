const EXTENSAO_DOCX = /\.docx$/i;
const EXTENSAO_HTML = /\.html?$/i;
const EXTENSAO_TEXTO_OU_HTML = /\.(txt|html?)$/i;

const escaparHtml = (texto) => texto.replace(/&/g, "&amp;").replace(/</g, "&lt;");

const textoEmParagrafos = (texto) =>
  texto
    .split(/\n{2,}/)
    .map((paragrafo) => `<p>${escaparHtml(paragrafo)}</p>`)
    .join("");

export const tituloDoArquivo = (arquivo) => arquivo.name.replace(/\.[^.]+$/, "");

/** Converte o arquivo em HTML editável. Devolve null quando o formato não pode ser editado (ex.: PDF). */
export async function converterArquivoEmHtml(arquivo) {
  if (EXTENSAO_DOCX.test(arquivo.name)) {
    const mammoth = await import("mammoth/mammoth.browser");
    const { value } = await mammoth.convertToHtml({ arrayBuffer: await arquivo.arrayBuffer() });
    return value;
  }
  if (EXTENSAO_TEXTO_OU_HTML.test(arquivo.name)) {
    const texto = await arquivo.text();
    return EXTENSAO_HTML.test(arquivo.name) ? texto : textoEmParagrafos(texto);
  }
  return null;
}
