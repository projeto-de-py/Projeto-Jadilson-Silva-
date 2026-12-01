const MAXIMO_DIGITOS_MONETARIOS = 11;
const CENTAVOS_POR_REAL = 100;

const FORMATADOR_DECIMAL_BR = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatarEntradaMonetaria(texto) {
  const centavos = extrairCentavos(texto);
  if (centavos === 0) return "";

  return FORMATADOR_DECIMAL_BR.format(centavos / CENTAVOS_POR_REAL);
}

export function converterMoedaParaApi(textoFormatado) {
  const centavos = extrairCentavos(textoFormatado);
  if (centavos === 0) return "";

  return (centavos / CENTAVOS_POR_REAL).toFixed(2);
}

function extrairCentavos(texto) {
  const digitos = String(texto ?? "")
    .replace(/\D/g, "")
    .slice(0, MAXIMO_DIGITOS_MONETARIOS);

  return Number(digitos);
}
