import { IconMagnifyingglass } from "symbols-react";
import { Input, Select } from "@/components/ui";

export function FiltrosPrazos({ busca, aoMudarBusca, area, aoMudarArea }) {
  return (
    <div className="bg-surface border-border flex flex-col gap-4 rounded-card border p-4 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <IconMagnifyingglass
          fill="currentColor"
          className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        />
        <Input
          placeholder="Buscar por título, cliente ou número do processo..."
          className="ps-9"
          value={busca}
          onChange={(evento) => aoMudarBusca(evento.target.value)}
        />
      </div>
      <div className="sm:w-56">
        <Select value={area} onChange={(evento) => aoMudarArea(evento.target.value)} className="h-10 text-14">
          <option value="TODAS">Todas as áreas</option>
          <option value="Bancário">Bancário</option>
          <option value="Previdenciário">Previdenciário</option>
          <option value="Consumidor">Consumidor</option>
        </Select>
      </div>
    </div>
  );
}
