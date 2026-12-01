import { useMemo, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { BarraDaAgenda } from "@/components/agenda/BarraDaAgenda";
import { DrawerDoEvento } from "@/components/agenda/DrawerDoEvento";
import { ModalNovoEvento } from "@/components/agenda/ModalNovoEvento";
import { PainelLateral } from "@/components/agenda/PainelLateral";
import { VisaoHoras } from "@/components/agenda/VisaoHoras";
import { VisaoLista } from "@/components/agenda/VisaoLista";
import { VisaoMes } from "@/components/agenda/VisaoMes";
import { useAgenda } from "@/hooks/useAgenda";
import { dataDoFormulario, diasDaVisao, eventosDoDia, mudarPeriodo, novoEventoVazio, tituloDoPeriodo } from "@/lib/agenda";
import { HOJE } from "@/lib/prazos";

export function Agenda() {
  const { user, csrf } = useOutletContext();
  const [parametros] = useSearchParams();
  const { eventos, contribuidores, erro, carregando, criarEvento, excluirEvento } = useAgenda(csrf);

  const [dataDeReferencia, setDataDeReferencia] = useState(HOJE);
  const [visao, setVisao] = useState("mes");
  const [tiposOcultos, setTiposOcultos] = useState(() => new Set());
  const [eventoAberto, setEventoAberto] = useState(null);
  const [novoEvento, setNovoEvento] = useState(() =>
    parametros.get("novo") === "1" ? novoEventoVazio(HOJE, user.id) : null,
  );

  const eventosVisiveis = useMemo(() => eventos.filter((evento) => !tiposOcultos.has(evento.tipo)), [eventos, tiposOcultos]);
  const doDia = (dia) => eventosDoDia(eventosVisiveis, dia);

  function alternarTipo(tipo) {
    setTiposOcultos((atuais) => {
      const proximos = new Set(atuais);
      if (!proximos.delete(tipo)) proximos.add(tipo);
      return proximos;
    });
  }

  function abrirNovoEvento(dia, hora) {
    setNovoEvento(novoEventoVazio(dia, user.id, hora));
  }

  function escolherDia(dia) {
    setDataDeReferencia(dia);
    setVisao("dia");
  }

  async function salvarNovoEvento(evento) {
    evento.preventDefault();
    if (!novoEvento.titulo.trim()) return;
    if (!(await criarEvento(novoEvento))) return;
    setDataDeReferencia(dataDoFormulario(novoEvento));
    setNovoEvento(null);
  }

  async function excluirEventoAberto(id) {
    if (await excluirEvento(id)) setEventoAberto(null);
  }

  return (
    <div className="space-y-6">
      {erro && <p role="alert" className="text-status-vencido-ink text-13">{erro}</p>}
      {carregando && <p role="status" className="text-ink-muted text-13">Carregando agenda...</p>}

      <BarraDaAgenda
        titulo={tituloDoPeriodo(dataDeReferencia, visao)}
        visao={visao}
        aoMudarVisao={setVisao}
        aoAnterior={() => setDataDeReferencia((data) => mudarPeriodo(data, visao, -1))}
        aoHoje={() => setDataDeReferencia(HOJE)}
        aoProximo={() => setDataDeReferencia((data) => mudarPeriodo(data, visao, 1))}
        aoCriarEvento={() => abrirNovoEvento(dataDeReferencia)}
      />

      <div className="grid gap-6 xl:grid-cols-[256px_1fr]">
        <PainelLateral
          dataDeReferencia={dataDeReferencia}
          aoEscolherData={setDataDeReferencia}
          eventos={eventos}
          eventosVisiveis={eventosVisiveis}
          ocultos={tiposOcultos}
          aoAlternarTipo={alternarTipo}
        />

        <div className="bg-surface border-border min-w-0 overflow-hidden rounded-card border">
          {visao === "mes" && (
            <VisaoMes
              dataDeReferencia={dataDeReferencia}
              eventosDoDia={doDia}
              aoCriar={abrirNovoEvento}
              aoAbrir={setEventoAberto}
              aoEscolherDia={escolherDia}
            />
          )}
          {(visao === "semana" || visao === "dia") && (
            <VisaoHoras
              dias={diasDaVisao(dataDeReferencia, visao)}
              eventosDoDia={doDia}
              aoCriar={abrirNovoEvento}
              aoAbrir={setEventoAberto}
            />
          )}
          {visao === "lista" && <VisaoLista dataDeReferencia={dataDeReferencia} eventos={eventosVisiveis} aoAbrir={setEventoAberto} />}
        </div>
      </div>

      <DrawerDoEvento
        evento={eventoAberto}
        usuario={user}
        contribuidores={contribuidores}
        aoFechar={() => setEventoAberto(null)}
        aoExcluir={excluirEventoAberto}
      />

      <ModalNovoEvento
        novo={novoEvento}
        contribuidores={contribuidores}
        usuarioId={user.id}
        aoMudar={(alteracao) => setNovoEvento((atual) => ({ ...atual, ...alteracao }))}
        aoSalvar={salvarNovoEvento}
        aoCancelar={() => setNovoEvento(null)}
      />
    </div>
  );
}
