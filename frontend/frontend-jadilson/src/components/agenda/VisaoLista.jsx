import { format, isSameMonth, isToday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { IconCalendar } from "symbols-react";
import { Badge, EmptyState } from "@/components/ui";
import { cn } from "@/lib/cn";
import { TIPOS, agruparPorDia } from "@/lib/agenda";

function LinhaDoEvento({ evento, aoAbrir }) {
  return (
    <button type="button" onClick={() => aoAbrir(evento)} className="hover:bg-surface-muted flex w-full items-center gap-4 rounded-input p-2 text-left transition-colors">
      <span className={cn("h-10 w-1 shrink-0 rounded-full", TIPOS[evento.tipo].ponto)} />
      <span className="text-13 text-ink-muted w-12 shrink-0 tabular-nums">{format(evento.data, "HH:mm")}</span>
      <span className="min-w-0 flex-1">
        <span className="text-14 text-ink block truncate font-medium">{evento.titulo}</span>
        <span className="text-12 text-ink-muted block truncate">{evento.local}</span>
      </span>
      <Badge tone={TIPOS[evento.tipo].tom}>{evento.tipo}</Badge>
    </button>
  );
}

function GrupoDoDia({ grupo, aoAbrir }) {
  return (
    <li className="flex gap-6 p-6">
      <div className="w-16 shrink-0 text-center">
        <p className={cn("font-heading text-28 font-bold tabular-nums", isToday(grupo.dia) ? "text-primary" : "text-ink")}>{format(grupo.dia, "dd")}</p>
        <p className="text-12 text-ink-muted capitalize">{format(grupo.dia, "EEE", { locale: ptBR })}</p>
      </div>
      <ul className="min-w-0 flex-1 space-y-2">
        {grupo.itens.map((evento) => (
          <li key={evento.id}>
            <LinhaDoEvento evento={evento} aoAbrir={aoAbrir} />
          </li>
        ))}
      </ul>
    </li>
  );
}

export function VisaoLista({ dataDeReferencia, eventos, aoAbrir }) {
  const grupos = agruparPorDia(eventos.filter((evento) => isSameMonth(evento.data, dataDeReferencia)));

  if (grupos.length === 0) {
    return <EmptyState icon={IconCalendar} titulo="Nenhum evento neste mês" descricao="Crie um evento ou ajuste os calendários na lateral." />;
  }

  return (
    <ul className="divide-border divide-y">
      {grupos.map((grupo) => (
        <GrupoDoDia key={grupo.dia.toISOString()} grupo={grupo} aoAbrir={aoAbrir} />
      ))}
    </ul>
  );
}
