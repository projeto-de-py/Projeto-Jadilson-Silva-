import { motion } from "motion/react";
import { IconPerson } from "symbols-react";
import { Badge, Card } from "@/components/ui";
import { tomDaEtapa } from "@/lib/processos";
import { AcoesDoProcesso } from "./AcoesDoProcesso";

const MAX_ITENS_COM_ATRASO = 8;

function CartaoDeProcesso({ processo, acoes }) {
  return (
    <Card className="hover:border-primary/40 p-6 transition-colors">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-heading text-16 font-semibold tabular-nums text-ink">{processo.numero}</span>
            <Badge tone={tomDaEtapa(processo.status)}>{processo.status}</Badge>
            <span className="border-border bg-surface-muted text-ink-muted rounded-badge border px-2 py-0.5 text-12 font-medium">
              {processo.tipoAcao}
            </span>
          </div>
          <p className="text-14 text-ink flex items-center gap-2 font-medium">
            <IconPerson className="size-3.5 text-accent" fill="currentColor" />
            {processo.cliente}
          </p>
          <p className="text-13 text-ink-muted truncate">
            {processo.vara} · {processo.valorCausa}
          </p>
          {processo.descricao && <p className="text-13 text-ink-muted/80 line-clamp-2">{processo.descricao}</p>}
        </div>
        <div className="border-border/60 shrink-0 border-t pt-4 lg:border-t-0 lg:pt-0">
          <AcoesDoProcesso processo={processo} acoes={acoes} />
        </div>
      </div>
    </Card>
  );
}

export function ListaDeProcessos({ processos, acoes }) {
  return (
    <div className="grid gap-4">
      {processos.map((processo, indice) => (
        <motion.div
          key={processo.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: Math.min(indice, MAX_ITENS_COM_ATRASO) * 0.04, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <CartaoDeProcesso processo={processo} acoes={acoes} />
        </motion.div>
      ))}
    </div>
  );
}
