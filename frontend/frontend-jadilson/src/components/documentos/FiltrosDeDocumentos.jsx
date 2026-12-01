import { IconMagnifyingglass } from "symbols-react";
import { Input } from "@/components/ui";
import { AREAS_DOC } from "@/data/modelos";
import { BotaoDePilula } from "./BotaoDePilula";

const AREAS_DO_FILTRO = [{ id: "todas", rotulo: "Todas" }, ...AREAS_DOC];

export function FiltrosDeDocumentos({ busca, aoMudarBusca, area, aoMudarArea, dentroDeUmaPasta }) {
  return (
    <div className="bg-surface border-border flex flex-col gap-4 rounded-card border p-4 xl:flex-row xl:items-center">
      <div className="relative flex-1">
        <IconMagnifyingglass fill="currentColor" className="text-ink-muted pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2" />
        <Input
          placeholder={dentroDeUmaPasta ? "Buscar nesta pasta…" : "Buscar em todos os documentos…"}
          className="ps-10"
          value={busca}
          onChange={(evento) => aoMudarBusca(evento.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por área">
        {AREAS_DO_FILTRO.map((opcao) => (
          <BotaoDePilula key={opcao.id} ativo={area === opcao.id} aoClicar={() => aoMudarArea(opcao.id)}>
            {opcao.rotulo}
          </BotaoDePilula>
        ))}
      </div>
    </div>
  );
}
