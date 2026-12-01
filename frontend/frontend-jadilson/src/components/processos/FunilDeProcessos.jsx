import { motion } from "motion/react";
import { IconScalemass } from "symbols-react";
import { cn } from "@/lib/cn";
import { ETAPAS } from "@/lib/processos";

function CartaoDoFunil({ processo, aoAbrir }) {
  return (
    <motion.button
      layout
      type="button"
      whileHover={{ y: -2 }}
      onClick={() => aoAbrir(processo)}
      className="bg-surface border-border hover:border-primary/50 block w-full rounded-input border p-4 text-left transition-colors"
    >
      <p className="text-12 text-ink-muted tabular-nums">{processo.numero}</p>
      <p className="text-14 text-ink mt-1 font-semibold leading-snug">{processo.cliente}</p>
      <p className="text-12 text-ink-muted mt-1 truncate">{processo.tipoAcao}</p>
      <p className="text-12 text-accent mt-2 flex items-center gap-2 font-medium">
        <IconScalemass className="size-3" fill="currentColor" />
        {processo.valorCausa}
      </p>
    </motion.button>
  );
}

function ColunaDaEtapa({ etapa, processos, aoAbrir }) {
  return (
    <section className="bg-surface/60 border-border w-72 shrink-0 rounded-card border p-4">
      <header className="flex items-center justify-between px-1 pb-4">
        <h3 className="text-13 text-ink flex items-center gap-2 font-semibold">
          <span className={cn("size-2 rounded-full", etapa.ponto)} />
          {etapa.id}
        </h3>
        <span className="bg-surface-muted text-ink-muted rounded-badge px-2 py-0.5 text-11 tabular-nums">{processos.length}</span>
      </header>
      <div className="space-y-2">
        {processos.length === 0 && (
          <p className="border-border text-ink-muted rounded-input border border-dashed px-4 py-6 text-center text-12">
            Nenhum processo
          </p>
        )}
        {processos.map((processo) => (
          <CartaoDoFunil key={processo.id} processo={processo} aoAbrir={aoAbrir} />
        ))}
      </div>
    </section>
  );
}

export function FunilDeProcessos({ processos, aoAbrir }) {
  return (
    <div className="-mx-1 overflow-x-auto pb-2">
      <div className="flex min-w-max gap-4 px-1">
        {ETAPAS.map((etapa) => (
          <ColunaDaEtapa
            key={etapa.id}
            etapa={etapa}
            processos={processos.filter((processo) => processo.status === etapa.id)}
            aoAbrir={aoAbrir}
          />
        ))}
      </div>
    </div>
  );
}
