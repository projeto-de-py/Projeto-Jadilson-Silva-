import { NavLink } from "react-router-dom";
import { IconArrowUpRight } from "symbols-react";
import { Card } from "@/components/ui";

function CabecalhoDoPainel({ titulo, descricao, para, rotuloDoLink }) {
  return (
    <div className="flex items-start justify-between gap-4 p-6 pb-4 sm:px-7 sm:pt-6">
      <div>
        <h3 className="text-18 text-ink font-semibold tracking-tight">{titulo}</h3>
        <p className="text-13 text-ink-muted mt-1">{descricao}</p>
      </div>
      <NavLink
        to={para}
        className="squircle text-13 text-ink-muted hover:text-ink hover:bg-surface-muted inline-flex shrink-0 items-center gap-1.5 rounded-input px-3 py-1.5 font-medium transition-colors"
      >
        {rotuloDoLink}
        <IconArrowUpRight className="size-3.5" fill="currentColor" />
      </NavLink>
    </div>
  );
}

function PainelVazio({ titulo, descricao }) {
  return (
    <div className="border-t border-border px-6 py-10 text-center sm:px-7">
      <p className="text-14 font-medium text-ink">{titulo}</p>
      <p className="text-13 text-ink-muted mt-1">{descricao}</p>
    </div>
  );
}

function PainelFalha({ titulo, detalhe }) {
  return (
    <div className="border-t border-border px-6 py-10 text-center sm:px-7">
      <p role="alert" className="text-14 font-medium text-status-vencido-ink">
        {titulo}
      </p>
      <p className="text-13 text-ink-muted mt-1">{detalhe}</p>
    </div>
  );
}

function PainelCarregando({ rotulo }) {
  return (
    <div className="border-t border-border px-6 py-10 text-center sm:px-7">
      <p role="status" className="text-14 text-ink-muted">
        {rotulo}
      </p>
    </div>
  );
}

export function PainelDaHome({
  titulo,
  descricao,
  para,
  rotuloDoLink,
  vazio,
  quantidade,
  carregando,
  erro,
  erroTitulo = "Não foi possível carregar",
  carregandoTitulo = "Carregando…",
  className = "",
  children,
}) {
  return (
    <Card className={`overflow-hidden ${className}`}>
      <CabecalhoDoPainel titulo={titulo} descricao={descricao} para={para} rotuloDoLink={rotuloDoLink} />
      {erro ? (
        <PainelFalha titulo={erroTitulo} detalhe={erro} />
      ) : carregando ? (
        <PainelCarregando rotulo={carregandoTitulo} />
      ) : quantidade === 0 ? (
        <PainelVazio titulo={vazio.titulo} descricao={vazio.descricao} />
      ) : (
        <ul className="divide-border divide-y border-t border-border">{children}</ul>
      )}
    </Card>
  );
}
