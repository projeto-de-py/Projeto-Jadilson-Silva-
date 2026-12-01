export const rotuloDoTipo = (tipo) => (tipo === "PF" ? "Pessoa Física" : "Pessoa Jurídica");

export function filtrarClientes(clientes, { busca, tipo }) {
  const termo = busca.toLowerCase();
  return clientes.filter((cliente) => {
    const bateTipo = tipo === "TODOS" || cliente.tipo === tipo;
    const bateBusca = [cliente.nome, cliente.documento, cliente.email, cliente.cidade].some((campo) =>
      campo.toLowerCase().includes(termo),
    );
    return bateTipo && bateBusca;
  });
}

export function acharClientePorNome(clientes, nome) {
  const alvo = nome.toLowerCase();
  return clientes.find((cliente) => cliente.nome.toLowerCase() === alvo) ?? null;
}

export function processosDoCliente(cliente, processos) {
  if (!cliente) return [];
  const nome = cliente.nome.toLowerCase();
  return processos.filter((processo) => processo.clienteId === cliente.id || processo.cliente.toLowerCase() === nome);
}

export function salvarNaLista(clientes, salvo) {
  const indice = clientes.findIndex((cliente) => cliente.id === salvo.id);
  if (indice < 0) return [salvo, ...clientes];
  return clientes.map((cliente, i) => (i === indice ? { ...cliente, ...salvo } : cliente));
}
