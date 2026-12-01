import { motion } from "motion/react";
import { IconCheckmarkCircleFill } from "symbols-react";
import { Card } from "@/components/ui";
import { cn } from "@/lib/cn";
import { GRUPOS_DE_PRAZO, prazosDoGrupo } from "./gruposDePrazo";

function CartaoDoGrupo({ grupo, quantidade }) {
  return (
    <Card className="relative overflow-hidden p-6">
      <span className={cn("absolute inset-x-0 top-0 h-0.5", grupo.barra)} />
      <div className="flex items-center justify-between">
        <p className="text-13 text-ink-muted">{grupo.titulo}</p>
        <grupo.icone className={cn("size-4", grupo.cor)} fill="currentColor" />
      </div>
      <p className="font-heading text-28 mt-2 font-bold tabular-nums text-ink">{quantidade}</p>
    </Card>
  );
}

function CartaoDeProgresso({ cumpridos, total, percentual }) {
  return (
    <Card className="p-6">
      <div className="flex items-center justify-between">
        <p className="text-13 text-ink-muted">Cumpridos</p>
        <IconCheckmarkCircleFill className="size-4 text-status-ok" fill="currentColor" />
      </div>
      <p className="font-heading text-28 mt-2 font-bold tabular-nums text-ink">
        {cumpridos}
        <span className="text-16 text-ink-muted font-medium"> / {total}</span>
      </p>
      <div className="bg-surface-muted mt-2 h-1.5 overflow-hidden rounded-badge">
        <motion.div
          className="bg-status-ok h-full rounded-badge"
          animate={{ width: `${percentual}%` }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </Card>
  );
}

export function ResumoDePrazos({ abertos, cumpridos, total, percentual }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {GRUPOS_DE_PRAZO.map((grupo) => (
        <CartaoDoGrupo key={grupo.id} grupo={grupo} quantidade={prazosDoGrupo(abertos, grupo.id).length} />
      ))}
      <CartaoDeProgresso cumpridos={cumpridos} total={total} percentual={percentual} />
    </div>
  );
}
