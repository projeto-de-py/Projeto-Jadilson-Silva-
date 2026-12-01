import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { IconClock, IconPlus } from "symbols-react";
import { Button, EmptyState } from "@/components/ui";
import { FiltrosPrazos } from "@/components/prazos/FiltrosPrazos";
import { ListaDePrazos } from "@/components/prazos/ListaDePrazos";
import { ModalNovoPrazo } from "@/components/prazos/ModalNovoPrazo";
import { ResumoDePrazos } from "@/components/prazos/ResumoDePrazos";
import { notificarAtualizacaoDados, useCarteira } from "@/data/escritorio";
import { useAlternarPrazo } from "@/hooks/useAlternarPrazo";
import { percentualCumprido, prepararPrazos } from "@/lib/prazos";

const MENSAGEM_SEM_RESULTADO = "Nenhum prazo corresponde aos filtros aplicados.";
const MENSAGEM_SEM_PRAZOS = "Nenhum prazo cadastrado no banco de dados. Clique em 'Novo Prazo' acima para adicionar o primeiro.";

function CabecalhoPrazos({ aoCriar }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-heading text-24 font-bold tracking-tight text-ink">Central de Prazos</h2>
        <p className="text-14 text-ink-muted">Prazos e audiências salvos no banco de dados e ordenados por urgência.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button variant="primary" onClick={aoCriar} className="shrink-0 gap-2">
          <IconPlus className="size-4" fill="currentColor" />
          Novo Prazo
        </Button>
      </div>
    </div>
  );
}

export function Prazos() {
  const [parametros, setParametros] = useSearchParams();
  const { prazos, processos, setPrazos } = useCarteira();
  const alternarPrazo = useAlternarPrazo(setPrazos);

  const [busca, setBusca] = useState(() => parametros.get("busca") || "");
  const [area, setArea] = useState("TODAS");
  const [novoPrazoAbertoPeloBotao, setNovoPrazoAbertoPeloBotao] = useState(false);

  const novoPrazoAberto = novoPrazoAbertoPeloBotao || parametros.get("novo") === "1";
  const processoPreSelecionado = parametros.get("processo") || "";

  const prazosFiltrados = useMemo(() => prepararPrazos(prazos, { busca, area }), [prazos, busca, area]);
  const abertos = prazosFiltrados.filter((prazo) => !prazo.cumprido);
  const cumpridos = prazosFiltrados.filter((prazo) => prazo.cumprido);

  function fecharNovoPrazo() {
    setNovoPrazoAbertoPeloBotao(false);
    if (!parametros.has("novo") && !parametros.has("processo")) return;
    const restantes = new URLSearchParams(parametros);
    restantes.delete("novo");
    restantes.delete("processo");
    setParametros(restantes, { replace: true });
  }

  function aoMudarModal(aberto) {
    if (aberto) setNovoPrazoAbertoPeloBotao(true);
    else fecharNovoPrazo();
  }

  function adicionarPrazo(novoPrazo) {
    setPrazos((atuais) => [novoPrazo, ...atuais]);
    notificarAtualizacaoDados();
  }

  return (
    <div className="space-y-8">
      <CabecalhoPrazos aoCriar={() => setNovoPrazoAbertoPeloBotao(true)} />

      <ResumoDePrazos
        abertos={abertos}
        cumpridos={cumpridos.length}
        total={prazosFiltrados.length}
        percentual={percentualCumprido(cumpridos.length, prazosFiltrados.length)}
      />

      <FiltrosPrazos busca={busca} aoMudarBusca={setBusca} area={area} aoMudarArea={setArea} />

      {prazosFiltrados.length === 0 ? (
        <EmptyState
          icon={IconClock}
          titulo="Nenhum prazo encontrado"
          descricao={busca ? MENSAGEM_SEM_RESULTADO : MENSAGEM_SEM_PRAZOS}
        />
      ) : (
        <ListaDePrazos abertos={abertos} cumpridos={cumpridos} aoAlternar={alternarPrazo} />
      )}

      <ModalNovoPrazo
        key={processoPreSelecionado || "novo"}
        open={novoPrazoAberto}
        onOpenChange={aoMudarModal}
        processos={processos}
        processoInicial={processoPreSelecionado}
        aoSalvar={adicionarPrazo}
      />
    </div>
  );
}
