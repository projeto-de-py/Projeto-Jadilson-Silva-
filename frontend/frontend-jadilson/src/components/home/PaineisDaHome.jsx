import { NavLink } from "react-router-dom";
import { IconDocument, IconHammer } from "symbols-react";
import { Avatar, Badge } from "@/components/ui";
import { dataCurta } from "@/lib/inicio";
import { tomDaEtapa } from "@/lib/processos";
import { PainelDaHome } from "./PainelDaHome";

const LINHA_SIMPLES = "hover:bg-surface-muted/60 flex items-center gap-4 px-6 py-4 transition-colors sm:px-7";

function ProximoPrazoDoProcesso({ proximo, situacao }) {
  if (!proximo) return <p className="text-12 text-ink-muted lg:text-right">Sem prazo em aberto</p>;

  return (
    <div className="flex items-center justify-between gap-4 lg:justify-end">
      <div className="min-w-0 lg:text-right">
        <p className="text-13 text-ink truncate font-medium">{proximo.titulo}</p>
        <p className="text-12 text-ink-muted tabular-nums mt-0.5">{dataCurta(proximo.dataLimite)}</p>
      </div>
      <Badge tone={situacao.tom} className="shrink-0">
        {situacao.rotulo}
      </Badge>
    </div>
  );
}

export function PainelDeProcessos({ processos, carregando, erro }) {
  return (
    <PainelDaHome
      titulo="Painel de processos"
      descricao="Fase atual e o próximo prazo de cada processo."
      para="/processos"
      rotuloDoLink="Ver processos"
      quantidade={processos.length}
      carregando={carregando}
      erro={erro}
      erroTitulo="Não foi possível carregar os processos"
      carregandoTitulo="Carregando processos…"
      vazio={{
        titulo: "Nenhum processo cadastrado ainda",
        descricao: "Clique em “Novo Processo” no topo para registrar o primeiro caso no banco de dados.",
      }}
    >
      {processos.map((processo) => (
        <li key={processo.id}>
          <NavLink
            to={`/processos?id=${processo.id}`}
            className="hover:bg-surface-muted/60 grid items-center gap-4 px-6 py-4.5 transition-colors sm:px-7 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.2fr)]"
          >
            <div className="min-w-0 space-y-0.5">
              <p className="text-14 text-ink truncate font-semibold">{processo.cliente}</p>
              <p className="text-12 text-ink-muted tabular-nums truncate">{processo.numero}</p>
              <p className="text-12 text-ink-muted truncate">{processo.vara}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge tone={tomDaEtapa(processo.status)}>{processo.status}</Badge>
              <span className="text-12 text-ink-muted">Aberto em {processo.criadoEm}</span>
            </div>
            <ProximoPrazoDoProcesso proximo={processo.proximo} situacao={processo.situacao} />
          </NavLink>
        </li>
      ))}
    </PainelDaHome>
  );
}

export function PainelDePrazos({ prazos, carregando, erro }) {
  return (
    <PainelDaHome
      titulo="Próximos prazos"
      descricao="Vencimentos e audiências em ordem de data."
      para="/prazos"
      rotuloDoLink="Ver prazos"
      className="h-full"
      quantidade={prazos.length}
      carregando={carregando}
      erro={erro}
      erroTitulo="Não foi possível carregar os prazos"
      carregandoTitulo="Carregando prazos…"
      vazio={{
        titulo: "Nenhum prazo pendente",
        descricao: "Os prazos vinculados aos processos aparecerão aqui por ordem de urgência.",
      }}
    >
      {prazos.map((prazo) => {
        const TipoIcone = prazo.tipo === "Audiência" ? IconHammer : IconDocument;
        return (
          <li key={prazo.id}>
            <NavLink to="/prazos" className={LINHA_SIMPLES}>
              <span className="bg-surface-muted text-accent flex size-10 shrink-0 items-center justify-center rounded-badge">
                <TipoIcone className="size-4" fill="currentColor" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-14 text-ink truncate font-semibold">{prazo.titulo}</p>
                <p className="text-12 text-ink-muted truncate">
                  {prazo.cliente} · {dataCurta(prazo.dataLimite)}
                </p>
              </div>
              <Badge tone={prazo.tom} className="shrink-0">
                {prazo.rotulo}
              </Badge>
            </NavLink>
          </li>
        );
      })}
    </PainelDaHome>
  );
}

export function PainelDeClientes({ clientes, carregando, erro }) {
  return (
    <PainelDaHome
      titulo="Clientes"
      descricao="Quem você atende e quantos processos tem."
      para="/clientes"
      rotuloDoLink="Ver clientes"
      className="h-full"
      quantidade={clientes.length}
      carregando={carregando}
      erro={erro}
      erroTitulo="Não foi possível carregar os clientes"
      carregandoTitulo="Carregando clientes…"
      vazio={{
        titulo: "Nenhum cliente cadastrado",
        descricao: "Cadastre o primeiro cliente para vincular processos e contratos.",
      }}
    >
      {clientes.map((cliente) => (
        <li key={cliente.id ?? cliente.nome}>
          <NavLink to="/clientes" className={LINHA_SIMPLES}>
            <Avatar nome={cliente.nome} size="md" />
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-14 text-ink truncate font-semibold">{cliente.nome}</p>
              <p className="text-12 text-ink-muted truncate">{cliente.areas.join(" · ")}</p>
            </div>
            <span className="text-12 text-ink-muted shrink-0 tabular-nums">
              {cliente.processos} {cliente.processos === 1 ? "processo" : "processos"}
            </span>
          </NavLink>
        </li>
      ))}
    </PainelDaHome>
  );
}
