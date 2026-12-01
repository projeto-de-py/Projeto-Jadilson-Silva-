import { format, isSameMonth, isToday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/cn";
import { DIAS_SEMANA, diasDoMes } from "@/lib/agenda";
import { ChipDeEvento } from "./ChipDeEvento";

const MAX_EVENTOS_POR_DIA = 3;
const DIAS_POR_SEMANA = 7;

function NumeroDoDia({ dia, mesDeReferencia, aoEscolher }) {
  function escolher(clique) {
    clique.stopPropagation();
    aoEscolher(dia);
  }

  return (
    <button
      type="button"
      onClick={escolher}
      className={cn(
        "text-12 flex size-6 items-center justify-center rounded-full tabular-nums",
        isToday(dia) ? "bg-primary text-primary-foreground font-bold" : isSameMonth(dia, mesDeReferencia) ? "text-ink" : "text-ink-muted/50",
      )}
    >
      {format(dia, "d")}
    </button>
  );
}

function CelulaDoDia({ dia, indice, mesDeReferencia, eventos, aoCriar, aoAbrir, aoEscolherDia }) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Criar evento em ${format(dia, "d 'de' MMMM", { locale: ptBR })}`}
      onClick={() => aoCriar(dia)}
      onKeyDown={(tecla) => tecla.key === "Enter" && aoCriar(dia)}
      className={cn(
        "border-border hover:bg-surface-muted/50 min-h-32 cursor-pointer space-y-1 border-b p-2 transition-colors",
        indice % DIAS_POR_SEMANA !== DIAS_POR_SEMANA - 1 && "border-r",
        !isSameMonth(dia, mesDeReferencia) && "bg-bg/40",
      )}
    >
      <NumeroDoDia dia={dia} mesDeReferencia={mesDeReferencia} aoEscolher={aoEscolherDia} />
      {eventos.slice(0, MAX_EVENTOS_POR_DIA).map((evento) => (
        <ChipDeEvento key={evento.id} evento={evento} aoAbrir={aoAbrir} />
      ))}
      {eventos.length > MAX_EVENTOS_POR_DIA && (
        <p className="text-11 text-ink-muted px-2">+{eventos.length - MAX_EVENTOS_POR_DIA} mais</p>
      )}
    </div>
  );
}

export function VisaoMes({ dataDeReferencia, eventosDoDia, aoCriar, aoAbrir, aoEscolherDia }) {
  return (
    <div>
      <div className="border-border text-12 text-ink-muted grid grid-cols-7 border-b text-center capitalize">
        {DIAS_SEMANA.map((dia) => (
          <span key={dia} className="py-3">
            {dia}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {diasDoMes(dataDeReferencia).map((dia, indice) => (
          <CelulaDoDia
            key={dia.toISOString()}
            dia={dia}
            indice={indice}
            mesDeReferencia={dataDeReferencia}
            eventos={eventosDoDia(dia)}
            aoCriar={aoCriar}
            aoAbrir={aoAbrir}
            aoEscolherDia={aoEscolherDia}
          />
        ))}
      </div>
    </div>
  );
}
