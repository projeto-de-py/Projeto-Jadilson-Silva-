import { IconChevronLeft, IconChevronRight, IconPlus } from "symbols-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";

const VISOES = [
  { id: "mes", rotulo: "Mês" },
  { id: "semana", rotulo: "Semana" },
  { id: "dia", rotulo: "Dia" },
  { id: "lista", rotulo: "Lista" },
];

const BOTAO_DE_SETA = "text-ink-muted hover:bg-surface-muted hover:text-ink flex size-10 items-center justify-center rounded-input transition-colors";

function NavegacaoDoPeriodo({ aoAnterior, aoHoje, aoProximo }) {
  return (
    <div className="flex items-center gap-1">
      <button type="button" aria-label="Anterior" onClick={aoAnterior} className={BOTAO_DE_SETA}>
        <IconChevronLeft className="size-4" fill="currentColor" />
      </button>
      <button type="button" onClick={aoHoje} className="text-13 text-ink hover:bg-surface-muted h-10 rounded-input px-4 font-medium transition-colors">
        Hoje
      </button>
      <button type="button" aria-label="Próximo" onClick={aoProximo} className={BOTAO_DE_SETA}>
        <IconChevronRight className="size-4" fill="currentColor" />
      </button>
    </div>
  );
}

function SeletorDeVisao({ visao, aoMudar }) {
  return (
    <div role="group" aria-label="Visão da agenda" className="bg-surface-muted border-border flex rounded-input border p-1">
      {VISOES.map((opcao) => (
        <button
          key={opcao.id}
          type="button"
          aria-pressed={visao === opcao.id}
          onClick={() => aoMudar(opcao.id)}
          className={cn(
            "text-13 h-8 rounded-input px-4 font-medium transition-colors",
            visao === opcao.id ? "bg-primary text-primary-foreground" : "text-ink-muted hover:text-ink",
          )}
        >
          {opcao.rotulo}
        </button>
      ))}
    </div>
  );
}

export function BarraDaAgenda({ titulo, visao, aoMudarVisao, aoAnterior, aoHoje, aoProximo, aoCriarEvento }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="font-heading text-24 font-bold tracking-tight text-ink whitespace-nowrap first-letter:uppercase">{titulo}</h2>
        <NavegacaoDoPeriodo aoAnterior={aoAnterior} aoHoje={aoHoje} aoProximo={aoProximo} />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <SeletorDeVisao visao={visao} aoMudar={aoMudarVisao} />
        <Button variant="primary" className="gap-2" onClick={aoCriarEvento}>
          <IconPlus className="size-4" fill="currentColor" />
          Novo evento
        </Button>
      </div>
    </div>
  );
}
