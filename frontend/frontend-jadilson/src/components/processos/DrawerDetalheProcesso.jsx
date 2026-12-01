import { IconClock, IconPlus } from "symbols-react";
import { Badge, Button, Drawer } from "@/components/ui";
import { cn } from "@/lib/cn";
import { classificar } from "@/lib/prazos";
import { AcoesDoProcesso } from "./AcoesDoProcesso";
import { AndamentosDoProcesso } from "./AndamentosDoProcesso";

function LinhaDeDado({ rotulo, children }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-ink-muted">{rotulo}</span>
      {children}
    </div>
  );
}

function DadosDoProcesso({ processo, aoAbrirCliente }) {
  return (
    <div className="bg-surface-muted/50 border-border space-y-2.5 rounded-card border p-4 text-13">
      <LinhaDeDado rotulo="Cliente">
        <button type="button" onClick={() => aoAbrirCliente(processo)} className="text-primary hover:underline font-medium">
          {processo.cliente}
        </button>
      </LinhaDeDado>
      <LinhaDeDado rotulo="Vara / Foro">
        <span className="text-ink text-right font-medium">{processo.vara}</span>
      </LinhaDeDado>
      <LinhaDeDado rotulo="Valor da causa">
        <span className="text-ink font-medium tabular-nums">{processo.valorCausa}</span>
      </LinhaDeDado>
    </div>
  );
}

function LinhaDePrazo({ prazo }) {
  const situacao = classificar(prazo.diasRestantes);

  return (
    <li className="border-border bg-surface-muted/40 flex items-center justify-between gap-3 rounded-input border px-3.5 py-2.5">
      <div className="min-w-0">
        <p className={cn("text-13 font-medium text-ink truncate", prazo.cumprido && "line-through opacity-60")}>{prazo.titulo}</p>
        <p className="text-11 text-ink-muted">{prazo.tipo}</p>
      </div>
      <Badge tone={prazo.cumprido ? "cumprido" : situacao.tom} className="shrink-0">
        {prazo.cumprido ? "Cumprido" : situacao.rotulo}
      </Badge>
    </li>
  );
}

function PrazosVinculados({ prazos, aoCriarPrazo }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-14 font-semibold text-ink flex items-center gap-2">
          <IconClock className="size-4 text-primary" fill="currentColor" />
          Prazos vinculados ({prazos.length})
        </h3>
        <Button size="sm" variant="secondary" className="gap-1.5" onClick={aoCriarPrazo}>
          <IconPlus className="size-3.5" fill="currentColor" />
          Novo prazo
        </Button>
      </div>
      {prazos.length === 0 ? (
        <p className="border-border text-ink-muted rounded-input border border-dashed px-4 py-3 text-12">
          Nenhum prazo vinculado a este processo.
        </p>
      ) : (
        <ul className="space-y-2">
          {prazos.map((prazo) => (
            <LinhaDePrazo key={prazo.id} prazo={prazo} />
          ))}
        </ul>
      )}
    </div>
  );
}

export function DrawerDetalheProcesso({ processo, prazos, acoes, aoFechar, aoAbrirCliente, aoCriarPrazo }) {
  return (
    <Drawer
      open={!!processo}
      onOpenChange={(aberto) => !aberto && aoFechar()}
      titulo="Detalhes do processo"
      descricao={processo ? `${processo.numero} · ${processo.cliente}` : undefined}
      footer={processo && <AcoesDoProcesso processo={processo} acoes={acoes} />}
    >
      {processo && (
        <div className="space-y-8">
          <DadosDoProcesso processo={processo} aoAbrirCliente={aoAbrirCliente} />
          <PrazosVinculados prazos={prazos} aoCriarPrazo={() => aoCriarPrazo(processo)} />
          <AndamentosDoProcesso key={processo.id} processo={processo} />
        </div>
      )}
    </Drawer>
  );
}
