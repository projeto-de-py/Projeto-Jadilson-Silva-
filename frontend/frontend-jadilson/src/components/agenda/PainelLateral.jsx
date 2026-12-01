import { useState } from "react";
import { addMonths, format, isSameDay, isSameMonth, isToday, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import { IconChevronLeft, IconChevronRight } from "symbols-react";
import { cn } from "@/lib/cn";
import { DIAS_SEMANA, NOMES_TIPOS, TIPOS, diasDoMes } from "@/lib/agenda";

const BOTAO_DE_MES = "text-ink-muted hover:text-ink flex size-8 items-center justify-center rounded-input transition-colors";

function MiniCalendario({ dataDeReferencia, aoEscolher, eventos }) {
  const [mes, setMes] = useState(dataDeReferencia);

  return (
    <div className="bg-surface border-border rounded-card border p-4">
      <div className="flex items-center justify-between pb-2">
        <p className="text-14 text-ink px-2 font-semibold capitalize">{format(mes, "MMMM yyyy", { locale: ptBR })}</p>
        <div className="flex">
          <button type="button" aria-label="Mês anterior" onClick={() => setMes((atual) => subMonths(atual, 1))} className={BOTAO_DE_MES}>
            <IconChevronLeft className="size-3.5" fill="currentColor" />
          </button>
          <button type="button" aria-label="Próximo mês" onClick={() => setMes((atual) => addMonths(atual, 1))} className={BOTAO_DE_MES}>
            <IconChevronRight className="size-3.5" fill="currentColor" />
          </button>
        </div>
      </div>
      <div className="text-11 text-ink-muted grid grid-cols-7 pb-1 text-center uppercase">
        {DIAS_SEMANA.map((dia) => (
          <span key={dia}>{dia[0]}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {diasDoMes(mes).map((dia) => {
          const temEvento = eventos.some((evento) => isSameDay(evento.data, dia));
          const escolhido = isSameDay(dia, dataDeReferencia);
          return (
            <button
              key={dia.toISOString()}
              type="button"
              onClick={() => aoEscolher(dia)}
              className={cn(
                "text-12 relative mx-auto flex size-8 items-center justify-center rounded-full tabular-nums transition-colors",
                !isSameMonth(dia, mes) && "text-ink-muted/40",
                isToday(dia) && !escolhido && "text-primary font-bold",
                escolhido ? "bg-primary text-primary-foreground font-semibold" : "hover:bg-surface-muted",
              )}
            >
              {format(dia, "d")}
              {temEvento && !escolhido && <span className="bg-accent absolute bottom-1 size-1 rounded-full" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FiltroDeCalendarios({ eventos, ocultos, aoAlternar }) {
  return (
    <div className="bg-surface border-border rounded-card border p-4">
      <p className="text-12 text-ink-muted px-2 pb-2 font-medium">Calendários</p>
      <ul className="space-y-1">
        {NOMES_TIPOS.map((tipo) => {
          const ativo = !ocultos.has(tipo);
          return (
            <li key={tipo}>
              <button
                type="button"
                onClick={() => aoAlternar(tipo)}
                aria-pressed={ativo}
                className="hover:bg-surface-muted flex w-full items-center gap-3 rounded-input px-2 py-2 text-left transition-colors"
              >
                <span className={cn("flex size-4 items-center justify-center rounded-[5px] border", ativo ? cn(TIPOS[tipo].ponto, "border-transparent") : "border-border")}>
                  {ativo && <span className="bg-bg size-1.5 rounded-full" />}
                </span>
                <span className={cn("text-13 flex-1", ativo ? "text-ink" : "text-ink-muted")}>{tipo}</span>
                <span className="text-11 text-ink-muted tabular-nums">{eventos.filter((evento) => evento.tipo === tipo).length}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function PainelLateral({ dataDeReferencia, aoEscolherData, eventos, eventosVisiveis, ocultos, aoAlternarTipo }) {
  return (
    <aside className="grid gap-6 md:grid-cols-2 xl:block xl:space-y-6">
      <MiniCalendario dataDeReferencia={dataDeReferencia} aoEscolher={aoEscolherData} eventos={eventosVisiveis} />
      <FiltroDeCalendarios eventos={eventos} ocultos={ocultos} aoAlternar={aoAlternarTipo} />
    </aside>
  );
}
