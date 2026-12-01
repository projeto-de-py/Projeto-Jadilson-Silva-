import { motion } from "motion/react";
import { IconCheckmarkCircle, IconCheckmarkCircleFill, IconDocument, IconHammer } from "symbols-react";
import { Badge, Card } from "@/components/ui";
import { cn } from "@/lib/cn";

const formatarData = (iso) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function BotaoDeCumprimento({ cumprido, aoAlternar }) {
  return (
    <button
      type="button"
      onClick={aoAlternar}
      aria-label={cumprido ? "Reabrir prazo" : "Marcar como cumprido"}
      aria-pressed={cumprido}
      className="text-ink-muted hover:text-status-ok shrink-0 transition-colors"
    >
      {cumprido ? (
        <IconCheckmarkCircleFill className="size-6 text-status-ok" fill="currentColor" />
      ) : (
        <IconCheckmarkCircle className="size-6" fill="currentColor" />
      )}
    </button>
  );
}

export function LinhaPrazo({ prazo, barra, cumprido = false, aoAlternar }) {
  const TipoIcone = prazo.tipo === "Audiência" ? IconHammer : IconDocument;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
    >
      <Card className={cn("relative flex flex-col gap-4 overflow-hidden p-4 pl-6 transition-colors hover:border-primary/40 sm:flex-row sm:items-center", cumprido && "opacity-60")}>
        <span className={cn("absolute inset-y-0 left-0 w-1", barra)} />
        <BotaoDeCumprimento cumprido={cumprido} aoAlternar={aoAlternar} />

        <div className="min-w-0 flex-1">
          <p className={cn("text-14 font-semibold text-ink truncate", cumprido && "line-through")}>{prazo.titulo}</p>
          <p className="text-12 text-ink-muted truncate">
            <span className="text-ink font-medium">{prazo.cliente}</span> · {prazo.processo}
          </p>
          <p className="text-12 text-ink-muted/80 flex items-center gap-2 truncate">
            <TipoIcone className="size-3" fill="currentColor" />
            {prazo.vara} · {prazo.tipo}
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-1 sm:flex-col sm:items-end sm:justify-center">
          <Badge tone={cumprido ? "cumprido" : prazo.tom}>{cumprido ? "Cumprido" : prazo.rotulo}</Badge>
          <span className="text-12 font-medium text-ink-muted tabular-nums">{formatarData(prazo.dataLimite)}</span>
          {!cumprido && <span className="text-11 text-ink-muted">{prazo.detalhe}</span>}
        </div>
      </Card>
    </motion.div>
  );
}
