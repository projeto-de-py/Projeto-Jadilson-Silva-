// Escala de movimento do app (transitions.dev): entrada 250 ms, saída 150 ms, 40 ms entre itens.
export const DURACAO_ENTRADA = 0.25;
export const DURACAO_SAIDA = 0.15;
export const ESCALONAMENTO = 0.04;
export const CURVA_SUAVE = [0.22, 1, 0.36, 1];
export const ENTRADA_SUAVE = { opacity: 0, y: 8, filter: "blur(2px)" };
export const REPOUSO = { opacity: 1, y: 0, filter: "blur(0px)" };
