import { IconListBullet, IconMagnifyingglass, IconRectangle3Group } from "symbols-react";
import { Dropdown, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ETAPAS } from "@/lib/processos";

const VISOES = [
  { id: "lista", rotulo: "Lista", icone: IconListBullet },
  { id: "funil", rotulo: "Funil", icone: IconRectangle3Group },
];

const OPCOES_DE_ESTAGIO = [
  { value: "TODOS", label: "Todos os estágios" },
  ...ETAPAS.map((etapa) => ({ value: etapa.id, label: etapa.id })),
];

function SeletorDeVisao({ visao, aoMudar }) {
  return (
    <div role="group" aria-label="Modo de visualização" className="bg-surface-muted border-border flex rounded-input border p-0.5">
      {VISOES.map((opcao) => (
        <button
          key={opcao.id}
          type="button"
          aria-pressed={visao === opcao.id}
          onClick={() => aoMudar(opcao.id)}
          className={cn(
            "inline-flex h-10 items-center gap-2 rounded-input px-4 text-13 font-medium transition-colors",
            visao === opcao.id ? "bg-primary text-primary-foreground" : "text-ink-muted hover:text-ink",
          )}
        >
          <opcao.icone className="size-3.5" fill="currentColor" />
          {opcao.rotulo}
        </button>
      ))}
    </div>
  );
}

export function FiltrosProcessos({ busca, aoMudarBusca, status, aoMudarStatus, visao, aoMudarVisao }) {
  return (
    <div className="bg-surface border-border flex flex-col gap-4 rounded-card border p-4 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <IconMagnifyingglass
          fill="currentColor"
          className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        />
        <Input
          placeholder="Buscar por número CNJ, cliente, tipo de ação ou vara..."
          className="ps-9"
          value={busca}
          onChange={(evento) => aoMudarBusca(evento.target.value)}
        />
      </div>
      {visao === "lista" && (
        <div className="sm:w-52">
          <Dropdown aria-label="Filtrar por estágio" value={status} onChange={aoMudarStatus} options={OPCOES_DE_ESTAGIO} />
        </div>
      )}
      <SeletorDeVisao visao={visao} aoMudar={aoMudarVisao} />
    </div>
  );
}
