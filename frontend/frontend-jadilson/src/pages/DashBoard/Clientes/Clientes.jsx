import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { IconPerson2, IconPersonBadgePlus } from "symbols-react";
import { Button, EmptyState } from "@/components/ui";
import { CartaoCliente } from "@/components/clientes/CartaoCliente";
import { DrawerDetalheCliente } from "@/components/clientes/DrawerDetalheCliente";
import { FiltrosClientes } from "@/components/clientes/FiltrosClientes";
import { ModalRemoverCliente } from "@/components/clientes/ModalRemoverCliente";
import { ModalCadastrarCliente } from "@/components/modais/ModalCadastrarCliente";
import { useCarteira } from "@/data/escritorio";
import { useRemocaoDeCliente } from "@/hooks/useRemocaoDeCliente";
import { acharClientePorNome, filtrarClientes, processosDoCliente, salvarNaLista } from "@/lib/clientes";

const MENSAGEM_SEM_RESULTADO = "Nenhum cliente corresponde ao termo pesquisado. Tente outra busca ou limpe o filtro.";
const MENSAGEM_SEM_CLIENTES = "Você ainda não possui clientes cadastrados. Clique no botão acima para adicionar o primeiro.";

function CabecalhoClientes({ aoCriar }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-heading text-24 font-bold tracking-tight text-ink">Gestão de Clientes</h2>
        <p className="text-14 text-ink-muted">
          Cadastre, edite e acompanhe os clientes vinculados aos casos do escritório no banco de dados.
        </p>
      </div>
      <Button variant="primary" onClick={aoCriar} className="shrink-0 gap-2">
        <IconPersonBadgePlus className="size-4" fill="currentColor" />
        Novo Cliente
      </Button>
    </div>
  );
}

export function Clientes() {
  const [parametros, setParametros] = useSearchParams();
  const navigate = useNavigate();
  const { clientes, processos, setClientes } = useCarteira();

  const [busca, setBusca] = useState(() => parametros.get("busca") || "");
  const [tipo, setTipo] = useState("TODOS");
  const [clienteSelecionado, setClienteSelecionado] = useState(null);
  const [modalAberto, setModalAberto] = useState(false);
  const [clienteEmEdicao, setClienteEmEdicao] = useState(null);
  const remocao = useRemocaoDeCliente(setClientes);

  const nomeNaUrl = parametros.get("cliente");
  const clienteDetalhe = useMemo(
    () => clienteSelecionado ?? (nomeNaUrl ? acharClientePorNome(clientes, nomeNaUrl) : null),
    [clienteSelecionado, nomeNaUrl, clientes],
  );
  const processosDoDetalhe = useMemo(() => processosDoCliente(clienteDetalhe, processos), [clienteDetalhe, processos]);
  const clientesFiltrados = useMemo(() => filtrarClientes(clientes, { busca, tipo }), [clientes, busca, tipo]);

  function fecharDetalhe() {
    setClienteSelecionado(null);
    if (!parametros.has("cliente")) return;
    const restantes = new URLSearchParams(parametros);
    restantes.delete("cliente");
    setParametros(restantes, { replace: true });
  }

  function abrirFormulario(cliente = null) {
    setClienteEmEdicao(cliente);
    setModalAberto(true);
  }

  function editarAPartirDoDetalhe(cliente) {
    fecharDetalhe();
    abrirFormulario(cliente);
  }

  function abrirProcesso(processo) {
    fecharDetalhe();
    navigate(`/processos?id=${processo.id}`);
  }

  function aoMudarFormulario(aberto) {
    setModalAberto(aberto);
    if (!aberto) setClienteEmEdicao(null);
  }

  return (
    <div className="space-y-8">
      <CabecalhoClientes aoCriar={() => abrirFormulario()} />

      <FiltrosClientes busca={busca} aoMudarBusca={setBusca} tipo={tipo} aoMudarTipo={setTipo} />

      {clientesFiltrados.length === 0 ? (
        <EmptyState
          icon={IconPerson2}
          titulo="Nenhum cliente encontrado"
          descricao={busca ? MENSAGEM_SEM_RESULTADO : MENSAGEM_SEM_CLIENTES}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
          {clientesFiltrados.map((cliente) => (
            <CartaoCliente
              key={cliente.id}
              cliente={cliente}
              aoEditar={abrirFormulario}
              aoRemover={remocao.pedirRemocao}
              aoVerProcessos={setClienteSelecionado}
            />
          ))}
        </div>
      )}

      <DrawerDetalheCliente
        cliente={clienteDetalhe}
        processos={processosDoDetalhe}
        aoFechar={fecharDetalhe}
        aoEditar={editarAPartirDoDetalhe}
        aoAbrirProcesso={abrirProcesso}
      />

      <ModalCadastrarCliente
        open={modalAberto}
        onOpenChange={aoMudarFormulario}
        clienteEmEdicao={clienteEmEdicao}
        onClienteSalvo={(salvo) => setClientes((lista) => salvarNaLista(lista, salvo))}
      />

      <ModalRemoverCliente
        cliente={remocao.clienteParaRemover}
        removendo={remocao.removendo}
        aoConfirmar={remocao.confirmar}
        aoCancelar={remocao.cancelar}
      />
    </div>
  );
}
