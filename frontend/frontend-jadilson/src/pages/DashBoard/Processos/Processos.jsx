import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { IconFolderBadgePlus } from "symbols-react";
import { Button, HairlineEmptyState } from "@/components/ui";
import { ModalCadastrarProcesso } from "@/components/modais/ModalCadastrarProcesso";
import { DrawerDetalheProcesso } from "@/components/processos/DrawerDetalheProcesso";
import { FiltrosProcessos } from "@/components/processos/FiltrosProcessos";
import { FunilDeProcessos } from "@/components/processos/FunilDeProcessos";
import { ListaDeProcessos } from "@/components/processos/ListaDeProcessos";
import { ModalArquivarProcesso } from "@/components/processos/ModalArquivarProcesso";
import { useCarteira } from "@/data/escritorio";
import { useArquivarProcesso } from "@/hooks/useArquivarProcesso";
import { filtrarProcessos, prazosDoProcesso } from "@/lib/processos";

const MENSAGEM_SEM_RESULTADO = "Nenhum processo corresponde aos termos pesquisados.";
const MENSAGEM_SEM_PROCESSOS = "Nenhum processo cadastrado no banco de dados. Adicione o primeiro processo para começar.";

function BotaoNovoProcesso({ aoCriar, className }) {
  return (
    <Button variant="primary" onClick={aoCriar} className={className}>
      <IconFolderBadgePlus className="size-4" fill="currentColor" />
      Novo Processo
    </Button>
  );
}

function CabecalhoProcessos({ quantidade, aoCriar }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-heading text-24 font-bold tracking-tight text-ink">Gestão de Processos</h2>
        <p className="text-14 text-ink-muted">
          {quantidade} {quantidade === 1 ? "processo" : "processos"} · acompanhe por lista ou pelo funil de etapas.
        </p>
      </div>
      <BotaoNovoProcesso aoCriar={aoCriar} className="shrink-0 gap-2" />
    </div>
  );
}

export function Processos() {
  const navegar = useNavigate();
  const [parametros, setParametros] = useSearchParams();
  const { processos, prazos, setProcessos } = useCarteira();

  const [busca, setBusca] = useState(() => parametros.get("busca") || "");
  const [status, setStatus] = useState("TODOS");
  const [visao, setVisao] = useState("lista");
  const [processoSelecionado, setProcessoSelecionado] = useState(null);
  const [cadastroAberto, setCadastroAberto] = useState(false);
  const [processoEmEdicao, setProcessoEmEdicao] = useState(null);

  const idNaUrl = parametros.get("id");
  const processoDetalhe = useMemo(
    () => processoSelecionado ?? (idNaUrl ? processos.find((processo) => String(processo.id) === idNaUrl) ?? null : null),
    [processoSelecionado, idNaUrl, processos],
  );
  const processosFiltrados = useMemo(() => filtrarProcessos(processos, { busca, status }), [processos, busca, status]);
  const prazosDoDetalhe = useMemo(() => prazosDoProcesso(processoDetalhe, prazos), [processoDetalhe, prazos]);

  function fecharDetalhe() {
    setProcessoSelecionado(null);
    if (!parametros.has("id")) return;
    const restantes = new URLSearchParams(parametros);
    restantes.delete("id");
    setParametros(restantes, { replace: true });
  }

  const arquivamento = useArquivarProcesso({
    setProcessos,
    aoArquivar: (processo) => {
      if (processoDetalhe?.id === processo.id) fecharDetalhe();
    },
  });

  const acoes = {
    verAndamentos: setProcessoSelecionado,
    abrirDocumentos: (processo) => navegar(processo.clienteId ? `/documentos?cliente=${processo.clienteId}` : "/documentos"),
    editar: setProcessoEmEdicao,
    arquivar: arquivamento.pedirArquivamento,
  };

  function abrirCliente(processo) {
    const nome = encodeURIComponent(processo.cliente);
    fecharDetalhe();
    navegar(`/clientes?busca=${nome}&cliente=${nome}`);
  }

  function criarPrazo(processo) {
    fecharDetalhe();
    navegar(`/prazos?novo=1&processo=${processo.id}`);
  }

  function atualizarProcesso(atualizado) {
    setProcessos((lista) => lista.map((processo) => (processo.id === atualizado.id ? atualizado : processo)));
    setProcessoSelecionado((atual) => (atual?.id === atualizado.id ? atualizado : atual));
  }

  return (
    <div className="space-y-8">
      <CabecalhoProcessos quantidade={processosFiltrados.length} aoCriar={() => setCadastroAberto(true)} />

      <FiltrosProcessos
        busca={busca}
        aoMudarBusca={setBusca}
        status={status}
        aoMudarStatus={setStatus}
        visao={visao}
        aoMudarVisao={setVisao}
      />

      {processosFiltrados.length === 0 ? (
        <HairlineEmptyState
          titulo="Nenhum processo encontrado"
          descricao={busca ? MENSAGEM_SEM_RESULTADO : MENSAGEM_SEM_PROCESSOS}
          acao={<BotaoNovoProcesso aoCriar={() => setCadastroAberto(true)} className="gap-2" />}
        />
      ) : visao === "lista" ? (
        <ListaDeProcessos processos={processosFiltrados} acoes={acoes} />
      ) : (
        <FunilDeProcessos processos={processosFiltrados} aoAbrir={setProcessoSelecionado} />
      )}

      <DrawerDetalheProcesso
        processo={processoDetalhe}
        prazos={prazosDoDetalhe}
        acoes={acoes}
        aoFechar={fecharDetalhe}
        aoAbrirCliente={abrirCliente}
        aoCriarPrazo={criarPrazo}
      />

      <ModalCadastrarProcesso
        open={cadastroAberto}
        onOpenChange={setCadastroAberto}
        onProcessoSalvo={(novo) => setProcessos((lista) => [novo, ...lista])}
      />

      {processoEmEdicao && (
        <ModalCadastrarProcesso
          key={processoEmEdicao.id}
          open
          processo={processoEmEdicao}
          onOpenChange={(aberto) => !aberto && setProcessoEmEdicao(null)}
          onProcessoSalvo={atualizarProcesso}
        />
      )}

      <ModalArquivarProcesso
        processo={arquivamento.processoParaArquivar}
        arquivando={arquivamento.arquivando}
        aoConfirmar={arquivamento.confirmar}
        aoCancelar={arquivamento.cancelar}
      />
    </div>
  );
}
