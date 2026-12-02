import "./setup-alias.mjs";

import assert from "node:assert/strict";
import test from "node:test";

const {
  FORMULARIO_VAZIO,
  validarProcesso,
  formatarNumeroProcesso,
  formatarValorCausa,
  formularioDoProcesso,
  corpoDaCriacao,
  corpoDaEdicao,
  querCriarPrazo,
  corpoDoPrimeiroPrazo,
} = await import("../src/lib/formularioProcesso.js");

/** Gera CNJ valido com o mesmo modulo 97 do backend (`app/core/validacao.py`). */
function gerarCnj(sequencia = 1, ano = "2026", justica = "8", tribunal = "26", origem = "0100") {
  const prefixo = String(sequencia).padStart(7, "0");
  const sufixoDigitos = `${ano}${justica}${tribunal}${origem}`;
  for (let dd = 0; dd < 100; dd += 1) {
    const candidato = `${prefixo}${String(dd).padStart(2, "0")}${sufixoDigitos}`;
    if (BigInt(candidato) % 97n === 1n) {
      return `${prefixo}-${String(dd).padStart(2, "0")}.${ano}.${justica}.${tribunal}.${origem}`;
    }
  }
  throw new Error(`sem DD valido para ${prefixo}`);
}

const CNJ = gerarCnj(1234567);

test("CNJ valido (modulo 97) com cliente passa sem erros", () => {
  const erros = validarProcesso({ numeroProcesso: CNJ, cliente: "Maria Silva" });
  assert.deepEqual(erros, {});
});

test("CNJ com mascara aceito", () => {
  const erros = validarProcesso({ numeroProcesso: CNJ, cliente: "Joao" });
  assert.deepEqual(erros, {});
});

test("digito verificador errado marca numeroProcesso", () => {
  const digitos = CNJ.replace(/\D/g, "");
  const dd = Number(digitos.slice(7, 9));
  const novoDd = String((dd + 1) % 100).padStart(2, "0");
  const quebrado = digitos.slice(0, 7) + novoDd + digitos.slice(9);

  const erros = validarProcesso({ numeroProcesso: quebrado, cliente: "Maria" });
  assert.ok(erros.numeroProcesso, "deveria marcar o numero");
  assert.match(erros.numeroProcesso, /verificadores/);
});

test("CNJ com 19 ou 21 digitos e recusado", () => {
  for (const tamanho of [19, 21]) {
    const erros = validarProcesso({
      numeroProcesso: "1".repeat(tamanho),
      cliente: "Maria",
    });
    assert.match(erros.numeroProcesso, /20 dígitos/, `tamanho ${tamanho}`);
  }
});

test("digitos todos iguais sao recusados (mesmo com 20)", () => {
  const erros = validarProcesso({
    numeroProcesso: "1".repeat(20),
    cliente: "Maria",
  });
  assert.ok(erros.numeroProcesso);
});

test("numero vazio ou so com letras pede o CNJ", () => {
  for (const entrada of ["", "   ", "abc"]) {
    const erros = validarProcesso({ numeroProcesso: entrada, cliente: "Maria" });
    assert.match(erros.numeroProcesso, /Informe o número/);
  }
});

test("cliente vazio marca o campo cliente", () => {
  const erros = validarProcesso({ numeroProcesso: CNJ, cliente: "   " });
  assert.match(erros.cliente, /cliente/);
  assert.equal(erros.numeroProcesso, undefined);
});

test("validacao marca os DOIS campos quando os dois estao errados", () => {
  const erros = validarProcesso({ numeroProcesso: "123", cliente: "" });
  assert.ok(erros.numeroProcesso && erros.cliente);
});

test("formatarNumeroProcesso aplica a mascara CNJ progressivamente", () => {
  assert.equal(formatarNumeroProcesso("1"), "1");
  assert.equal(formatarNumeroProcesso("1234567"), "1234567");
  assert.equal(formatarNumeroProcesso("12345678"), "1234567-8");
  assert.equal(formatarNumeroProcesso("1234567890123"), "1234567-89.0123");
  assert.equal(
    formatarNumeroProcesso("12345678901234567890"),
    "1234567-89.0123.4.56.7890",
  );
});

test("formatarNumeroProcesso ignora nao-digitos e corta em 20", () => {
  assert.equal(
    formatarNumeroProcesso("12.345.678-90 abc 12345678901234567890"),
    "1234567-89.0123.4.56.7890",
  );
});

test("formatarValorCausa monetiza os digitos", () => {
  // Intl em pt-BR usa espaco NAO separavel (U+00A0) entre R$ e o numero
  const espacoNb = "\u00a0";
  assert.equal(formatarValorCausa(""), "");
  assert.equal(formatarValorCausa("abc"), "");
  assert.equal(formatarValorCausa("123456"), `R$${espacoNb}1.234,56`);
  // a mascara e tudo nao-digito: "R$ 1.234,56" vira os mesmos digitos 123456
  assert.equal(formatarValorCausa("R$ 1.234,56"), `R$${espacoNb}1.234,56`);
  assert.equal(formatarValorCausa("99"), `R$${espacoNb}0,99`);
});

test("formularioDoProcesso devolve o formulario vazio sem processo", () => {
  assert.deepEqual(formularioDoProcesso(null), FORMULARIO_VAZIO);
  assert.deepEqual(formularioDoProcesso(undefined), FORMULARIO_VAZIO);
});

test("formularioDoProcesso limpa numero CASO- e valor 'A definir'", () => {
  const form = formularioDoProcesso({
    numero: "CASO-42",
    cliente: "Maria",
    tipoAcao: "Consumidor - Prática Abusiva",
    vara: "1ª Vara Cível",
    status: "Instrução",
    valorCausa: "A definir",
    descricao: "texto",
  });
  assert.equal(form.numeroProcesso, "");
  assert.equal(form.valorCausa, "");
  assert.equal(form.cliente, "Maria");
  assert.equal(form.tipoAcao, "Consumidor - Prática Abusiva");
});

test("corpoDaCriacao monta o payload da API", () => {
  const corpo = corpoDaCriacao(
    {
      ...FORMULARIO_VAZIO,
      numeroProcesso: CNJ,
      tipoAcao: "Previdenciário - Concessão de Benefício",
      status: "Instrução",
      valorCausa: "1.000,00",
      descricao: "Descrição",
    },
    7,
  );
  assert.equal(corpo.cliente_id, 7);
  assert.equal(corpo.numero_processo, CNJ);
  assert.equal(corpo.area, "PREVIDENCIARIO");
  assert.equal(corpo.status, "EM_ANDAMENTO");
  assert.equal(corpo.observacoes, "1.000,00");
  assert.equal(corpo.descricao, "Descrição");
  assert.equal(corpo.tipo_demanda, "JUDICIAL");
});

test("corpoDaCriacao vira null quando o campo esta vazio", () => {
  const corpo = corpoDaCriacao(FORMULARIO_VAZIO, 1);
  assert.equal(corpo.numero_processo, null);
  assert.equal(corpo.observacoes, null);
  assert.equal(corpo.descricao, null);
});

test("corpoDaEdicao sem mudancas devolve objeto vazio", () => {
  const form = { ...FORMULARIO_VAZIO, numeroProcesso: CNJ };
  assert.deepEqual(corpoDaEdicao(form, form), {});
});

test("corpoDaEdicao so envia os campos que mudaram", () => {
  const inicial = { ...FORMULARIO_VAZIO };
  const form = { ...FORMULARIO_VAZIO, status: "Sentença" };
  assert.deepEqual(corpoDaEdicao(form, inicial), { status: "AGUARDANDO_SENTENCA" });
});

test("corpoDaEdicao com tudo mudado envia todos os campos", () => {
  const inicial = { ...FORMULARIO_VAZIO };
  const form = {
    ...FORMULARIO_VAZIO,
    numeroProcesso: CNJ,
    tipoAcao: "Consumidor - Reparação de Danos",
    status: "Concluído",
    vara: "2ª Vara Cível",
    valorCausa: "500,00",
    descricao: "nova",
  };
  const corpo = corpoDaEdicao(form, inicial);
  assert.equal(corpo.numero_processo, CNJ);
  assert.equal(corpo.area, "CONSUMIDOR");
  assert.equal(corpo.status, "CONCLUIDO");
  assert.equal(corpo.vara, "2ª Vara Cível");
  assert.equal(corpo.observacoes, "500,00");
  assert.equal(corpo.descricao, "nova");
});

test("querCriarPrazo exige titulo E data", () => {
  assert.equal(querCriarPrazo(FORMULARIO_VAZIO), false);
  assert.equal(
    querCriarPrazo({ ...FORMULARIO_VAZIO, prazoTitulo: "Prazo" }),
    false,
  );
  assert.equal(
    querCriarPrazo({ ...FORMULARIO_VAZIO, prazoData: "2026-12-31" }),
    false,
  );
  assert.equal(
    querCriarPrazo({
      ...FORMULARIO_VAZIO,
      prazoTitulo: "Prazo",
      prazoData: "2026-12-31",
    }),
    true,
  );
});

test("corpoDoPrimeiroPrazo monta o payload com titulo aparado", () => {
  const corpo = corpoDoPrimeiroPrazo(
    {
      ...FORMULARIO_VAZIO,
      prazoTitulo: "  Contrarrazões  ",
      prazoData: "2026-12-31",
      prazoTipo: "PROCESSUAL",
    },
    9,
  );
  assert.deepEqual(corpo, {
    caso_id: 9,
    titulo: "Contrarrazões",
    data_limite: "2026-12-31",
    tipo: "PROCESSUAL",
  });
});
