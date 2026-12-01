import { format } from "date-fns";
import { cn } from "@/lib/cn";
import { TIPOS } from "@/lib/agenda";

export function ChipDeEvento({ evento, aoAbrir }) {
  function abrir(clique) {
    clique.stopPropagation();
    aoAbrir(evento);
  }

  return (
    <button
      type="button"
      onClick={abrir}
      className={cn("text-12 flex w-full items-center gap-2 truncate rounded-[8px] px-2 py-1 text-left font-medium transition-opacity hover:opacity-80", TIPOS[evento.tipo].chip)}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", TIPOS[evento.tipo].ponto)} />
      <span className="text-11 tabular-nums opacity-70">{format(evento.data, "HH:mm")}</span>
      <span className="truncate">{evento.titulo}</span>
    </button>
  );
}
