import "./setup-alias.mjs";

import assert from "node:assert/strict";
import test from "node:test";

const { saudacao, prazosEmAberto, contarUrgencias, proximosPrazos, resumoDosClientes } =
  await import("../src/lib/inicio.js");
const {
  rotuloDoTipo,
  filtrarClientes,
  acharClientePorNome,
  processosDoCliente,
  salvarNaLista,
} = await import("../src/lib/clientes.js");
const { tomDaEtapa, filtrarProcessos, prazosDoProcesso, ETAPAS } =
  await import("../src/lib/processos.js");

// ============================================================ inicio.js

test("saudacao cobre manha, tarde e noite", () => {
  assert.equal(saudacao(0), "Bom dia");
  assert.equal(saudacao(11), "Bom dia");
  assert.equal(saudacao(12), "Boa tarde");
  assert.equal(saudacao(17), "Boa tarde");
  assert.equal(saudacao(18), "Boa noite");
  assert.equal(saudacao(23), "Boa noite");
});

test("prazosEmAberto filtra os concluidos", () => {
  const prazos = [
    { id: 1, cumprido: false },
    { id: 2, cumprido: true },
    { id: 3, cumprido: false },
  ];
  assert.deepEqual(
    prazosEmAberto(prazos).map((p) => p.id),
    [1, 3],
  );
});

test("contarUrgencias separa vencidos/hoje dos proximos do limite", () => {
  const prazos = [
    { diasRestantes: -5 },
    { diasRestantes: -1 },
    { diasRestantes: 0 },
    { diasRestantes: 3 },
    { diasRestantes: 4 },
    { diasRestantes: 10 },
  ];
  assert.deepEqual(contarUrgencias(prazos), { urgentes: 3, pertoDeVencer: 1 });
});

test("proximosPrazos ordena por urgencia e corta em 6", () => {
  const prazos = Array.from({ length: 10 }, (_, i) => ({
    id: i,
    diasRestantes: 10 - i,
  }));
  const saida = proximosPrazos(prazos);

  assert.equal(saida.length, 6);
  const dias = saida.map((p) => p.diasRestantes);
  assert.deepEqual(dias, [...dias].sort((a, b) => a - b));
  // espalha o resultado de classificar() (grupo/detalhe) em cada prazo
  assert.ok(saida[0].grupo);
  assert.ok(saida[0].detalhe !== undefined);
});

test("resumoDosClientes usa fallback de areas quando vazias", () => {
  const clientes = [
    { id: 1, nome: "Maria", processosAtivos: 3, areas: ["BANCARIO"] },
    { id: 2, nome: "Joao", processosAtivos: 0, areas: [] },
    { id: 3, nome: "Ana", processosAtivos: 1 },
  ];
  const resumo = resumoDosClientes(clientes);
  assert.deepEqual(resumo[0].areas, ["BANCARIO"]);
  assert.deepEqual(resumo[1].areas, ["Cliente cadastrado"]);
  assert.deepEqual(resumo[2].areas, ["Cliente cadastrado"]);
  assert.equal(resumo[0].processos, 3);
});

// =========================================================== clientes.js

const CLIENTES = [
  {
    id: 1,
    nome: "Maria da Silva",
    tipo: "PF",
    documento: "12345678900",
    email: "maria@x.adv",
    cidade: "Paulo Afonso",
  },
  {
    id: 2,
    nome: "Padaria Central",
    tipo: "PJ",
    documento: "12345678000199",
    email: "contato@padaria.com",
    cidade: "Salvador",
  },
  {
    id: 3,
    nome: "Joao Souza",
    tipo: "PF",
    documento: "98765432100",
    email: "joao@x.adv",
    cidade: "Salvador",
  },
];

test("rotuloDoTipo traduz PF e PJ", () => {
  assert.equal(rotuloDoTipo("PF"), "Pessoa Física");
  assert.equal(rotuloDoTipo("PJ"), "Pessoa Jurídica");
  assert.equal(rotuloDoTipo("OUTRO"), "Pessoa Jurídica");
});

test("filtrarClientes busca por nome sem diferenciar maiusculas", () => {
  const achados = filtrarClientes(CLIENTES, { busca: "maria", tipo: "TODOS" });
  assert.deepEqual(achados.map((c) => c.id), [1]);
});

test("filtrarClientes busca em documento, email e cidade", () => {
  assert.equal(
    filtrarClientes(CLIENTES, { busca: "98765432100", tipo: "TODOS" })[0].id,
    3,
  );
  assert.equal(
    filtrarClientes(CLIENTES, { busca: "padaria.com", tipo: "TODOS" })[0].id,
    2,
  );
  assert.equal(
    filtrarClientes(CLIENTES, { busca: "salvador", tipo: "TODOS" }).length,
    2,
  );
});

test("filtrarClientes combina tipo e busca", () => {
  const achados = filtrarClientes(CLIENTES, { busca: "salvador", tipo: "PF" });
  assert.deepEqual(achados.map((c) => c.id), [3]);
  assert.deepEqual(
    filtrarClientes(CLIENTES, { busca: "salvador", tipo: "TODOS" }).map((c) => c.id),
    [2, 3],
  );
});

test("filtrarClientes sem correspondencia devolve vazio", () => {
  assert.deepEqual(filtrarClientes(CLIENTES, { busca: "naoexiste", tipo: "TODOS" }), []);
});

test("acharClientePorNome exato e case-insensitive, senao null", () => {
  assert.equal(acharClientePorNome(CLIENTES, "MARIA DA SILVA").id, 1);
  assert.equal(acharClientePorNome(CLIENTES, "Maria da Silva"), CLIENTES[0]);
  assert.equal(acharClientePorNome(CLIENTES, "Maria"), null);
});

test("processosDoCliente casa por id ou por nome", () => {
  const processos = [
    { id: 10, clienteId: 1, cliente: "Outro Nome" },
    { id: 11, clienteId: 99, cliente: "joao souza" },
    { id: 12, clienteId: 99, cliente: "Nao Vinculado" },
  ];
  const maria = CLIENTES[0];
  const joao = CLIENTES[2];
  assert.deepEqual(processosDoCliente(maria, processos).map((p) => p.id), [10]);
  assert.deepEqual(processosDoCliente(joao, processos).map((p) => p.id), [11]);
  assert.deepEqual(processosDoCliente(null, processos), []);
});

test("salvarNaLista insere novo no topo e atualiza existente por merge", () => {
  const novo = { id: 4, nome: "Nova Cliente" };
  const comNovo = salvarNaLista(CLIENTES, novo);
  assert.equal(comNovo[0].id, 4);
  assert.equal(comNovo.length, 4);

  const atualizado = { id: 2, nome: "Padaria Central Ltda" };
  const depois = salvarNaLista(CLIENTES, atualizado);
  assert.equal(depois.length, 3);
  assert.equal(depois[1].nome, "Padaria Central Ltda");
  // merge preserva os outros campos da linha original
  assert.equal(depois[1].documento, "12345678000199");
  // nao reordena quem ja existia
  assert.deepEqual(depois.map((c) => c.id), [1, 2, 3]);
});

// ========================================================== processos.js

test("ETAPAS cobrem as cinco etapas do funil", () => {
  assert.equal(ETAPAS.length, 5);
  assert.deepEqual(
    ETAPAS.map((e) => e.id),
    ["Petição inicial", "Instrução", "Sentença", "Recursal", "Concluído"],
  );
});

test("tomDaEtapa devolve a cor conhecida ou neutral", () => {
  assert.equal(tomDaEtapa("Instrução"), "primary");
  assert.equal(tomDaEtapa("Sentença"), "atencao");
  assert.equal(tomDaEtapa("Concluído"), "ok");
  assert.equal(tomDaEtapa("Etiqueta Desconhecida"), "neutral");
  assert.equal(tomDaEtapa(undefined), "neutral");
});

const PROCESSOS = [
  {
    id: 1,
    numero: "1234567-89.2026.8.26.0100",
    cliente: "Maria da Silva",
    tipoAcao: "Bancário - Revisional de Contrato",
    vara: "1ª Vara Cível",
    status: "Instrução",
  },
  {
    id: 2,
    numero: "0000001-35.2026.8.26.0100",
    cliente: "Joao Souza",
    tipoAcao: "Consumidor - Prática Abusiva",
    vara: "Juizado Especial Cível",
    status: "Petição inicial",
  },
  {
    id: 3,
    numero: "0000002-36.2026.8.26.0100",
    cliente: "Padaria Central",
    tipoAcao: "Previdenciário - Concessão de Benefício",
    vara: "Juizado Especial Federal",
    status: "Instrução",
  },
];

test("filtrarProcessos por status e por TODOS", () => {
  const instrucao = filtrarProcessos(PROCESSOS, { busca: "", status: "Instrução" });
  assert.deepEqual(instrucao.map((p) => p.id), [1, 3]);
  assert.equal(filtrarProcessos(PROCESSOS, { busca: "", status: "TODOS" }).length, 3);
});

test("filtrarProcessos busca em numero, cliente, tipoAcao e vara", () => {
  assert.deepEqual(
    filtrarProcessos(PROCESSOS, { busca: "joao", status: "TODOS" }).map((p) => p.id),
    [2],
  );
  assert.deepEqual(
    filtrarProcessos(PROCESSOS, { busca: "juizado", status: "TODOS" }).map((p) => p.id),
    [2, 3],
  );
  assert.deepEqual(
    filtrarProcessos(PROCESSOS, { busca: "previdenci", status: "TODOS" }).map((p) => p.id),
    [3],
  );
});

test("filtrarProcessos sem match devolve vazio", () => {
  assert.deepEqual(filtrarProcessos(PROCESSOS, { busca: "zzz", status: "TODOS" }), []);
});

test("prazosDoProcesso filtra por caso/numero e ordena por urgencia", () => {
  const prazos = [
    { casoId: 99, processo: "0000002-36.2026.8.26.0100", diasRestantes: 5 },
    { casoId: 99, processo: "0000002-36.2026.8.26.0100", diasRestantes: -2 },
    { casoId: 1, processo: "outro", diasRestantes: 1 },
    { casoId: 99, processo: "0000002-36.2026.8.26.0100", diasRestantes: 3 },
  ];
  const doProcesso = prazosDoProcesso(PROCESSOS[2], prazos);
  assert.deepEqual(doProcesso.map((p) => p.diasRestantes), [-2, 3, 5]);
  assert.deepEqual(prazosDoProcesso(null, prazos), []);
});
