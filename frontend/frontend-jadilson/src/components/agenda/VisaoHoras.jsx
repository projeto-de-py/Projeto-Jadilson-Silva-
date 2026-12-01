import { format, isToday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/cn";
import { ALTURA_HORA, HORAS, HORA_FIM, HORA_INICIO, TIPOS, posicionarSobrepostos } from "@/lib/agenda";

const ALTURA_MINIMA_DO_EVENTO = 24;

function CabecalhoDosDias({ dias, colunas }) {
  return (
    <div className="bg-surface border-border sticky top-0 z-10 grid border-b" style={{ gridTemplateColumns: colunas }}>
      <span />
      {dias.map((dia) => (
        <div key={dia.toISOString()} className="py-3 text-center">
          <p className="text-12 text-ink-muted capitalize">{format(dia, "EEE", { locale: ptBR })}</p>
          <p className={cn("text-16 mx-auto mt-1 flex size-8 items-center justify-center rounded-full font-semibold tabular-nums", isToday(dia) ? "bg-primary text-primary-foreground" : "text-ink")}>
            {format(dia, "d")}
          </p>
        </div>
      ))}
    </div>
  );
}

function EscalaDeHoras() {
  return (
    <div>
      {HORAS.map((hora) => (
        <div key={hora} style={{ height: ALTURA_HORA }} className="text-11 text-ink-muted pr-2 text-right tabular-nums">
          <span className="relative -top-2">{String(hora).padStart(2, "0")}:00</span>
        </div>
      ))}
    </div>
  );
}

function BlocoDoEvento({ evento, inicioEmHoras, aoAbrir }) {
  const altura = Math.max((evento.duracao / 60) * ALTURA_HORA - 2, ALTURA_MINIMA_DO_EVENTO);

  return (
    <button
      type="button"
      onClick={() => aoAbrir(evento)}
      className={cn("absolute overflow-hidden rounded-[10px] border-l-[3px] px-2 py-1 text-left transition-opacity hover:opacity-80", TIPOS[evento.tipo].chip, "border-current")}
      style={{
        top: inicioEmHoras * ALTURA_HORA + 1,
        height: altura,
        left: `calc(${(evento.coluna / evento.totalDeColunas) * 100}% + 2px)`,
        width: `calc(${100 / evento.totalDeColunas}% - 4px)`,
      }}
    >
      <p className="text-12 truncate font-semibold">{evento.titulo}</p>
      <p className="text-11 truncate tabular-nums opacity-70">
        {format(evento.data, "HH:mm")}
        {evento.local ? ` · ${evento.local}` : ""}
      </p>
    </button>
  );
}

// A linha do "agora" fica fixa em 10h30, como antes; ainda não acompanha o relógio.
const HORA_DA_LINHA_DO_AGORA = 10.5;

function LinhaDoAgora() {
  return (
    <span
      aria-hidden="true"
      className="bg-status-vencido pointer-events-none absolute inset-x-0 h-px"
      style={{ top: (HORA_DA_LINHA_DO_AGORA - HORA_INICIO) * ALTURA_HORA }}
    >
      <span className="bg-status-vencido absolute -top-1 -left-1 size-2 rounded-full" />
    </span>
  );
}

function ColunaDoDia({ dia, eventos, aoCriar, aoAbrir }) {
  return (
    <div className="border-border relative border-l">
      {HORAS.map((hora) => (
        <button
          key={hora}
          type="button"
          aria-label={`Criar evento às ${hora}:00`}
          onClick={() => aoCriar(dia, hora)}
          style={{ height: ALTURA_HORA }}
          className="border-border hover:bg-surface-muted/50 block w-full border-t transition-colors"
        />
      ))}
      {posicionarSobrepostos(eventos).map((evento) => {
        const inicioEmHoras = evento.data.getHours() + evento.data.getMinutes() / 60 - HORA_INICIO;
        if (inicioEmHoras < 0 || inicioEmHoras >= HORA_FIM - HORA_INICIO) return null;
        return <BlocoDoEvento key={evento.id} evento={evento} inicioEmHoras={inicioEmHoras} aoAbrir={aoAbrir} />;
      })}
      {isToday(dia) && <LinhaDoAgora />}
    </div>
  );
}

export function VisaoHoras({ dias, eventosDoDia, aoCriar, aoAbrir }) {
  const colunas = `56px repeat(${dias.length}, minmax(0, 1fr))`;

  return (
    <div className="max-h-[680px] overflow-auto">
      <CabecalhoDosDias dias={dias} colunas={colunas} />
      <div className="relative grid" style={{ gridTemplateColumns: colunas }}>
        <EscalaDeHoras />
        {dias.map((dia) => (
          <ColunaDoDia key={dia.toISOString()} dia={dia} eventos={eventosDoDia(dia)} aoCriar={aoCriar} aoAbrir={aoAbrir} />
        ))}
      </div>
    </div>
  );
}
