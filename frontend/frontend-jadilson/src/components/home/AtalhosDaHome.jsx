import { NavLink } from "react-router-dom";
import { IconArrowUpRight } from "symbols-react";
import { Card, Contador } from "@/components/ui";
import { cn } from "@/lib/cn";

function Atalho({ atalho }) {
  return (
    <NavLink to={atalho.para} className="group block rounded-card focus-visible:outline-none">
      <Card interactive className="relative flex items-center gap-4 p-6">
        <span
          className={cn(
            "bg-surface-muted flex size-12 shrink-0 items-center justify-center rounded-badge transition-colors",
            atalho.destaque ? "text-status-vencido" : "text-accent group-hover:text-ink",
          )}
        >
          <atalho.icone className="size-5" fill="currentColor" />
        </span>
        <span className="min-w-0 flex-1">
          <Contador valor={atalho.valor} className="font-heading text-28 text-ink block leading-none font-bold tabular-nums" />
          <span className="text-13 text-ink-muted mt-1.5 block leading-snug">{atalho.rotulo}</span>
        </span>
        <IconArrowUpRight
          fill="currentColor"
          aria-hidden="true"
          className="text-ink-muted/40 group-hover:text-ink size-4 shrink-0 transition-transform duration-fast group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        />
      </Card>
    </NavLink>
  );
}

export function AtalhosDaHome({ atalhos }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {atalhos.map((atalho) => (
        <li key={atalho.rotulo}>
          <Atalho atalho={atalho} />
        </li>
      ))}
    </ul>
  );
}
